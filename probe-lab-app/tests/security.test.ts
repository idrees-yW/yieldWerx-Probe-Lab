import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';
// fast-jwt is @fastify/jwt's own engine, so tokens signed here are exactly
// the shape the app verifies — no second JWT implementation to disagree.
import { createSigner } from 'fast-jwt';

import { buildApplication } from '../api/src/app.js';
import { PASSWORD_MIN_LENGTH } from '../shared/contracts.js';

const appRoot = path.resolve(import.meta.dirname, '..');

/*
 * Executable security regression suite — the access-control and authentication
 * boundaries this app claims to enforce, each tried the way an attacker would,
 * against a real running application instance.
 *
 * This is the layer no scanner writes: a scanner cannot know that a viewer must
 * not upload, or that qa may LOAD sample wafers but not remove them. Route these cases from
 * /yw:forge-security-tests; the scanners (npm run security:*) cover what CAN be
 * automated generically. OWASP 2025 categories are named per test so coverage
 * is reportable: A01 Broken Access Control, A07 Authentication Failures.
 */

function createTestDatabase(): { directory: string; databasePath: string } {
  const directory = mkdtempSync(path.join(tmpdir(), 'yw-security-'));
  const databasePath = path.join(directory, 'test.db');
  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  database.exec(readFileSync(path.join(appRoot, 'database', 'schema.sql'), 'utf8'));
  const insert = database.prepare(
    'INSERT INTO app_user (user_id, username, password_hash, role) VALUES (?, ?, ?, ?)',
  );
  for (const role of ['viewer', 'dev', 'qa', 'admin'] as const) {
    insert.run(`user-${role}`, role, 'unused', role);
  }
  /* Reference data, so an upload can resolve its device and program. */
  database
    .prepare('INSERT INTO facility (facility_id, code, name) VALUES (?, ?, ?)')
    .run('facility', 'PROBE-FAB-1', 'Test facility');
  database
    .prepare(
      'INSERT INTO work_center (work_center_id, facility_id, code, name, stage) VALUES (?, ?, ?, ?, ?)',
    )
    .run('work-center', 'facility', 'PROBE-WC-SORT', 'Test sort', 'wafer-sort');
  database
    .prepare('INSERT INTO device (device_id, work_center_id, code, name) VALUES (?, ?, ?, ?)')
    .run('device', 'work-center', 'PROBE-DEV-1', 'Test device');
  database
    .prepare(
      'INSERT INTO test_program (test_program_id, device_id, code, name) VALUES (?, ?, ?, ?)',
    )
    .run('program', 'device', 'PROBE-PGM-1', 'Test program');
  database.close();
  return { directory, databasePath };
}

const SECRET = 'security-test-secret';

async function buildApp(context: { after: (fn: () => Promise<void> | void) => void }) {
  const fixture = createTestDatabase();
  const app = await buildApplication({
    authSecret: SECRET,
    tokenTtlSeconds: 60,
    databasePath: fixture.databasePath,
  });
  context.after(async () => {
    await app.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  });
  await app.ready();
  const tokenFor = (role: 'viewer' | 'dev' | 'qa' | 'admin') =>
    app.jwt.sign({ sub: `user-${role}`, username: role, role });
  return { app, tokenFor };
}

test('A01 — every write surface refuses the roles below its bar', async (context) => {
  const { app, tokenFor } = await buildApp(context);

  /* Surface × minimum role, asserted as a table so a NEW write route added
     without a row here is a review question, not a silent hole. */
  const surfaces: Array<{ method: 'POST' | 'DELETE'; url: string; deniedRoles: string[] }> = [
    { method: 'POST', url: '/api/uploads?device=X&program=Y', deniedRoles: ['viewer'] },
    { method: 'DELETE', url: '/api/uploads/some-id', deniedRoles: ['viewer'] },
    /* Loading sample wafers is open to every signed-in role — they are what the
       lab exists to practise on — so nothing below admin is denied and there is
       no row for it here. Its own case below asserts the positive. */
    { method: 'DELETE', url: '/api/sample-data', deniedRoles: ['viewer', 'dev', 'qa'] },
  ];

  for (const surface of surfaces) {
    for (const role of surface.deniedRoles) {
      const response = await app.inject({
        method: surface.method,
        url: surface.url,
        headers: { authorization: `Bearer ${tokenFor(role as 'viewer')}` },
      });
      assert.equal(
        response.statusCode,
        403,
        `${role} must get 403 on ${surface.method} ${surface.url}, got ${response.statusCode}`,
      );
    }
  }
});

