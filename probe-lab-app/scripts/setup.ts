import 'dotenv/config';

import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';

import Database from 'better-sqlite3';

import { hashPassword, verifyPassword } from '../api/src/password.js';
import { resolveDatabasePath, sharedHostReason } from '../api/src/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

function seedReferenceData(db: Database.Database): void {
  const insertFacility = db.prepare(
    'INSERT OR IGNORE INTO facility (facility_id, code, name) VALUES (?, ?, ?)',
  );
  insertFacility.run(randomUUID(), 'PROBE-FAB-1', 'Probe Practice Facility');
  const facilityId = (
    db.prepare('SELECT facility_id FROM facility WHERE code = ?').get('PROBE-FAB-1') as {
      facility_id: string;
    }
  ).facility_id;

  const insertWorkCenter = db.prepare(
    'INSERT OR IGNORE INTO work_center (work_center_id, facility_id, code, name, stage) VALUES (?, ?, ?, ?, ?)',
  );
  insertWorkCenter.run(randomUUID(), facilityId, 'PROBE-WC-SORT', 'Probe Wafer Sort', 'wafer-sort');
  const workCenterId = (
    db.prepare('SELECT work_center_id FROM work_center WHERE code = ?').get('PROBE-WC-SORT') as {
      work_center_id: string;
    }
  ).work_center_id;

  const insertDevice = db.prepare(
    'INSERT OR IGNORE INTO device (device_id, work_center_id, code, name) VALUES (?, ?, ?, ?)',
  );
  insertDevice.run(randomUUID(), workCenterId, 'PROBE-DEV-1', 'Probe Practice Device 1');
  insertDevice.run(randomUUID(), workCenterId, 'PROBE-DEV-2', 'Probe Practice Device 2');
  const deviceId1 = (
    db.prepare('SELECT device_id FROM device WHERE code = ?').get('PROBE-DEV-1') as {
      device_id: string;
    }
  ).device_id;
  const deviceId2 = (
    db.prepare('SELECT device_id FROM device WHERE code = ?').get('PROBE-DEV-2') as {
      device_id: string;
    }
  ).device_id;

  const insertProgram = db.prepare(
    'INSERT OR IGNORE INTO test_program (test_program_id, device_id, code, name) VALUES (?, ?, ?, ?)',
  );
  insertProgram.run(randomUUID(), deviceId1, 'PROBE-PGM-1', 'Probe Practice Program 1');
  insertProgram.run(randomUUID(), deviceId2, 'PROBE-PGM-2', 'Probe Practice Program 2');
}

/*
 * Fixed ids rather than randomUUID(). A JWT names its user by id and lives for
 * eight hours, so minting a new id on every re-seed orphans any token still in a
 * browser: reads keep working, and the first write fails on the app_user foreign
 * key. The four practice accounts are well known and stable, so their ids are too.
 */
/*
 * The two named administrators carry no password in this file.
 *
 * A working admin credential in the repository is one that everybody with read
 * access holds, and admin here deletes uploads and wipes sample wafers. So
 * these two are seeded only when their password arrives out of band — from a
 * gitignored .env or the host environment. Without it the account is skipped
 * and the summary says so, which is why `password: null` is a deliberate value
 * rather than a missing one. A laptop needs nothing: the four demo accounts
 * still work.
 */
const seededUsers = [
  {
    username: 'viewer',
    role: 'viewer',
    userId: '9b1f1e00-0000-4000-8000-000000000001',
    password: 'viewer',
  },
  {
    username: 'dev',
    role: 'dev',
    userId: '9b1f1e00-0000-4000-8000-000000000002',
    password: 'dev',
  },
  { username: 'qa', role: 'qa', userId: '9b1f1e00-0000-4000-8000-000000000003', password: 'qa' },
  {
    username: 'admin',
    role: 'admin',
    userId: '9b1f1e00-0000-4000-8000-000000000004',
    password: 'admin',
  },
  /*
   * The lab owners, by name. Seeded rather than self-registered for two
   * reasons: admin is deliberately unreachable from /api/auth/register, and a
   * shared deployment needs an administrator before anyone has signed up.
   */
  {
    username: 'tafseer.haider',
    role: 'admin',
    userId: '9b1f1e00-0000-4000-8000-000000000005',
    password: null,
  },
  {
    username: 'irtaza.sarwar',
    role: 'admin',
    userId: '9b1f1e00-0000-4000-8000-000000000006',
    password: null,
  },
] as const;

