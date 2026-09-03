import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';

import { buildApplication } from '../api/src/app.js';
import { hashPassword } from '../api/src/password.js';

const appRoot = path.resolve(import.meta.dirname, '..');

/*
 * Seeded accounts: which exist, with which password, and what the seed does when
 * it cannot provision one.
 *
 * The four demo accounts default to password-equals-username, which is right on
 * a laptop and wrong on a shared host, so `YW_SEED_PASSWORD_<USERNAME>` rotates
 * one account. The two named administrators have no default at all — they are
 * created only when that variable supplies a password — so no working admin
 * credential lives in the repository.
 *
 * The properties worth pinning, each of which was once wrong or unpinned:
 *   - rotation reaches a database that is already seeded (INSERT OR IGNORE
 *     alone would not), and never resets an account it was not asked about;
 *   - a named administrator with no configured password is skipped and said so,
 *     not created with a guessable one;
 *   - a username already taken by somebody else makes the seed FAIL LOUDLY.
 *     INSERT OR IGNORE swallows that collision exactly as quietly as the
 *     ordinary "already seeded" case, so the seed used to report the account as
 *     provisioned and rotated while it did not exist at all.
 */

const SECRET = 'seed-rotation-test-secret-long-enough';
const OWNER_PASSWORD = 'owner-supplied-password';

const OWNER_VARIABLES = {
  'tafseer.haider': 'YW_SEED_PASSWORD_TAFSEER_HAIDER',
  'irtaza.sarwar': 'YW_SEED_PASSWORD_IRTAZA_SARWAR',
} as const;

/**
 * A database as it exists on a host seeded before the named administrators were
 * added: schema, reference data absent, and only the four original accounts.
 */
async function preChangeDatabase(
  withDemoAccounts = true,
): Promise<{ directory: string; databasePath: string }> {
  const directory = mkdtempSync(path.join(tmpdir(), 'yw-seed-'));
  const databasePath = path.join(directory, 'seed.db');
  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  database.exec(readFileSync(path.join(appRoot, 'database', 'schema.sql'), 'utf8'));
  const insert = database.prepare(
    'INSERT INTO app_user (user_id, username, password_hash, role) VALUES (?, ?, ?, ?)',
  );
  /* Real hashes of password-equals-username, because that is what the previous
     version of the seed left behind. A placeholder would make every demo
     sign-in below fail for a reason that has nothing to do with the seed. */
  const roles = ['viewer', 'dev', 'qa', 'admin'] as const;
  if (withDemoAccounts) {
    const hashes = await Promise.all(roles.map((role) => hashPassword(role)));
    for (const [index, role] of roles.entries()) {
      insert.run(`9b1f1e00-0000-4000-8000-00000000000${index + 1}`, role, hashes[index], role);
    }
  }
  database.close();
  return { directory, databasePath };
}

/** Runs the real setup script; the caller decides what exit status is expected. */
function runSetup(
  databasePath: string,
  extraEnv: Record<string, string> = {},
  withDemoAccounts = true,
): SpawnSyncReturns<string> {
  return spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      path.join(appRoot, 'scripts', 'setup.ts'),
      /* `npm run setup` passes this and `npm run setup:production` cannot, so
         which of the two a case is standing in for is explicit here. */
      ...(withDemoAccounts ? ['--with-demo-accounts'] : []),
    ],
    {
      cwd: appRoot,
      // A .env in the app directory must not decide what these tests observe.
      env: {
        ...process.env,
        /* Pinned, not inherited. A machine or CI agent that happens to export
           NODE_ENV=production flips what several of these cases mean — the demo
           accounts stop being created — and the failure would look like a defect
           in the seed rather than in the environment. */
        NODE_ENV: '',
        /*
         * Every variable the seed reads is pinned, not inherited. The four demo
         * passwords were previously left to the host — and `setup.ts` loads
         * `.env`, so a developer's own file decided what these cases observed.
         */
        YW_TRUST_PROXY: '',
        /* Pinned for the same reason, and newly load-bearing: the seed's
           shared-host guard reads a non-loopback bind address as exposure too,
           so a machine exporting YW_API_HOST=0.0.0.0 would flip every case
           below into a refusal that looks like a defect in the seed. */
        YW_API_HOST: '',
        YW_SEED_PASSWORD_ADMIN: '',
        YW_SEED_PASSWORD_QA: '',
        YW_SEED_PASSWORD_DEV: '',
        YW_SEED_PASSWORD_VIEWER: '',
        YW_SEED_PASSWORD_TAFSEER_HAIDER: '',
        YW_SEED_PASSWORD_IRTAZA_SARWAR: '',
        YW_DB_PATH: databasePath,
        ...extraEnv,
      },
      encoding: 'utf8',
    },
  );
}

