import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';
import type { LightMyRequestResponse } from 'fastify';

import { buildApplication } from '../api/src/app.js';
import { hashPassword } from '../api/src/password.js';

const appRoot = path.resolve(import.meta.dirname, '..');

/*
 * Self-service registration.
 *
 * Registration exists so the assessment ladder records a result against one
 * person. The isolation test at the bottom is therefore the point of the
 * feature, not an extra: before per-person accounts, two people sharing the
 * `qa` login shared one `assessment_result` row, and the second to record
 * overwrote the first.
 *
 * Every expected message is written out here as a literal. Importing the
 * constant the route uses would make this file agree with whatever the code
 * says, and a refusal message a caller reads is part of the contract.
 */

const USERNAME_SHAPE_MESSAGE =
  'The username must be firstname.lastname in lowercase letters — hyphens are allowed inside a name, for example mary-jane.chen.';
const PASSWORD_LENGTH_MESSAGE = 'The password must be between 6 and 256 characters.';
const ROLE_CHOICE_MESSAGE = 'The role must be dev or qa.';
const USERNAME_TAKEN_MESSAGE =
  'That username is already taken. Choose another, or sign in instead.';

const SECRET = 'registration-test-secret-that-is-long-enough';

/** The seeded shared accounts, so a test can prove registration never disturbs them. */
const SEEDED_ADMIN = { id: 'seed-admin', username: 'admin', password: 'admin-seed-password' };

function createTestDatabase(adminHash: string): { directory: string; databasePath: string } {
  const directory = mkdtempSync(path.join(tmpdir(), 'yw-registration-'));
  const databasePath = path.join(directory, 'test.db');
  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  database.exec(readFileSync(path.join(appRoot, 'database', 'schema.sql'), 'utf8'));
  database
    .prepare('INSERT INTO app_user (user_id, username, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(SEEDED_ADMIN.id, SEEDED_ADMIN.username, adminHash, 'admin');
  database.close();
  return { directory, databasePath };
}

async function buildApp(context: { after: (fn: () => Promise<void> | void) => void }) {
  const fixture = createTestDatabase(await hashPassword(SEEDED_ADMIN.password));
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
  return app;
}

type App = Awaited<ReturnType<typeof buildApp>>;

function register(app: App, payload: Record<string, unknown>): Promise<LightMyRequestResponse> {
  return app.inject({ method: 'POST', url: '/api/auth/register', payload });
}

test('registering creates the account, signs it in, and it can sign in again', async (context) => {
  const app = await buildApp(context);

  const created = await register(app, {
    username: 'mary.chen',
    password: 'probe-lab',
    role: 'qa',
  });

  assert.equal(created.statusCode, 201, created.body);
  const body = created.json();
  assert.equal(body.tokenType, 'Bearer');
  assert.equal(body.user.username, 'mary.chen');
  assert.equal(body.user.role, 'qa');
  assert.ok(body.user.id.length > 0, 'a new account must be given an id');
  assert.ok(body.accessToken.length > 0, 'registering signs the person in');

  // The token registration returned is a working token, not a decorative one.
  const withToken = await app.inject({
    method: 'GET',
    url: '/api/assessments',
    headers: { authorization: `Bearer ${body.accessToken}` },
  });
  assert.equal(withToken.statusCode, 200);

  // And the credentials work on the ordinary login route afterwards.
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'mary.chen', password: 'probe-lab' },
  });
  assert.equal(login.statusCode, 200, login.body);
  assert.equal(login.json().user.id, body.user.id, 'the same account, not a second one');
});