test('A01 — nobody can record an assessment result for someone else', async (context) => {
  const { app, tokenFor } = await buildApp(context);
  /* The API derives the owner from the token, full stop — there is no
     parameter to name another user. Record as dev, then confirm admin's own
     view carries no result: the write landed on dev, not on anyone else. */
  await app.inject({
    method: 'POST',
    url: '/api/assessments/dev-01/result',
    headers: { authorization: `Bearer ${tokenFor('dev')}` },
    payload: { outcome: 'passed' },
  });
  const adminView = await app.inject({
    method: 'GET',
    url: '/api/assessments',
    headers: { authorization: `Bearer ${tokenFor('admin')}` },
  });
  assert.equal(adminView.json().summary.passed, 0, 'the result must not leak across users');
});

test('A07 — a missing, malformed, or expired token fails closed with 401', async (context) => {
  const { app, tokenFor } = await buildApp(context);
  const url = '/api/wafers';

  const missing = await app.inject({ method: 'GET', url });
  assert.equal(missing.statusCode, 401);

  const malformed = await app.inject({
    method: 'GET',
    url,
    headers: { authorization: 'Bearer not-a-token' },
  });
  assert.equal(malformed.statusCode, 401);

  /* Signed with the right secret but already expired. */
  const expired = createSigner({ key: SECRET, expiresIn: -1000 })({
    sub: 'user-qa',
    username: 'qa',
    role: 'qa',
  });
  const expiredResponse = await app.inject({
    method: 'GET',
    url,
    headers: { authorization: `Bearer ${expired}` },
  });
  assert.equal(expiredResponse.statusCode, 401, 'an expired token must be refused');

  /* Correct shape, wrong signing key — a forged token. */
  const forged = createSigner({ key: 'wrong-secret' })({
    sub: 'user-admin',
    username: 'admin',
    role: 'admin',
  });
  const forgedResponse = await app.inject({
    method: 'GET',
    url,
    headers: { authorization: `Bearer ${forged}` },
  });
  assert.equal(forgedResponse.statusCode, 401, 'a token signed with another key must be refused');

  /* And a valid token still works, so the failures above are not blanket 401s. */
  const valid = await app.inject({
    method: 'GET',
    url,
    headers: { authorization: `Bearer ${tokenFor('viewer')}` },
  });
  assert.equal(valid.statusCode, 200);
});

test('A07 — a token carrying an unknown role is refused, not ranked', async (context) => {
  const { app } = await buildApp(context);
  /* Signed correctly, but the role does not exist. requireRole derives its
     rank table from the role list, so an unknown role must fall out as 401
     rather than land on some default rank. */
  const alien = createSigner({ key: SECRET })({
    sub: 'user-admin',
    username: 'admin',
    role: 'superadmin',
  });
  const response = await app.inject({
    method: 'GET',
    url: '/api/wafers',
    headers: { authorization: `Bearer ${alien}` },
  });
  assert.equal(response.statusCode, 401);
});

test('A07 — sign-in refuses a wrong password and an unknown user identically', async (context) => {
  const { app } = await buildApp(context);
  const wrongPassword = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'admin', password: 'incorrect' },
  });
  const unknownUser = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'nobody', password: 'incorrect' },
  });
  assert.equal(wrongPassword.statusCode, 401);
  assert.equal(unknownUser.statusCode, 401);
  /* Identical bodies, so the response does not reveal which half was wrong —
     an account-enumeration guard. */
  assert.deepEqual(wrongPassword.json(), unknownUser.json());
});