/** Runs the seed and fails the test if it did not succeed. */
function seedOk(
  databasePath: string,
  extraEnv: Record<string, string> = {},
  withDemoAccounts = true,
): string {
  const result = runSetup(databasePath, extraEnv, withDemoAccounts);
  assert.equal(result.status, 0, `setup failed: ${result.stderr}\n${result.stdout}`);
  for (const password of [OWNER_PASSWORD, 'rotated-demo-password']) {
    assert.ok(
      !result.stdout.includes(password),
      'the seed must never print a configured password — this output reaches a deployment log',
    );
  }
  return result.stdout;
}

/** The role a successful sign-in was granted, or null when it failed. */
async function signInRole(
  databasePath: string,
  username: string,
  password: string,
): Promise<string | null> {
  const app = await buildApplication({ authSecret: SECRET, tokenTtlSeconds: 60, databasePath });
  await app.ready();
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username, password },
    });
    return response.statusCode === 200 ? (response.json().user.role as string) : null;
  } finally {
    await app.close();
  }
}

/** Registers `username` through the real route, returning the status code. */
async function register(databasePath: string, username: string, password: string): Promise<number> {
  const app = await buildApplication({ authSecret: SECRET, tokenTtlSeconds: 60, databasePath });
  await app.ready();
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username, password, role: 'qa' },
    });
    return response.statusCode;
  } finally {
    await app.close();
  }
}

test('a named administrator exists only when its password is supplied', async (context) => {
  const fixture = await preChangeDatabase();
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  /* No variable set: skipped, said so, and the run still succeeds — a laptop
     needs nothing beyond the four demo accounts. */
  const skipped = seedOk(fixture.databasePath);
  for (const [username, variable] of Object.entries(OWNER_VARIABLES)) {
    assert.match(skipped, new RegExp(`Not seeded: ${username} — set ${variable}`, 'u'));
    assert.equal(
      await signInRole(fixture.databasePath, username, OWNER_PASSWORD),
      null,
      `${username} must not exist until its password is configured`,
    );
  }
  assert.equal(
    await signInRole(fixture.databasePath, 'admin', 'admin'),
    'admin',
    'the demo accounts are unaffected',
  );

  /* Variables set: both exist as admin. */
  seedOk(fixture.databasePath, {
    YW_SEED_PASSWORD_TAFSEER_HAIDER: OWNER_PASSWORD,
    YW_SEED_PASSWORD_IRTAZA_SARWAR: OWNER_PASSWORD,
  });
  for (const username of Object.keys(OWNER_VARIABLES)) {
    assert.equal(
      await signInRole(fixture.databasePath, username, OWNER_PASSWORD),
      'admin',
      `${username} must be seeded as an admin`,
    );
  }

  /* And now that they exist, the names are taken. */
  assert.equal(
    await register(fixture.databasePath, 'tafseer.haider', 'impostor-password'),
    409,
    'a seeded name cannot be registered by somebody else',
  );
});