/**
 * The environment variable that supplies or rotates one seeded account's password.
 *
 * Keyed by username, not role: three seeded accounts hold admin, so a role no
 * longer names one of them. For the four demo accounts username and role are
 * the same word, so `YW_SEED_PASSWORD_ADMIN` and its siblings mean exactly what
 * they always did.
 *
 * @param username - The seeded account's username.
 * @returns The variable name to read, e.g. `YW_SEED_PASSWORD_TAFSEER_HAIDER`.
 */
function seedPasswordVariable(username: string): string {
  return `YW_SEED_PASSWORD_${username.toUpperCase().replace(/[^A-Z0-9]+/gu, '_')}`;
}

/** What one run of the seed did to each account, and what it could not do. */
interface SeedOutcome {
  /** Accounts whose password came from the environment. */
  rotated: string[];
  /** Accounts that need a password supplied before they can exist. */
  skipped: string[];
  /** Skipped accounts that nonetheless already exist, so "not seeded" would lie. */
  present: string[];
  /** Accounts the seed could not provision, each with the reason. */
  failures: string[];
  /** Usernames that failed, so the summary never describes them as provisioned. */
  failed: string[];
}

/**
 * Whether the password-equals-username demo accounts may be created.
 *
 * This is a command-line flag, deliberately, and the default is NO.
 *
 * It was an environment variable twice, and both times the safety depended on
 * somebody remembering to set something: `NODE_ENV=production` reached the
 * service but not the seed, and when it was added to the environment file, a
 * missing or empty file put it back. Omission was the dangerous direction.
 *
 * A flag inverts that. `npm run setup` passes it, so a laptop is unchanged;
 * `npm run setup:production` does not, so a deployment cannot create a
 * guessable account by forgetting anything. Safety is a property of which
 * command was run, and the unsafe path is the one that has to be asked for.
 *
 * Deliberately a flag and NOT an environment variable as well. A variable was
 * accepted alongside it for one revision, which made "this command cannot
 * create a demo account" false — and three documents were asserting it. An
 * argument cannot arrive from a `.env` file, an exported shell variable, or a
 * systemd `EnvironmentFile`; it has to be typed into the command.
 */
const withDemoAccounts = process.argv.includes('--with-demo-accounts');

interface ExistingRow {
  user_id: string;
  username: string;
  role: string;
}

