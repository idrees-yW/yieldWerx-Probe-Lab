import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

import { buildApplication } from '../api/src/app.js';
import { loadApplicationConfig, sharedHostReason } from '../api/src/config.js';

const appRoot = path.resolve(import.meta.dirname, '..');

/*
 * The guards that decide whether this host belongs to one person, and the
 * validation that decides whether it will start at all.
 *
 * Both were written in response to defects and neither had a test. That gap is
 * not incidental — a review pass demonstrated it by moving `reset.ts`'s refusal
 * back below `rmSync`, recreating the exact blocker that stopped the previous
 * pass, and watching all 83 cases stay green.
 *
 * What is pinned here:
 *   - `npm run reset` DELETES NOTHING on a host other people can reach, through
 *     each signal separately, and says which one fired;
 *   - it still does its job on a private one, WAL files included;
 *   - `YW_TRUST_PROXY` is accepted if and only if the application then starts.
 *     That is the whole property: this validation exists so a bad value fails
 *     at the schema instead of throwing inside Fastify, which under
 *     `Restart=always` is a restart loop whose only trace is one journal line.
 */

/** A directory holding a database file, plus the WAL pair that travels with it. */
function seededDirectory(): { directory: string; databasePath: string } {
  const directory = mkdtempSync(path.join(tmpdir(), 'yw-guards-'));
  const databasePath = path.join(directory, 'lab.sqlite');
  for (const suffix of ['', '-wal', '-shm']) {
    writeFileSync(`${databasePath}${suffix}`, 'not-a-real-database');
  }
  return { directory, databasePath };
}

/**
 * Runs `scripts/reset.ts` the way `npm run reset` does, with a pinned
 * environment.
 *
 * Every signal the guard reads is set explicitly rather than inherited: the
 * script loads `.env`, so a developer's own file would otherwise decide what
 * these cases observe.
 *
 * @param databasePath - The database the run should target.
 * @param extraEnv - The signals under test.
 * @returns The finished process.
 */
function runReset(databasePath: string, extraEnv: Record<string, string> = {}) {
  return spawnSync(
    process.execPath,
    ['--import', 'tsx', path.join(appRoot, 'scripts', 'reset.ts')],
    {
      cwd: appRoot,
      env: {
        ...process.env,
        YW_TRUST_PROXY: '',
        YW_API_HOST: '',
        YW_DB_PATH: databasePath,
        ...extraEnv,
      },
      encoding: 'utf8',
    },
  );
}

/*
 * Each signal on its own, and both together. Separately, because the guard read
 * only the first of these for a revision and a real deployment shape —
 * `YW_API_HOST=0.0.0.0` with no proxy at all — went straight through it.
 */
const SHARED_HOST_SIGNALS = [
  { name: 'a proxy in front', env: { YW_TRUST_PROXY: '127.0.0.1' }, names: 'YW_TRUST_PROXY' },
  { name: 'bound to every interface', env: { YW_API_HOST: '0.0.0.0' }, names: 'YW_API_HOST' },
  { name: 'bound to every interface, IPv6', env: { YW_API_HOST: '::' }, names: 'YW_API_HOST' },
  { name: 'bound to a routable address', env: { YW_API_HOST: '10.0.0.5' }, names: 'YW_API_HOST' },
  {
    name: 'both signals at once',
    env: { YW_TRUST_PROXY: 'loopback', YW_API_HOST: '0.0.0.0' },
    names: 'YW_TRUST_PROXY',
  },
] as const;

for (const signal of SHARED_HOST_SIGNALS) {
  test(`reset deletes nothing when the host is shared — ${signal.name}`, () => {
    const fixture = seededDirectory();
    try {
      const result = runReset(fixture.databasePath, signal.env);

      assert.equal(result.status, 1, `reset should refuse: ${result.stdout}${result.stderr}`);
      assert.match(result.stderr, /^REFUSED:/u, 'and say so on stderr, not stdout');

      /*
       * The assertion the previous version of this guard could not have passed.
       * `npm run reset` is `tsx scripts/reset.ts && npm run setup`, and for one
       * revision the refusal lived in the SECOND half: the files were deleted,
       * the seed then refused, and the operator was left with an empty
       * directory and a message reading "Nothing has been written".
       */
      for (const suffix of ['', '-wal', '-shm']) {
        assert.ok(
          existsSync(`${fixture.databasePath}${suffix}`),
          `the ${suffix || 'database'} file must survive a refusal`,
        );
      }

      /* And it must name the signal that actually fired — a refusal citing the
         wrong variable sends an operator to change something irrelevant. */
      assert.ok(
        result.stderr.includes(signal.names),
        `the refusal should name ${signal.names}: ${result.stderr}`,
      );
    } finally {
      rmSync(fixture.directory, { recursive: true, force: true });
    }
  });
}

