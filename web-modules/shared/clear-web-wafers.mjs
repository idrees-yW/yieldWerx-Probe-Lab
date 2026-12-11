#!/usr/bin/env node
// Delete every web-generated wafer (P, G, Z, MP, MG, MZ, ...) the way the QA owner does it by hand:
//   1. mark them in the database: WAFER.Wafer_ID = 'delete' (only Probing_Sequence -2..-13, committed only on
//      the exact expected row count),
//   2. desktop app > Admin Utilities > Delete Data > Search By "Wafer" = "delete" > tick the root node > Delete > Yes,
//   3. poll the database until no web wafer is left.
// The web application cannot delete wafers, so the desktop step is the only supported deletion path.
//
// Prerequisites: the yieldWerx desktop app 4.2.27.22023 is open, maximised and unlocked on the suite database
// (the driver refuses to send input to any other window). Set SKIP_WAFER_CLEAR=1 to skip.
// Usage (from web-modules/<suite>): node ../shared/clear-web-wafers.mjs [--reason "<text>"] [--uploads <seq,seq>]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const reason = process.argv.includes('--reason') ? process.argv[process.argv.indexOf('--reason') + 1] : 'suite';
// --uploads <seq,seq>: also delete these test-uploaded real-time wafers (see web-wafers.ps1 -uploads for the guard).
const uploads = process.argv.includes('--uploads') ? process.argv[process.argv.indexOf('--uploads') + 1] : '';
// --uploads-only: touch ONLY the listed uploads, never web wafers (TC-PAT-REG-046 deletes enqueued uploads while the
// historical P wafers are still being created)
const up = uploads ? ['-uploads', uploads, ...(process.argv.includes('--uploads-only') ? ['-uploadsOnly'] : [])] : [];
// Fast hard delete (TC-PAT-REG-046, QA owner 2026-12-01 "minimize the time of deletion"):
//   --prepare   open Admin Utilities > Delete Data and pre-fill Search For "delete" / Search By "Wafer", then exit
//               (nothing is marked or deleted);
//   --prepared  the dialog is already open and filled: mark, Search, tick, Delete, Yes only (no menu, no typing).
const prepare = process.argv.includes('--prepare');
const prepared = process.argv.includes('--prepared'); // kept for callers: delete-data.ps1 reuses an open dialog itself
void prepared;
const log = (m) => console.log(`[clear-web-wafers] ${m}`);

if (process.env.SKIP_WAFER_CLEAR === '1') {
  log(`skipped (SKIP_WAFER_CLEAR=1) — ${reason}`);
  process.exit(0);
}

// DB target: env first, then the calling suite's .env.qa / .env (keys only, nothing printed).
for (const f of ['.env.qa', '.env']) {
  const p = path.join(process.cwd(), f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(E2E_DB_SERVER|E2E_DB_NAME)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const ps = (file, args) =>
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, file), ...args], {
    encoding: 'utf8',
    env: process.env,
  }).trim();
const counts = () => ps('web-wafers.ps1', ['-mode', 'count', ...up]).split(/\s+/).map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The whole Delete Data dialog runs in ONE PowerShell process (desktop/delete-data.ps1): every step clicks the real
// element (UI Automation) and continues the moment the next element exists - no fixed waits, no screenshots
// (QA owner 2026-12-01). It returns when the completion message has been closed.
const deleteData = (extra = []) =>
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, 'desktop', 'delete-data.ps1'), ...extra], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
if (prepare) {
  // open Admin Utilities > Delete Data and fill Search For / Search By, leave it open (TC-PAT-REG-046)
  deleteData(['-prepareOnly']);
  log('Delete Data dialog open and pre-filled (Search For "delete", Search By "Wafer")');
  process.exit(0);
}
// QA owner rule (2026-12-01): never delete while dependent work is running - web wafers (historical or real time)
// still being created or data still being uploaded. Wait until the in-flight picture is idle and unchanged for 30 s;
// refuse after 20 min. TC-PAT-REG-046 (--uploads-only) deletes queued uploads ON PURPOSE and skips this wait.
if (!process.argv.includes('--uploads-only')) {
  const snap = () => ps('web-wafers.ps1', ['-mode', 'activity']);
  const end = Date.now() + 20 * 60_000;
  let last = snap();
  let stableSince = Date.now();
  while (true) {
    const [, , patPending, gdbnPending] = last.split(/\s+/).map(Number);
    if (patPending === 0 && gdbnPending === 0 && Date.now() - stableSince >= 30_000) break;
    if (Date.now() > end) throw new Error(`REFUSED: work still in progress after 20 min (web, newest wafer, PAT pending, GDBN pending = ${last}); nothing deleted`);
    await sleep(5_000);
    const now = snap();
    if (now !== last) {
      log(`waiting for in-progress work to finish (web, newest wafer, PAT pending, GDBN pending = ${now})`);
      last = now;
      stableSince = Date.now();
    }
  }
}
const [web, foreign] = counts();
log(`${reason}: ${web} web wafer(s) present`);
if (web === 0) process.exit(0);
if (foreign !== 0) {
  // A source wafer already called 'delete' would be swept up by the desktop search — refuse.
  throw new Error(`${foreign} non-web wafer(s) already have Wafer_ID='delete'; refusing to continue`);
}
log(ps('web-wafers.ps1', ['-mode', 'mark', '-expect', String(web), ...up]));
const t0 = Date.now();
deleteData(); // also reuses a dialog left open by --prepare (prepared flag kept for callers; nothing else differs)
let [left] = counts();
for (let i = 0; i < 20 && left !== 0; i++) {
  await sleep(250);
  [left] = counts();
}
if (left !== 0) throw new Error(`${left} web wafer(s) still present after Delete Data`);
log(`deleted ${web} web wafer(s); none left (${((Date.now() - t0) / 1000).toFixed(1)} s for the desktop Delete Data)`);