test('A01 — every signed-in role can load sample wafers, and only admin removes them', async (context) => {
  const { app, tokenFor } = await buildApp(context);

  /*
   * The positive half of the bar, which the refusal table cannot express.
   *
   * Sample wafers are what this lab exists to practise on, and gating the load
   * behind admin left a new dev or qa with an empty lab and no way to fill it.
   * So loading is open to everybody signed in — it is additive, it refuses a
   * key already present, and it touches nothing anyone else uploaded.
   *
   * Removal is the asymmetric half and stays admin, because it takes shared
   * data away from everybody including whoever is mid-analysis. Asserting both
   * in one case keeps the asymmetry deliberate: if somebody opens DELETE to
   * match POST, this fails rather than quietly widening.
   */
  for (const role of ['viewer', 'dev', 'qa'] as const) {
    const loaded = await app.inject({
      method: 'POST',
      url: '/api/sample-data',
      headers: { authorization: `Bearer ${tokenFor(role)}` },
      payload: {},
    });
    assert.notEqual(loaded.statusCode, 403, `${role} must be able to load sample wafers, got 403`);

    const removed = await app.inject({
      method: 'DELETE',
      url: '/api/sample-data',
      headers: { authorization: `Bearer ${tokenFor(role)}` },
    });
    assert.equal(removed.statusCode, 403, `${role} must NOT be able to remove sample wafers`);
  }
});

test('A01 — the sample-data remover cannot be aimed at ordinary uploads', async (context) => {
  const { app, tokenFor } = await buildApp(context);
  /* The DELETE endpoint's scope is rows the sample loader created. An admin
     "remove all" with a normal upload present must not touch it. */
  const admin = { authorization: `Bearer ${tokenFor('admin')}` };
  const upload = await app.inject({
    method: 'POST',
    url: '/api/uploads?device=PROBE-DEV-1&program=PROBE-PGM-1',
    headers: { ...admin, 'content-type': 'text/csv' },
    payload: 'Lot,Wafer,X,Y,HB#,SB#,PF_Flag\nLOT-SEC-01,1,0,0,1,1,P\n',
  });
  assert.equal(upload.statusCode, 202, `upload failed: ${upload.body}`);

  /* The upload is queued; wait until the wafer lands before wiping. */
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const wafers = await app.inject({ method: 'GET', url: '/api/wafers', headers: admin });
    if (wafers.json().total === 1) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const wipe = await app.inject({ method: 'DELETE', url: '/api/sample-data', headers: admin });
  assert.equal(wipe.statusCode, 200);

  const wafers = await app.inject({ method: 'GET', url: '/api/wafers', headers: admin });
  assert.equal(wafers.json().total, 1, 'the ordinary upload must survive a sample-data wipe');
});