test('registration grants dev or qa and nothing else', async (context) => {
  const app = await buildApp(context);

  for (const role of ['dev', 'qa'] as const) {
    const allowed = await register(app, {
      username: `first.${role}user`,
      password: 'probe-lab',
      role,
    });
    assert.equal(allowed.statusCode, 201, allowed.body);
    assert.equal(allowed.json().user.role, role);
  }

  /* The load-bearing constraint: admin deletes uploads and manages sample
     wafers, so it must be unreachable from an unauthenticated endpoint. */
  for (const role of ['admin', 'viewer', 'ADMIN', 'owner', '', null, 3]) {
    const refused = await register(app, {
      username: 'escalation.attempt',
      password: 'probe-lab',
      role,
    });
    assert.equal(refused.statusCode, 400, `role ${JSON.stringify(role)} must be refused`);
    assert.equal(refused.json().code, 'INVALID_REGISTRATION');

    // Refused means nothing was written — the name is still free afterwards.
    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'escalation.attempt', password: 'probe-lab' },
    });
    assert.equal(login.statusCode, 401, 'a refused registration must create no account');
  }

  const stated = await register(app, {
    username: 'escalation.attempt',
    password: 'probe-lab',
    role: 'admin',
  });
  assert.match(stated.json().message, new RegExp(ROLE_CHOICE_MESSAGE.replace('.', '\\.')));
});

test('the username must be firstname.lastname in lowercase', async (context) => {
  const app = await buildApp(context);

  const rejected = [
    'qa1',
    'Mary.Chen',
    'mary.Chen',
    'firstname',
    '.lastname',
    'firstname.',
    'first..last',
    'first.last.extra',
    'first_last',
    'mary.chen1',
    'mary chen',
    '-mary.chen',
    'mary-.chen',
    'admin',
  ];
  for (const username of rejected) {
    const response = await register(app, { username, password: 'probe-lab', role: 'qa' });
    assert.equal(response.statusCode, 400, `${JSON.stringify(username)} must be refused`);
    assert.equal(response.json().message, USERNAME_SHAPE_MESSAGE, JSON.stringify(username));
  }

  const accepted = ['mary.chen', 'mary-jane.o-brien', 'a.b'];
  for (const username of accepted) {
    const response = await register(app, { username, password: 'probe-lab', role: 'qa' });
    assert.equal(response.statusCode, 201, `${JSON.stringify(username)}: ${response.body}`);
    assert.equal(response.json().user.username, username);
  }

  /* A pasted value carrying whitespace is accepted and stored trimmed — the
     trim happens before the schema pattern runs, so both agree. */
  const padded = await register(app, {
    username: '  john.smith \n',
    password: 'probe-lab',
    role: 'dev',
  });
  assert.equal(padded.statusCode, 201, padded.body);
  assert.equal(padded.json().user.username, 'john.smith');
});

test('a seeded shared account cannot be taken over by registering', async (context) => {
  const app = await buildApp(context);

  /* The seeded usernames — viewer, dev, qa, admin — cannot match
     firstname.lastname, so the pattern alone makes takeover impossible. */
  const attempt = await register(app, {
    username: SEEDED_ADMIN.username,
    password: 'not-the-seeded-password',
    role: 'qa',
  });
  assert.equal(attempt.statusCode, 400);
  assert.equal(attempt.json().message, USERNAME_SHAPE_MESSAGE);

  // The seeded account still authenticates with its own password, as admin.
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: SEEDED_ADMIN.username, password: SEEDED_ADMIN.password },
  });
  assert.equal(login.statusCode, 200, login.body);
  assert.equal(login.json().user.role, 'admin');
  assert.equal(login.json().user.id, SEEDED_ADMIN.id);
});

test('a password shorter than six characters is refused', async (context) => {
  const app = await buildApp(context);

  const short = await register(app, { username: 'mary.chen', password: '12345', role: 'qa' });
  assert.equal(short.statusCode, 400, short.body);
  assert.equal(short.json().message, PASSWORD_LENGTH_MESSAGE);

  const exact = await register(app, { username: 'mary.chen', password: '123456', role: 'qa' });
  assert.equal(exact.statusCode, 201, 'six characters is the stated minimum, so it is accepted');

  const overLong = await register(app, {
    username: 'john.smith',
    password: 'x'.repeat(257),
    role: 'qa',
  });
  assert.equal(overLong.statusCode, 400);
  assert.equal(overLong.json().message, PASSWORD_LENGTH_MESSAGE);
});

