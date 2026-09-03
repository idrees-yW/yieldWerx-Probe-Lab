import 'dotenv/config';

import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveDatabasePath, sharedHostReason } from '../api/src/config.js';

/*
 * Removes the practice database so the next seed starts from the known dataset.
 *
 * Deliberately does NOT re-seed itself — `npm run reset` chains this with
 * `npm run setup`, so there is no child process to get the quoting or the
 * environment wrong. An earlier version spawned npm from a root-level `.mjs`
 * that read `process.env` directly while the seed and the server both load
 * `.env`; with `YW_DB_PATH` set there, it deleted a file nothing used and then
 * re-seeded the live database. Sharing `resolveDatabasePath` with the app is
 * what makes "the same database" true rather than asserted.
 */

/*
 * REFUSED BEFORE ANYTHING IS DELETED.
 *
 * This half of `npm run reset` is destructive and the half that rebuilds runs
 * second. The seed refuses to create password-equals-username accounts on a
 * shared host — correctly — but that refusal is in the SECOND half, so on a
 * deployment the chain deleted the database, refused to re-seed, and left an
 * empty directory. Each half was right on its own; together they lost the data.
 *
 * So the same question is asked here, first, using the same `sharedHostReason` the
 * seed uses. Two guards reading one function cannot drift into disagreeing.
 *
 * A reset on a shared host is not forbidden — it is not this script's place to
 * decide that — but it must be asked for in the form that survives the seed:
 * `npm run setup:production` with a password for each account, after removing
 * the database by hand. Refusing to start is the only outcome that leaves the
 * operator with what they had.
 */
const sharedBecause = sharedHostReason(process.env);
if (sharedBecause !== null) {
  process.stderr.write(
    'REFUSED: `reset` deletes the database and then re-seeds it with the demo accounts, ' +
      `and ${sharedBecause} — so other people can reach this service. The re-seed would refuse, ` +
      'leaving no database at all. Nothing has been deleted. To rebuild a deployment ' +
      'deliberately: stop the service, move the database file aside yourself, then run ' +
      '`npm run setup:production` with a YW_SEED_PASSWORD_* for each account.\n',
  );
  process.exitCode = 1;
} else {
  const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const configured = resolveDatabasePath(process.env);
  const databasePath = path.isAbsolute(configured) ? configured : path.resolve(appRoot, configured);

  /* WAL and shared-memory files travel with the database; leaving them behind
     makes the next open fail in a way that reads like corruption. */
  let removed = 0;
  for (const suffix of ['', '-wal', '-shm']) {
    const candidate = `${databasePath}${suffix}`;
    if (existsSync(candidate)) {
      rmSync(candidate);
      removed += 1;
    }
  }

  process.stdout.write(`reset: removed ${removed} database file(s) at ${databasePath}\n`);
}