test('A01 — self-service registration cannot mint an elevated account', async (context) => {
  const { app } = await buildApp(context);

  /* Registration is the only unauthenticated write surface in the application,
     so it is the one place a caller could try to award themselves a role. The
     enum on the route and the check in its handler read one shared constant;
     this test is the attacker's side of that constraint. */
  for (const role of ['admin', 'viewer', 'ADMIN', 'Admin', ' admin', 'admin ', 'qa,admin']) {
    const attempt = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'attacker.one', password: 'probe-lab', role },
    });
    assert.equal(attempt.statusCode, 400, `role ${JSON.stringify(role)} must be refused`);
  }

  /* An account it does create reaches only what dev and qa already reach. The
     admin-only surfaces are the ones worth naming: they delete data. */
  const created = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { username: 'attacker.one', password: 'probe-lab', role: 'qa' },
  });
  assert.equal(created.statusCode, 201, created.body);
  const asRegistered = { authorization: `Bearer ${created.json().accessToken}` };

  assert.equal(created.json().user.role, 'qa');
  /* Loading sample wafers is deliberately absent from this list: it is open to
     every signed-in role, self-registered ones included, so a 403 here would be
     the defect. The two that remain are the genuinely elevated acts — taking
     shared data away, and deleting somebody else's upload. */
  for (const [method, url] of [
    ['DELETE', '/api/sample-data'],
    ['DELETE', '/api/uploads/00000000-0000-4000-8000-000000000000'],
  ] as const) {
    const refused = await app.inject({ method, url, headers: asRegistered, payload: {} });
    assert.equal(refused.statusCode, 403, `${method} ${url} must refuse a self-registered account`);
    assert.equal(refused.json().code, 'FORBIDDEN');
  }

  /* Authorization is checked before the resource is loaded, so the refusal for
     an upload that does not exist is identical to one that does. */
  const imaginary = await app.inject({
    method: 'DELETE',
    url: '/api/uploads/11111111-1111-4111-8111-111111111111',
    headers: asRegistered,
  });
  assert.equal(imaginary.statusCode, 403, 'a forbidden caller learns nothing about what exists');
});

/*
 * A07 — authentication failures.
 *
 * There is no application-level throttle to test, and that is a decision this
 * branch made rather than an omission. An in-process limiter lived on these
 * routes for several revisions and was removed: over six review passes it
 * produced a username-enumeration oracle twice, a lockout aimed at named
 * accounts, and a global denial of registration. Volume is bounded by
 * `deploy/nginx/probe-lab.conf`, which sheds by client address before Node
 * spends a threadpool slot on scrypt.
 *
 * What remains here are the two properties that belong to the application and
 * that no proxy can enforce, because nginx neither parses the body nor learns
 * the outcome:
 *
 *   1. Sign-in does not disclose whether an account exists — through the
 *      status, the body, or the clock.
 *   2. Nothing a third party sends can stop an account owner signing in.
 *
 * The fixture stores a placeholder password hash — these cases mint tokens
 * directly rather than authenticating — so any case needing a REAL sign-in
 * registers its own account through the route first.
 */

/** Long enough for the register route to accept, by construction. */
const ACCEPTABLE_SECRET = 'x'.repeat(PASSWORD_MIN_LENGTH);
/** The same value made certain not to match anything stored. */
const MISMATCHED_SECRET = `${ACCEPTABLE_SECRET}-mismatch`;

/** The middle sample, so one scheduling hiccup cannot move the result. */
function median(values: number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

test('A07 — sign-in does not disclose whether an account exists', async (context) => {
  const { app } = await buildApp(context);

  const created = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { username: 'present.person', password: ACCEPTABLE_SECRET, role: 'qa' },
  });
  assert.equal(created.statusCode, 201, created.body);

  const attempt = (username: string) =>
    app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username, password: MISMATCHED_SECRET },
    });

  /* The visible channels first: a wrong password for a real account and a
     username matching nothing must be indistinguishable in status and body. */
  const present = await attempt('present.person');
  const absent = await attempt('absent.person');
  assert.equal(present.statusCode, 401);
  assert.equal(absent.statusCode, 401);
  assert.deepEqual(
    absent.json(),
    present.json(),
    'the two refusals must be the same refusal, word for word',
  );

  /*
   * And the channel that was actually open. `!user || !(await verifyPassword(…))`
   * short-circuits, so an absent username never paid scrypt: measured on that
   * code, 30.08 ms median present against 0.52 ms absent, twenty samples each,
   * NO overlap — one request per candidate, free, and certain.
   *
   * Asserted as a RATIO rather than a wall-clock bound, so the case says the
   * same thing on a fast laptop and a loaded CI box. The pre-fix ratio was
   * 0.017; the fixed ratio is ~1.0. Half is therefore an enormous margin in the
   * direction that matters and no margin at all for the defect.
   *
   * Samples are interleaved so that any drift over the run — a warming JIT, a
   * neighbouring test finishing — lands on both series equally.
   */
  const presentTimings: number[] = [];
  const absentTimings: number[] = [];
  for (let round = 0; round < 7; round += 1) {
    let started = performance.now();
    await attempt('present.person');
    presentTimings.push(performance.now() - started);

    started = performance.now();
    await attempt(`absent${round}.person`);
    absentTimings.push(performance.now() - started);
  }

  const presentMedian = median(presentTimings);
  const absentMedian = median(absentTimings);
  assert.ok(presentMedian > 0, 'the present-account path must be measurable at all');
  assert.ok(
    absentMedian >= presentMedian * 0.5,
    `an unknown username must cost what a known one costs: ` +
      `present ${presentMedian.toFixed(2)} ms, absent ${absentMedian.toFixed(2)} ms ` +
      `(ratio ${(absentMedian / presentMedian).toFixed(3)}, floor 0.5)`,
  );
});