test('a refusal reports every violation, not only the first', async (context) => {
  const app = await buildApp(context);

  const response = await register(app, { username: 'QA1', password: 'no', role: 'admin' });
  assert.equal(response.statusCode, 400);
  const message = response.json().message;
  for (const expected of [USERNAME_SHAPE_MESSAGE, PASSWORD_LENGTH_MESSAGE, ROLE_CHOICE_MESSAGE]) {
    assert.ok(
      message.includes(expected),
      `a caller must learn all three problems in one round trip; missing: ${expected}`,
    );
  }
});

test('a duplicate username is refused as a conflict, never as a server error', async (context) => {
  const app = await buildApp(context);

  const first = await register(app, { username: 'mary.chen', password: 'probe-lab', role: 'qa' });
  assert.equal(first.statusCode, 201, first.body);

  const second = await register(app, {
    username: 'mary.chen',
    password: 'a-different-password',
    role: 'dev',
  });
  assert.equal(second.statusCode, 409, second.body);
  assert.equal(second.json().code, 'USERNAME_TAKEN');
  assert.equal(second.json().message, USERNAME_TAKEN_MESSAGE);

  /* The first account is unchanged: the second attempt neither replaced its
     password nor moved it to the role the second caller asked for. */
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'mary.chen', password: 'probe-lab' },
  });
  assert.equal(login.statusCode, 200, login.body);
  assert.equal(login.json().user.role, 'qa');
});

test('the request body accepts exactly the three declared fields', async (context) => {
  const app = await buildApp(context);

  /* An unknown property cannot influence the account that gets created. It is
     stripped rather than refused: Fastify's schema compiler removes what
     `additionalProperties: false` disallows before the handler runs, on every
     route in this application. So the guarantee to hold the line on is
     no-mass-assignment, not a particular status code. */
  const extra = await register(app, {
    username: 'mary.chen',
    password: 'probe-lab',
    role: 'qa',
    isAdmin: true,
    user_id: 'seed-admin',
  });
  assert.equal(extra.statusCode, 201, extra.body);
  assert.equal(extra.json().user.role, 'qa', 'an extra field must not raise the granted role');
  assert.notEqual(
    extra.json().user.id,
    SEEDED_ADMIN.id,
    'a supplied id must not let a caller choose which account row it becomes',
  );

  const asNewAccount = { authorization: `Bearer ${extra.json().accessToken}` };
  const adminOnly = await app.inject({
    method: 'DELETE',
    url: '/api/sample-data',
    headers: asNewAccount,
  });
  assert.equal(adminOnly.statusCode, 403, 'the account it created is qa, with no admin reach');

  for (const missing of ['username', 'password', 'role']) {
    const payload: Record<string, unknown> = {
      username: 'mary.chen',
      password: 'probe-lab',
      role: 'qa',
    };
    delete payload[missing];
    const response = await register(app, payload);
    assert.equal(response.statusCode, 400, `${missing} is required`);
  }
});