async function seedUsers(db: Database.Database): Promise<SeedOutcome> {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO app_user (user_id, username, password_hash, role) VALUES (?, ?, ?, ?)',
  );
  /* Scoped to the fixed seed id, never to a username: a self-registered account
     must be unreachable from here, whatever it happens to be called. */
  const rotate = db.prepare('UPDATE app_user SET password_hash = ? WHERE user_id = ?');
  const byId = db.prepare('SELECT user_id, username, role FROM app_user WHERE user_id = ?');
  const byUsername = db.prepare('SELECT user_id, username, role FROM app_user WHERE username = ?');

  const outcome: SeedOutcome = {
    rotated: [],
    skipped: [],
    present: [],
    failures: [],
    failed: [],
  };

  for (const user of seededUsers) {
    const variable = seedPasswordVariable(user.username);
    const configured = process.env[variable];
    const password = configured || (withDemoAccounts ? user.password : null);
    if (password === null) {
      /* A skipped account is not necessarily a missing one: a later run with the
         variable unset must not report an account it provisioned earlier as
         absent, and must still notice somebody else holding the name. */
      const seeded = byId.get(user.userId) as ExistingRow | undefined;
      if (seeded) {
        outcome.present.push(user.username);
        continue;
      }
      const holder = byUsername.get(user.username) as ExistingRow | undefined;
      if (holder) {
        outcome.failures.push(
          `${user.username} is already held by a ${holder.role} account ` +
            `(user_id ${holder.user_id}), so the seeded ${user.role} account cannot be ` +
            `created. Setting ${variable} will not fix this on its own.`,
        );
        outcome.failed.push(user.username);
        continue;
      }
      outcome.skipped.push(user.username);
      continue;
    }

    const hash = await hashPassword(password);
    const written = insert.run(user.userId, user.username, hash, user.role);

    /*
     * INSERT OR IGNORE swallows a username collision exactly as quietly as it
     * swallows the "already seeded" case, so `changes === 0` has two very
     * different meanings and the difference matters: one is normal, the other
     * means this account does not exist and somebody else holds its name. Ask
     * which one it was instead of assuming the harmless reading.
     */
    if (written.changes === 0) {
      const seeded = byId.get(user.userId) as ExistingRow | undefined;
      if (!seeded) {
        const holder = byUsername.get(user.username) as ExistingRow | undefined;
        outcome.failures.push(
          `${user.username} was not created: the name is already held by ` +
            `${holder ? `a ${holder.role} account (user_id ${holder.user_id})` : 'another row'}. ` +
            `The seeded ${user.role} account does not exist.`,
        );
        outcome.failed.push(user.username);
        continue;
      }
      if (seeded.username !== user.username || seeded.role !== user.role) {
        outcome.failures.push(
          `${user.username} (${user.userId}) exists as ` +
            `${seeded.username}/${seeded.role}, not ${user.username}/${user.role}.`,
        );
        outcome.failed.push(user.username);
        continue;
      }
    }

    /* INSERT OR IGNORE leaves an existing row alone, so rotating a database
       that is already seeded needs the explicit update — and the update has to
       be checked too, or a rotation that changed nothing reports success. */
    if (configured) {
      const changed = rotate.run(hash, user.userId);
      if (changed.changes !== 1) {
        outcome.failures.push(
          `${user.username}: ${variable} was set but the password was not ` +
            `rotated (${changed.changes} rows changed).`,
        );
        outcome.failed.push(user.username);
        continue;
      }
      outcome.rotated.push(user.username);
    }
  }

  return outcome;
}

/**
 * One line naming what each account's password now is — never the password itself.
 *
 * @param outcome - What the seed just did.
 * @returns A comma-separated description, in seeded order.
 */
function describeSeededUsers(outcome: SeedOutcome): string {
  return seededUsers
    .map((user) => {
      const variable = seedPasswordVariable(user.username);
      /* Failures first. An account that could not be created must never be
         described as though it had been — least of all as password-equals-
         username, which would print a credential for a row somebody else owns. */
      if (outcome.failed.includes(user.username)) return `${user.username}/(NOT CREATED)`;
      if (outcome.rotated.includes(user.username)) return `${user.username}/(from ${variable})`;
      if (outcome.present.includes(user.username)) {
        return `${user.username}/(unchanged; set ${variable} to rotate)`;
      }
      if (outcome.skipped.includes(user.username)) return `${user.username}/(set ${variable})`;
      return `${user.username}/${user.username}`;
    })
    .join(', ');
}

/**
 * Whether other people can reach this application.
 *
 * Delegates to `sharedHostReason` so the seed, the reset and the runbook all mean
 * the same thing by "shared". This used to read `YW_TRUST_PROXY` alone, which
 * missed `YW_API_HOST=0.0.0.0` on a machine with no proxy — a real deployment
 * shape, seeded with `admin`/`admin`, exit 0, no warning.
 *
 * @returns Whether the application is reachable by anyone but this machine.
 */
function onSharedHost(): string | null {
  return sharedHostReason(process.env);
}