test('the seed fails loudly when somebody else already holds the name', async (context) => {
  const fixture = await preChangeDatabase();
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  /* The window is real: `npm run dev` and `npm run dev:api` start the API
     without seeding, as does any restart that does not go through `npm start`.
     So a person can register the administrator's name first. */
  assert.equal(
    await register(fixture.databasePath, 'tafseer.haider', 'impostor-password'),
    201,
    'the name is registerable while the seeded account does not yet exist',
  );

  const result = runSetup(fixture.databasePath, {
    YW_SEED_PASSWORD_TAFSEER_HAIDER: OWNER_PASSWORD,
    YW_SEED_PASSWORD_IRTAZA_SARWAR: OWNER_PASSWORD,
  });

  assert.equal(result.status, 1, `the seed must not report success:\n${result.stdout}`);
  assert.match(
    result.stderr,
    /Seed failed: tafseer\.haider was not created: the name is already held by a qa account/u,
    'the failure must name the account, the holder, and its role',
  );

  // The claim is true: the seeded administrator does not exist.
  assert.equal(
    await signInRole(fixture.databasePath, 'tafseer.haider', OWNER_PASSWORD),
    null,
    'no administrator was created, and the seed said so',
  );
  assert.equal(
    await signInRole(fixture.databasePath, 'tafseer.haider', 'impostor-password'),
    'qa',
    'the name still belongs to whoever registered it',
  );
  // The collision must not stop the accounts it does not affect.
  assert.equal(
    await signInRole(fixture.databasePath, 'irtaza.sarwar', OWNER_PASSWORD),
    'admin',
    'one blocked account must not prevent the others being provisioned',
  );
});

test('a configured password rotates that account and only that account', async (context) => {
  const fixture = await preChangeDatabase();
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  // Seeded the ordinary way first, so rotation has to reach an existing row.
  seedOk(fixture.databasePath);
  assert.equal(await signInRole(fixture.databasePath, 'admin', 'admin'), 'admin');

  seedOk(fixture.databasePath, { YW_SEED_PASSWORD_ADMIN: 'rotated-demo-password' });
  assert.equal(
    await signInRole(fixture.databasePath, 'admin', 'rotated-demo-password'),
    'admin',
    'rotation must reach a database that was already seeded',
  );
  assert.equal(
    await signInRole(fixture.databasePath, 'admin', 'admin'),
    null,
    'the password it replaced must stop working',
  );
  assert.equal(
    await signInRole(fixture.databasePath, 'qa', 'qa'),
    'qa',
    'an account with no configured password is left alone',
  );

  /* A later seed with the variable unset must not undo the rotation: the
     variable is a rotation instruction, not a declaration of the only truth. */
  seedOk(fixture.databasePath);
  assert.equal(
    await signInRole(fixture.databasePath, 'admin', 'rotated-demo-password'),
    'admin',
    'a re-seed without the variable must not reset a rotated password',
  );
  assert.equal(await signInRole(fixture.databasePath, 'admin', 'admin'), null);
});

test('the production command cannot create a demo account, whatever the environment', async (context) => {
  const fixture = await preChangeDatabase(false);
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  /*
   * The safety is in the command, not the environment. Two earlier versions
   * keyed it on NODE_ENV and both failed the same way: the variable did not
   * reach the seed, or the file that carried it was missing, and omission was
   * the DANGEROUS direction. So this case supplies the most hostile environment
   * it can — nothing set at all, as an empty or unreadable env file would give
   * — and asserts that the production command still cannot create a guessable
   * account.
   */
  const stdout = seedOk(fixture.databasePath, {}, false);

  for (const username of ['viewer', 'dev', 'qa', 'admin']) {
    assert.match(
      stdout,
      new RegExp(`Not seeded: ${username} — set YW_SEED_PASSWORD_${username.toUpperCase()}`, 'u'),
      `${username} must not be invented in production`,
    );
  }

  // Nothing exists to sign in as, which is the point.
  for (const username of ['viewer', 'dev', 'qa', 'admin']) {
    assert.equal(
      await signInRole(fixture.databasePath, username, username),
      null,
      `${username}/${username} must not exist on a production host`,
    );
  }

  /*
   * The title says "whatever the environment", so try the environment that once
   * falsified it: a variable was accepted alongside the flag for one revision,
   * which made this command able to create exactly what it promises it cannot.
   */
  seedOk(fixture.databasePath, { YW_SEED_DEMO_ACCOUNTS: 'true', NODE_ENV: 'development' }, false);
  for (const username of ['viewer', 'dev', 'qa', 'admin']) {
    assert.equal(
      await signInRole(fixture.databasePath, username, username),
      null,
      `no environment variable may re-enable ${username}`,
    );
  }

  // Supply one, and only that one appears — with the password given, not guessed.
  seedOk(fixture.databasePath, { YW_SEED_PASSWORD_ADMIN: OWNER_PASSWORD }, false);
  assert.equal(await signInRole(fixture.databasePath, 'admin', OWNER_PASSWORD), 'admin');
  assert.equal(
    await signInRole(fixture.databasePath, 'admin', 'admin'),
    null,
    'the password-equals-username default is gone on this host',
  );
  assert.equal(
    await signInRole(fixture.databasePath, 'qa', 'qa'),
    null,
    'and supplying one account does not conjure the others',
  );
});