test('two registered people keep separate assessment results', async (context) => {
  const app = await buildApp(context);

  const mary = await register(app, { username: 'mary.chen', password: 'probe-lab', role: 'qa' });
  const john = await register(app, { username: 'john.smith', password: 'probe-lab', role: 'dev' });
  assert.equal(mary.statusCode, 201, mary.body);
  assert.equal(john.statusCode, 201, john.body);
  const asMary = { authorization: `Bearer ${mary.json().accessToken}` };
  const asJohn = { authorization: `Bearer ${john.json().accessToken}` };

  /* The same assessment, recorded by both people, with different outcomes.
     Under the shared-account arrangement this feature replaces, the second
     record overwrote the first: one user_id, one primary-key row. */
  const maryPass = await app.inject({
    method: 'POST',
    url: '/api/assessments/dev-01/result',
    headers: asMary,
    payload: { outcome: 'passed', evidenceUrl: 'https://example.invalid/pull/1' },
  });
  assert.equal(maryPass.statusCode, 200, maryPass.body);

  const johnFail = await app.inject({
    method: 'POST',
    url: '/api/assessments/dev-01/result',
    headers: asJohn,
    payload: { outcome: 'failed' },
  });
  assert.equal(johnFail.statusCode, 200, johnFail.body);

  const entryFor = (payload: { assessments: Array<{ id: string }> }) =>
    payload.assessments.find((candidate) => candidate.id === 'dev-01') as unknown as {
      status: string | null;
      attempts: number;
      evidenceUrl: string | null;
    };

  const maryView = await app.inject({ method: 'GET', url: '/api/assessments', headers: asMary });
  const johnView = await app.inject({ method: 'GET', url: '/api/assessments', headers: asJohn });

  const maryEntry = entryFor(maryView.json());
  const johnEntry = entryFor(johnView.json());
  assert.equal(maryEntry.status, 'passed', "Mary's own result");
  assert.equal(maryEntry.attempts, 1, "John's record must not count as one of Mary's attempts");
  assert.equal(maryEntry.evidenceUrl, 'https://example.invalid/pull/1');
  assert.equal(johnEntry.status, 'failed', "John's own result");
  assert.equal(johnEntry.attempts, 1);
  assert.equal(johnEntry.evidenceUrl, null, "John's record must not inherit Mary's evidence link");

  // Standings name both people rather than collapsing them into one row.
  const standings = maryView.json().standings as Array<{ username: string }>;
  assert.deepEqual(
    standings.map((row) => row.username).sort(),
    ['john.smith', 'mary.chen'],
    'each person appears in the standings under their own name',
  );

  // Clearing one person's result leaves the other's in place.
  const cleared = await app.inject({
    method: 'DELETE',
    url: '/api/assessments/dev-01/result',
    headers: asJohn,
  });
  assert.equal(cleared.statusCode, 200, cleared.body);
  const maryAfter = await app.inject({ method: 'GET', url: '/api/assessments', headers: asMary });
  assert.equal(entryFor(maryAfter.json()).status, 'passed', "John's delete must not reach Mary");
});

test('the served API document describes the route the way the route behaves', async (context) => {
  const app = await buildApp(context);

  const document = (await app.inject({ method: 'GET', url: '/openapi.json' })).json();
  const operation = document.paths?.['/api/auth/register']?.post;
  assert.ok(operation, 'the route must appear in the served document');

  assert.deepEqual(
    Object.keys(operation.responses).sort(),
    ['201', '400', '409'],
    'every status the route can answer with is declared, and nothing it cannot',
  );

  const body = operation.requestBody.content['application/json'].schema;
  assert.deepEqual(body.required.sort(), ['password', 'role', 'username']);
  assert.equal(body.additionalProperties, false);
  assert.deepEqual(
    body.properties.role.enum,
    ['dev', 'qa'],
    'the document must not offer a role the route refuses, nor hide one it accepts',
  );
  assert.ok(
    !body.properties.role.enum.includes('admin'),
    'admin must never appear as a self-service option',
  );
  assert.equal(body.properties.password.minLength, 6);
  assert.equal(body.properties.password.maxLength, 256);
  assert.equal(body.properties.username.maxLength, 128);
  assert.equal(body.properties.username.pattern, '^[a-z]+(-[a-z]+)*\\.[a-z]+(-[a-z]+)*$');

  /* The RESPONSE enum, not only the request's. Registration can only ever
     return a self-service role, and a document that offers `admin` here would
     have a test deriving an option set the route cannot produce. */
  const created = operation.responses['201'].content['application/json'].schema;
  assert.deepEqual(
    created.properties.user.properties.role.enum,
    ['dev', 'qa'],
    'the 201 must declare only the roles registration can grant',
  );
});
