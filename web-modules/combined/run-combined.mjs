#!/usr/bin/env node
// Combined end-to-end regression of the PAT and GDBN / GDBN-Z web modules (QA owner, 2026-11-24): run PAT and
// GDBN/Z one after the other on historical data and on real-time uploaded data, then verify every generated wafer of
// both modules in the database and the desktop reports, and only then delete (dependents before deletion; one final
// cleanup). Resolves the cross-module dependencies: GDBN's @cross-module cases (Run on Post PAT wafers, Manual PAT on
// GDBN sources) run while the PAT suite's policies and P wafers still exist.
//
// Usage: node web-modules/combined/run-combined.mjs [--from <stage>] [--only <stage,stage>] [--no-desktop]
// Stages (in order):
//   preflight      keep-awake running, desktop window found, log baseline
//   pat-historical PAT: build-and-manual, level-dynamic-tp (+ its TC-050 un-automate), wafers KEPT
//   gdbn           GDBN/Z full suite incl. @cross-module and @realtime-upload, wafers KEPT
//   pat-realtime   PAT @realtime-upload cases (automate with "No" first, then upload a new wafer id)
//   verify-db      PAT generated-wafer verifier over every PAT-REG wafer still present (GDBN verifies inline)
//   verify-desktop desktop reports verification of every generated wafer and its source (shared/desktop)
//   cleanup        delete every web wafer and test-uploaded wafer (DB mark + desktop Delete Data), PAT teardown
// Each stage's exit code is recorded in reports/combined/<date>/summary.json; a failing stage does not stop the
// later stages except cleanup, which always runs last (wafers are never deleted before verification has run).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAT = path.join(ROOT, 'pat');
const GDBN = path.join(ROOT, 'gdbn');
const SHARED = path.join(ROOT, 'shared');
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const OUT = path.join(ROOT, 'combined', 'reports', stamp);
fs.mkdirSync(OUT, { recursive: true });

const arg = (n) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : null);
const STAGES = ['preflight', 'pat-historical', 'gdbn', 'pat-realtime', 'verify-db', 'verify-desktop', 'cleanup'];
const from = arg('from');
const only = arg('only')?.split(',');
const run = only ?? STAGES.slice(from ? STAGES.indexOf(from) : 0);
const noDesktop = process.argv.includes('--no-desktop');

const summary = { started: new Date().toISOString(), stages: {} };
const save = () => fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));

/** Runs a command, tees its output to <OUT>/<name>.log, records the exit code. */
function step(name, cmd, args, cwd, env = {}) {
  const log = path.join(OUT, `${name}.log`);
  console.log(`\n=== combined: ${name} — ${cmd} ${args.join(' ')} (cwd ${path.relative(ROOT, cwd) || '.'})`);
  const t0 = Date.now();
  // shell is needed on Windows for npx; quote every argument with a space (paths under "D:\OneDrive - yieldWerx\...")
  // or the shell splits it (2026-11-25: three stages failed with "Cannot find module 'D:\OneDrive'").
  const quoted = process.platform === 'win32' ? args.map((a) => (/\s/.test(a) && !/^".*"$/.test(a) ? `"${a}"` : a)) : args;
  const r = spawnSync(cmd, quoted, { cwd, env: { ...process.env, ...env }, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 1 << 30 });
  fs.writeFileSync(log, `${r.stdout ?? ''}\n--- stderr ---\n${r.stderr ?? ''}`);
  process.stdout.write((r.stdout ?? '').split('\n').filter((l) => /passed|failed|skipped|flaky|blocker|ABORT|clear-web-wafers|===/.test(l)).join('\n') + '\n');
  summary.stages[name] = { exit: r.status, minutes: Math.round((Date.now() - t0) / 600) / 100, log: path.relative(ROOT, log) };
  save();
  return r.status ?? 1;
}

const common = { PAT_SKIP_DESKTOP_PAUSE: '1', GDBN_SKIP_DESKTOP_PAUSE: '1' };
// Real-time uploads go through the yieldWerx Upload Service (folder listener of process "REG-RT Customer X"): only the
// service publishes Load events to the module APIs; a desktop Upload-icon upload (upload.mjs) does not (2026-11-26).
const uploadCmd = `node "${path.join(SHARED, 'realtime', 'upload-service.mjs')}"`;
const patUploadCmd = `node "${path.join(ROOT, 'combined', 'pat-upload-adapter.mjs')}"`;
// Real-time upload is blocked until SQL Server can read the dump share (docs/qa/combined-regression/issues/
// DRAFT-ENV-realtime-upload-dump-folder-access.md). REALTIME_READY=1 enables the @realtime-upload cases.
const realtime = process.env.REALTIME_READY === '1';

