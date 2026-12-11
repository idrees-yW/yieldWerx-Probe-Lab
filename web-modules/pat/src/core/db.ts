/**
 * Read-only database access for DB-backed assertions and the independent
 * oracle. Runs scripts/db-query.ps1, which accepts a single SELECT, opens the
 * connection with Windows authentication and ApplicationIntent=ReadOnly, and
 * rolls back regardless — the suite can never change data through this path.
 *
 * Server and database come from E2E_DB_SERVER / E2E_DB_NAME: process env
 * first, then this project's .env.<env> / .env (only those two keys are read;
 * nothing is printed). config.ts parses the same files but does not export
 * them into process.env, so this module resolves them itself.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

import { PROJECT_ROOT } from './paths';

export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

export function dbTarget(): { server: string; database: string } {
  let server = process.env.E2E_DB_SERVER;
  let database = process.env.E2E_DB_NAME;
  if (!server || !database) {
    const envName = process.env.E2E_ENV ?? 'qa';
    for (const file of [`.env.${envName}`, '.env']) {
      const p = path.join(PROJECT_ROOT, file);
      if (!fs.existsSync(p)) continue;
      const parsed = dotenv.parse(fs.readFileSync(p));
      server ??= parsed.E2E_DB_SERVER;
      database ??= parsed.E2E_DB_NAME;
    }
  }
  if (!server || !database) throw new Error('E2E_DB_SERVER and E2E_DB_NAME must be set (env or .env.qa)');
  return { server, database };
}

/** Run one read-only SELECT and return its rows. */
const profile = new Map<string, { n: number; ms: number }>();
if (process.env.DB_PROFILE) {
  process.on('exit', () => dumpProfile());
}
function dumpProfile(): void {
  const top = [...profile.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 15);
  fs.writeFileSync(process.env.DB_PROFILE as string, top.map(([k, v]) => `${v.n}x ${Math.round(v.ms / 1000)}s  ${k}`).join('\n'));
}
export function query<T extends Row = Row>(sql: string): T[] {
  if (!process.env.DB_PROFILE) return runQuery<T>(sql);
  const t = Date.now();
  try {
    return runQuery<T>(sql);
  } finally {
    const key = sql.replace(/\s+/g, ' ').replace(/\d+/g, 'N').slice(0, 110);
    const e = profile.get(key) ?? { n: 0, ms: 0 };
    e.n++;
    e.ms += Date.now() - t;
    profile.set(key, e);
    if ([...profile.values()].reduce((a, b) => a + b.n, 0) % 25 === 0) dumpProfile();
  }
}
function runQuery<T extends Row = Row>(sql: string): T[] {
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
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  ).trim();
  if (!out) return [];
  const parsed: unknown = JSON.parse(out);
  return (Array.isArray(parsed) ? parsed : [parsed]) as T[];
}

export const one = <T extends Row = Row>(sql: string): T | undefined => query<T>(sql)[0];

/** Single-quote escape for a SQL string literal. */
export const q = (value: string | number): string => `'${String(value).replace(/'/g, "''")}'`;

/** A scalar count query: `select count(*) n from ...`. */
export function count(sqlFromWhere: string): number {
  const r = one<{ n: number }>(`select count(*) n ${sqlFromWhere}`);
  return Number(r?.n ?? 0);
}

/** Numeric value of a cell (SQL float/decimal arrive as number; nulls as null). */
export function num(v: Cell | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