test('A07 — no third party can cause a correct password to be refused', async (context) => {
  const { app } = await buildApp(context);

  const created = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    remoteAddress: '192.0.2.55',
    payload: { username: 'victim.person', password: ACCEPTABLE_SECRET, role: 'qa' },
  });
  assert.equal(created.statusCode, 201, created.body);

  /*
   * The property, stated as a class rather than as one attack: whatever a
   * stranger sends, from wherever, under whatever username string, the account
   * owner's correct password still works.
   *
   * This outlives the throttle it was written against, and that is the point of
   * keeping it. Three arrangements have failed it here — a budget keyed on the
   * account and checked before the password (anyone locks out a named person; both
   * administrator usernames are published in the README), a pre-check keyed on
   * `username|ip` (`|` is a legal username character, so "victim.person|192.0.2.55"
   * wrote straight into the victim's budget), and a per-address one (a colleague
   * behind the same office NAT refused the owner). If a fourth arrives, this
   * case is what notices.
   */
  const hostileUsernames = [
    'victim.person', // the plain account name
    'victim.person|192.0.2.55', // the composite key, spelled out
    'victim.person|198.51.100.7',
    'victim.person 192.0.2.55', // a separator somebody might reach for next
    'victim.person ',
    'VICTIM.PERSON',
  ];
  const hostileAddresses = ['198.51.100.7', '192.0.2.55', '203.0.113.9'];

  for (const username of hostileUsernames) {
    for (const remoteAddress of hostileAddresses) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          remoteAddress,
          payload: { username, password: MISMATCHED_SECRET },
        });
      }
    }
  }

  const owner = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    remoteAddress: '192.0.2.55',
    payload: { username: 'victim.person', password: ACCEPTABLE_SECRET },
  });
  assert.equal(
    owner.statusCode,
    200,
    'after 90 hostile attempts across six username shapes and three addresses, ' +
      'the account owner must still sign in',
  );
});

test('A07 — a wrong password never becomes a way in, however often it is tried', async (context) => {
  const { app } = await buildApp(context);

  const created = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { username: 'steady.person', password: ACCEPTABLE_SECRET, role: 'qa' },
  });
  assert.equal(created.statusCode, 201, created.body);

  /* Repetition changes nothing: no counter to overflow, no window to roll into,
     no state that a long enough run turns into an accepted credential. The
     removed throttle is what made this worth asserting — its budgets were state
     that a guesser could manipulate, and this is the invariant underneath. */
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'steady.person', password: MISMATCHED_SECRET },
    });
    statuses.push(response.statusCode);
  }
  assert.deepEqual(statuses, Array<number>(12).fill(401), 'every wrong password is refused');

  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'steady.person', password: ACCEPTABLE_SECRET },
      })
    ).statusCode,
    200,
    'and the owner is not collateral damage of somebody else guessing',
  );
});
