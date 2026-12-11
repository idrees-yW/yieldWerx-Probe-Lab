#!/usr/bin/env node
// Guarded front door to ../shared/clear-web-wafers.mjs for the PAT suite.
// The shared script deletes EVERY web wafer (Probing_Sequence -2..-13). This wrapper only lets it run
// when every web wafer present belongs to a PAT-REG-* policy; it refuses (exit 3) when any other
// suite's or user's web wafer exists, and does nothing when there is no PAT-REG web wafer.
// Honours SKIP_WAFER_CLEAR=1. Usage: node scripts/clear-pat-wafers.mjs [--reason "<text>"]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHARED = path.resolve(ROOT, '..', 'shared', 'clear-web-wafers.mjs');
const reason = process.argv.includes('--reason') ? process.argv[process.argv.indexOf('--reason') + 1] : 'PAT suite';
const log = (m) => console.log(`[clear-pat-wafers] ${m}`);

if (process.env.SKIP_WAFER_CLEAR === '1') {
  log(`skipped (SKIP_WAFER_CLEAR=1) — ${reason}`);
  process.exit(0);
}
for (const f of ['.env.qa', '.env']) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(E2E_DB_SERVER|E2E_DB_NAME)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const out = execFileSync(
  'powershell',
  ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'scripts', 'db-query.ps1'),
    "select isnull(Policy_Name,'') p, count(*) n from WAFER where Probing_Sequence in (-2,-3,-4,-5,-6,-7,-8,-10,-12,-13) group by Policy_Name",
    '-server', process.env.E2E_DB_SERVER, '-database', process.env.E2E_DB_NAME],
  { encoding: 'utf8' },
).trim();
const rows = out ? [].concat(JSON.parse(out)) : [];
const own = rows.filter((r) => r.p.startsWith('PAT-REG-')).reduce((a, r) => a + r.n, 0);
const foreign = rows.filter((r) => !r.p.startsWith('PAT-REG-'));
if (!own) {
  log(`no PAT-REG web wafer to clear — ${reason}`);
  process.exit(0);
}
if (foreign.length) {
  log(`REFUSED (${reason}): ${own} PAT-REG web wafer(s) present, but so are non-PAT web wafers the shared script would also delete: ${foreign.map((r) => `${r.p || '(no policy)'} x${r.n}`).join(', ')}`);
  process.exit(3);
}
if (!fs.existsSync(SHARED)) {
  log(`shared script not found at ${SHARED} — ${reason}`);
  process.exit(4);
}
const r = spawnSync(process.execPath, [SHARED, '--reason', reason], { cwd: ROOT, stdio: 'inherit' });
process.exit(r.status ?? 1);