test('reset still removes the database, and its WAL pair, on a private host', () => {
  const fixture = seededDirectory();
  try {
    const result = runReset(fixture.databasePath);

    assert.equal(result.status, 0, `reset should proceed: ${result.stderr}`);
    assert.match(result.stdout, /removed 3 database file\(s\)/u);
    for (const suffix of ['', '-wal', '-shm']) {
      assert.ok(
        !existsSync(`${fixture.databasePath}${suffix}`),
        `leaving the ${suffix || 'database'} file behind makes the next open read like corruption`,
      );
    }
  } finally {
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('a loopback host is private, however it is spelled', () => {
  for (const host of ['127.0.0.1', 'localhost', '::1', '']) {
    assert.equal(
      sharedHostReason({ YW_API_HOST: host, YW_TRUST_PROXY: '' } as NodeJS.ProcessEnv),
      null,
      `${host || '(unset)'} is this machine only`,
    );
  }
  /* Whitespace is not a signal: an EnvironmentFile line left as `YW_TRUST_PROXY= `
     must not put a laptop into deployment mode. */
  assert.equal(
    sharedHostReason({ YW_TRUST_PROXY: '   ', YW_API_HOST: '  ' } as NodeJS.ProcessEnv),
    null,
    'blank values are unset values',
  );
});

/*
 * The trust-proxy invariant, checked against the application itself rather than
 * against a reading of the code.
 *
 * Four of these were accepted by an earlier version of the validation and then
 * threw inside Fastify at boot. `0.0.0.0/0.0.0.0` is the dotted spelling of
 * "trust everything" — the first thing an operator writes — and a netmask with a
 * gap in it (`255.0.255.0`) is four legal octets and not a netmask.
 */
const TRUST_PROXY_VALUES = [
  '',
  'loopback',
  'linklocal',
  'uniquelocal',
  '127.0.0.1',
  '::1',
  '10.0.0.0/8',
  '10.0.0.0/255.0.0.0',
  '10.0.0.0/255.255.255.255',
  '128.0.0.0/128.0.0.0',
  '127.0.0.1,10.0.0.0/8',
  '::1/64',
  '0.0.0.0/0',
  '0.0.0.0/0.0.0.0',
  '10.0.0.0/0.0.0.0',
  '10.0.0.0/255.0.255.0',
  '10.0.0.0/255.255.0.1',
  '127.0.0.1/0',
  '127.0.0.1/00',
  '10.0.0.0/33',
  '10.0.0.256',
  'true',
  'example.com',
] as const;

test('every YW_TRUST_PROXY value the config accepts is one the app can start with', async (context) => {
  const accepted: string[] = [];

  for (const value of TRUST_PROXY_VALUES) {
    let passesValidation = true;
    try {
      loadApplicationConfig({
        YW_TRUST_PROXY: value,
        YW_AUTH_SECRET: 'host-guards-test-secret-long-enough-x',
      } as NodeJS.ProcessEnv);
    } catch {
      passesValidation = false;
    }
    if (!passesValidation) continue;
    accepted.push(value);

    /*
     * The half that matters. A value refused by the schema is safe whatever
     * proxy-addr thinks of it — the operator is told at startup. A value the
     * schema ACCEPTS and Fastify then throws on is the restart loop.
     */
    const directory = mkdtempSync(path.join(tmpdir(), 'yw-trust-'));
    context.after(() => rmSync(directory, { recursive: true, force: true }));
    const app = await buildApplication({
      authSecret: 'host-guards-test-secret-long-enough-x',
      tokenTtlSeconds: 60,
      databasePath: path.join(directory, 'trust.db'),
      trustProxy: value,
    });
    await app.ready();
    await app.close();
  }

  /* A floor, so the case cannot pass by refusing everything — which is the one
     way a validation this strict could be trivially "correct". */
  assert.ok(
    accepted.length >= 12,
    `the legal forms must still be usable; accepted only: ${accepted.join(', ')}`,
  );
  for (const legal of ['', 'loopback', '127.0.0.1', '10.0.0.0/8', '10.0.0.0/255.0.0.0']) {
    assert.ok(accepted.includes(legal), `${legal || '(empty)'} must remain accepted`);
  }
});