for (const stage of run) {
  if (stage === 'preflight') {
    step('preflight', 'powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(SHARED, 'desktop', 'act.ps1'), '-steps', 'keys:{ESC}', '-out', 'preflight.png'], path.join(SHARED, 'desktop'));
  }
  if (stage === 'pat-historical') {
    step('pat-bddgen', 'npx', ['bddgen'], PAT);
    step('pat-historical', 'node', ['scripts/run-regression.mjs', '--only', 'build-and-manual,level-dynamic-tp,level-dynamic-tp-delete'], PAT, { ...common, SKIP_WAFER_CLEAR: '1' });
  }
  if (stage === 'gdbn') {
    step('gdbn-bddgen', 'npx', ['bddgen'], GDBN);
    step('gdbn', 'npx', ['playwright', 'test', '--project=chromium', '--headed'], GDBN, {
      ...common,
      GDBN_CROSS_MODULE: '1',
      GDBN_REALTIME: realtime ? '1' : '0',
      GDBN_KEEP_WAFERS: '1',
      GDBN_UPLOAD_CMD: uploadCmd,
    });
  }
  if (stage === 'pat-realtime' && !realtime) summary.stages['pat-realtime'] = { exit: null, note: 'blocked: real-time upload environment (dump folder access)' };
  if (stage === 'pat-realtime' && realtime) {
    step('pat-realtime', 'npx', ['playwright', 'test', '--project=chromium', '--grep', '@realtime-upload'], PAT, {
      ...common,
      PAT_RESET: 'none',
      PAT_UPLOAD_CMD: patUploadCmd,
    });
  }
  if (stage === 'verify-db') {
    // PAT verifier over every PAT-REG wafer present (P/MP from historical and real-time); source wafers are compared
    // with the snapshot taken before the level-dynamic-tp phase. Writes pat/reports/verification/combined-verify.json.
    step('verify-db-pat', 'npx', ['playwright', 'test', '--config', 'playwright.verify.config.ts'], PAT, {
      ...common,
      PAT_RESET: 'none',
      PAT_NO_WAFER_WRITES: '1',
      VERIFY_PHASE: 'combined',
      VERIFY_MODE: 'verify',
      VERIFY_SNAPSHOT_PHASE: 'level-dynamic-tp',
      VERIFY_COMBINED: '1',
    });
  }
  if (stage === 'verify-desktop' && !noDesktop) {
    // Expectations from the PAT oracle (needs a blocker-free combined-verify.json) -> pat/reports/desktop/combined/expected.json
    step('desktop-expected-pat', 'npx', ['playwright', 'test', '--config', 'playwright.desktop.config.ts'], PAT, { ...common, PAT_RESET: 'none', DESKTOP_PHASE: 'combined' });
    const patExpected = path.join(PAT, 'reports', 'desktop', 'combined', 'expected.json');
    if (fs.existsSync(patExpected)) step('verify-desktop-pat', 'node', [path.join(SHARED, 'desktop', 'desktop-verify.mjs'), '--expected', patExpected, '--out', path.join(OUT, 'desktop-pat')], SHARED);
    step('desktop-expected-gdbn', 'npx', ['playwright', 'test', '--config', 'playwright.desktop.config.ts'], GDBN, { ...common, DESKTOP_PHASE: 'combined' });
    const gdbnExpected = path.join(GDBN, 'reports', 'desktop', 'combined', 'expected.json');
    if (fs.existsSync(gdbnExpected)) step('verify-desktop-gdbn', 'node', [path.join(SHARED, 'desktop', 'desktop-verify.mjs'), '--expected', gdbnExpected, '--out', path.join(OUT, 'desktop-gdbn')], SHARED);
    else summary.stages['verify-desktop-gdbn'] = { exit: null, note: `no GDBN expectation file (${path.relative(ROOT, gdbnExpected)})` };
  }
}
// Cleanup always last, and only when explicitly in the run (never implied by --only of an earlier stage).
if (run.includes('cleanup')) {
  // cwd GDBN: the script reads the DB target from the calling suite's .env.qa (from SHARED it found none, 2026-11-27)
  step('cleanup-wafers', 'node', [path.join(SHARED, 'clear-web-wafers.mjs'), '--reason', 'combined PAT + GDBN regression: final cleanup'], GDBN);
  // real-time uploads (first-pass wafers) in their OWN Delete Data pass: mixed with web wafers the desktop raises
  // "Delete Associated Wafers?" (2026-11-26). Sequences come from each suite's reports/realtime-uploads.json.
  const ups = [];
  for (const f of [path.join(GDBN, 'reports', 'realtime-uploads.json'), path.join(PAT, 'reports', 'realtime-uploads.json')]) {
    if (!fs.existsSync(f)) continue;
    for (const x of JSON.parse(fs.readFileSync(f, 'utf8'))) ups.push(typeof x === 'number' ? x : x.waferSequence);
  }
  if (ups.length) step('cleanup-uploads', 'node', [path.join(SHARED, 'clear-web-wafers.mjs'), '--reason', 'combined real-time uploads', '--uploads', ups.filter(Boolean).join(',')], GDBN);
  step('pat-teardown', 'node', ['scripts/run-regression.mjs', '--only', 'teardown'], PAT, { ...common, SKIP_WAFER_CLEAR: '1' });
}
summary.finished = new Date().toISOString();
save();
console.log(`\ncombined summary: ${path.relative(ROOT, path.join(OUT, 'summary.json'))}`);
for (const [k, v] of Object.entries(summary.stages)) console.log(`  ${k}: exit ${v.exit} (${v.minutes} min)`);
