/**
 * Read-only database access for DB-backed assertions. Runs scripts/db-query.ps1,
 * which accepts a single SELECT, opens the connection with Windows authentication
 * and ApplicationIntent=ReadOnly, and rolls back regardless — the suite can never
 * change data through this path. Server and database come from E2E_DB_SERVER and
 * E2E_DB_NAME (process env first, then .env / .env.<E2E_ENV>); nothing is printed.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import dotenv from 'dotenv';

import { resolveEnvName } from './config';
import { PROJECT_ROOT } from './paths';

export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

export function dbTarget(): { server: string; database: string } {
  let server = process.env.E2E_DB_SERVER;
  let database = process.env.E2E_DB_NAME;
  if (!server || !database) {
    for (const file of ['.env', `.env.${resolveEnvName()}`]) {
      const p = path.join(PROJECT_ROOT, file);
      if (!fs.existsSync(p)) continue;
      const values = dotenv.parse(fs.readFileSync(p));
      server ??= values.E2E_DB_SERVER;
      database ??= values.E2E_DB_NAME;
    }
  }
  if (!server || !database) throw new Error('E2E_DB_SERVER and E2E_DB_NAME must be set in .env.qa');
  return { server, database };
}

/**
 * A read can be chosen as a deadlock victim while the Upload Service writes a new wafer (run 2026-12-08, TC-019).
 * SQL Server says "Rerun the transaction", so a deadlocked read is retried up to 4 times. Any other error is thrown at once.
 */
export function query<T extends Row = Row>(sql: string): T[] {
  for (let attempt = 1; ; attempt++) {
    try {
      return queryOnce<T>(sql);
    } catch (e) {
      if (attempt >= 4 || !/deadlock/i.test(String((e as { stderr?: string }).stderr ?? e))) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000 * attempt);
    }
  }
}
function queryOnce<T extends Row = Row>(sql: string): T[] {
  const { server, database } = dbTarget();
  const out = execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      path.join(PROJECT_ROOT, 'scripts', 'db-query.ps1'),
      sql,
      '-server',
      server,
      '-database',
      database,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true },
  ).trim();
  if (!out) return [];
  const parsed: unknown = JSON.parse(out);
  return (Array.isArray(parsed) ? parsed : [parsed]) as T[];
}

export const one = <T extends Row = Row>(sql: string): T | undefined => query<T>(sql)[0];

/** SQL string literal escaping for the values this suite controls (names, lot ids). */
export const lit = (value: string): string => `'${value.replace(/'/g, "''")}'`;

export const num = (value: Cell | undefined): number => (value === null || value === undefined ? NaN : Number(value));