test('an account that already exists is not reported as missing', async (context) => {
  const fixture = await preChangeDatabase();
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  seedOk(fixture.databasePath, { YW_SEED_PASSWORD_TAFSEER_HAIDER: OWNER_PASSWORD });
  const second = seedOk(fixture.databasePath);

  assert.match(
    second,
    /Unchanged: tafseer\.haider already exists — set YW_SEED_PASSWORD_TAFSEER_HAIDER to rotate it\./u,
    'a run that cannot see the variable must not claim the administrator is absent',
  );
  assert.doesNotMatch(second, /Not seeded: tafseer\.haider/u);
  assert.equal(
    await signInRole(fixture.databasePath, 'tafseer.haider', OWNER_PASSWORD),
    'admin',
    'and it still works',
  );
});

test('a failed account is never described as password-equals-username', async (context) => {
  const fixture = await preChangeDatabase();
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  assert.equal(await register(fixture.databasePath, 'tafseer.haider', 'impostor-secret'), 201);
  const result = runSetup(fixture.databasePath, {
    YW_SEED_PASSWORD_TAFSEER_HAIDER: OWNER_PASSWORD,
  });

  assert.equal(result.status, 1);
  assert.match(result.stdout, /tafseer\.haider\/\(NOT CREATED\)/u);
  assert.doesNotMatch(
    result.stdout,
    /tafseer\.haider\/tafseer\.haider/u,
    'the summary must not print a credential for a row somebody else owns',
  );
});

test('the skip path notices a stolen name too', async (context) => {
  const fixture = await preChangeDatabase();
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  assert.equal(await register(fixture.databasePath, 'irtaza.sarwar', 'impostor-secret'), 201);
  /* No variable set, so this account would otherwise be skipped silently — and
     deploy/README.md promises the seed refuses rather than pretends. */
  const result = runSetup(fixture.databasePath);

  assert.equal(result.status, 1, 'a stolen name is a failure even when unconfigured');
  assert.match(result.stderr, /irtaza\.sarwar is already held by a qa account/u);
});

test('seeding demo accounts onto a proxied host is refused before anything is written', async (context) => {
  const fixture = await preChangeDatabase(false);
  context.after(() => rmSync(fixture.directory, { recursive: true, force: true }));

  /*
   * YW_TRUST_PROXY is set only when something fronts this application, which is
   * to say only on a deployment. Asking for demo accounts there is a mistake
   * worth stopping: the previous version wrote a warning and left the exit code
   * at 0, which every provisioning tool reads as success.
   */
  const result = runSetup(fixture.databasePath, { YW_TRUST_PROXY: '127.0.0.1' }, true);

  assert.equal(result.status, 1, `a proxied host must refuse:\n${result.stdout}`);
  assert.match(
    result.stderr,
    /REFUSED: .*Nothing has been written/su,
    'the refusal must say what it did, and it must have done nothing',
  );
  assert.match(result.stderr, /setup:production/u, 'and point at the command that is safe');

  /*
   * The property the previous version of this case never checked: that the
   * refusal happened BEFORE the write. It asserted the exit code and the
   * message while six rows sat in the database, and its closing assertion
   * passed because of the refused run rather than despite it.
   */
  for (const username of ['viewer', 'dev', 'qa', 'admin']) {
    assert.equal(
      await signInRole(fixture.databasePath, username, username),
      null,
      `${username} must not exist — the refusal claims nothing was written`,
    );
  }
});