async function main(): Promise<void> {
  /*
   * Refused BEFORE the database is touched.
   *
   * The previous version ran this check after `seedUsers`, so it printed
   * "would exist" about six rows that already existed, exited 1, and told the
   * operator to run a command that does not remove them. A guard that fires
   * after the write is not a guard.
   */
  const sharedBecause = onSharedHost();
  if (withDemoAccounts && sharedBecause !== null) {
    process.stderr.write(
      'REFUSED: --with-demo-accounts creates accounts whose password is their own ' +
        `username, and ${sharedBecause} — so other people can reach this service. Nothing has ` +
        'been written. Run `npm run setup:production` and give each account a ' +
        'YW_SEED_PASSWORD_*.\n',
    );
    process.exitCode = 1;
    return;
  }

  const configuredPath = resolveDatabasePath(process.env);
  const dbPath = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(root, configuredPath);
  mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(path.join(root, 'database', 'schema.sql'), 'utf8'));

  db.transaction(() => seedReferenceData(db))();
  const outcome = await seedUsers(db);
  db.close();

  process.stdout.write(`practice-probe-db ready at ${dbPath}\n`);
  /* Never print a password: on a shared host this output lands in a deployment
     log. Name the variable each account's password came from, not its value. */
  process.stdout.write(`Seeded users: ${describeSeededUsers(outcome)}\n`);
  process.stdout.write(
    'Everyone else signs up for their own account at /register; admin is seeded, never self-served.\n',
  );
  for (const username of outcome.skipped) {
    process.stdout.write(
      `Not seeded: ${username} — set ${seedPasswordVariable(username)} to create it.\n`,
    );
  }
  for (const username of outcome.present) {
    process.stdout.write(
      `Unchanged: ${username} already exists — set ${seedPasswordVariable(username)} to rotate it.\n`,
    );
  }

  /*
   * A provisioning step that reports success while doing nothing is worse than
   * one that fails, so say what went wrong and leave a non-zero exit for
   * whatever ran this.
   */
  /*
   * A second signal that does not depend on NODE_ENV being remembered.
   *
   * YW_TRUST_PROXY is set only when something fronts this application — which
   * is to say, only on a deployment. If accounts whose password is their own
   * username exist on such a host, that is worth saying loudly whatever
   * NODE_ENV claims, because the first version of this shipped with the
   * runbook telling the operator that omitting a password was safe.
   */
  /*
   * What is ACTUALLY guessable, established by trying the guess.
   *
   * The previous version inferred it from this run's outcome, which reported an
   * account that had been rotated to a strong password months ago as guessable
   * on any later run that did not re-supply the variable — stopping a correct
   * deployment with a false statement, under `set -euo pipefail`, with no
   * override. Four scrypt verifications cost a few hundred milliseconds once,
   * and the message is then always true.
   */
  if (sharedBecause !== null) {
    const stored = new Database(dbPath, { readonly: true });
    const read = stored.prepare('SELECT password_hash FROM app_user WHERE user_id = ?');
    const guessable: string[] = [];
    for (const user of seededUsers) {
      const row = read.get(user.userId) as { password_hash: string } | undefined;
      if (row && (await verifyPassword(user.username, row.password_hash))) {
        guessable.push(user.username);
      }
    }
    stored.close();

    if (guessable.length > 0) {
      /* A non-zero exit, not just a line: a warning that leaves the exit code at
         0 is read as success by every automation there is. */
      process.stderr.write(
        `REFUSED: ${guessable.join(', ')} exist with password-equals-username, and ` +
          `${sharedBecause} — so anyone who reaches this service can sign in as them. ` +
          `Set a YW_SEED_PASSWORD_* for each and re-run ` +
          `\`npm run setup:production\` to rotate them.\n`,
      );
      process.exitCode = 1;
    }
  }

  if (outcome.failures.length > 0) {
    for (const failure of outcome.failures) {
      process.stderr.write(`Seed failed: ${failure}\n`);
    }
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Setup failed: ${message}\n`);
  process.exitCode = 1;
});
