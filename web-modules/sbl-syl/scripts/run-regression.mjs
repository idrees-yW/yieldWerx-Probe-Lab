#!/usr/bin/env node
// SBL/SYL regression, full cycle (QA owner, 2026-11-26). Headed throughout.
//   1. historical  - features 01-04, 06 on the historical CUSTOMER X / FINAL TEST data; rules are KEPT (SBLSYL_KEEP=1)
//   2. realtime    - feature 05: charts kept open, 3 wafers re-uploaded through the Upload Service, open charts refresh
//   3. teardown    - feature 07 (UI delete) then the suite reset: delete ONLY from SpcTemplate and SBYL_Rules
//                    (SBLSYL-REG-*); the other 6 SBL/SYL tables are left as they are (QA owner rule)
//   4. wafers      - the real-time test wafers are deleted (DB mark + desktop Delete Data, shared/clear-web-wafers.mjs)
// The 8 SBL/SYL tables are snapshotted before and after each stage into reports/tables.log.
// Usage (from web-modules/sbl-syl): node scripts/run-regression.mjs [--only historical,realtime,teardown,wafers]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : null);
const STAGES = ['historical', 'realtime', 'teardown', 'wafers'];
const run = arg('only')?.split(',') ?? STAGES;
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const OUT = path.join(ROOT, 'reports', 'regression', stamp);
fs.mkdirSync(OUT, { recursive: true });
const summary = { started: new Date().toISOString(), stages: {} };
const save = () => fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));

function step(name, args, env = {}) {
  console.log(`\n=== sbl-syl: ${name} - npx ${args.join(' ')}`);
  const t0 = Date.now();
  const r = spawnSync('npx', args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', shell: true, maxBuffer: 1 << 30 });
  fs.writeFileSync(path.join(OUT, `${name}.log`), `${r.stdout ?? ''}\n--- stderr ---\n${r.stderr ?? ''}`);
  process.stdout.write((r.stdout ?? '').split('\n').filter((l) => /passed|failed|skipped|flaky|✘|✓|TC-SBLSYL/.test(l)).join('\n') + '\n');
  // keep this stage's failure screenshots/traces: the next playwright stage wipes test-results
  const tr = path.join(ROOT, 'test-results');
  if (args[0] === 'playwright' && fs.existsSync(tr)) fs.cpSync(tr, path.join(OUT, `${name}-test-results`), { recursive: true });
  summary.stages[name] = { exit: r.status, minutes: Math.round((Date.now() - t0) / 600) / 100, log: path.relative(ROOT, path.join(OUT, `${name}.log`)) };
  save();
  return r.status ?? 1;
}

if (run.some((s) => s !== 'wafers')) step('bddgen', ['bddgen']);
if (run.includes('historical')) step('historical', ['playwright', 'test', '--project=chromium', '--grep-invert', '"TC-SBLSYL-REG-028"'] /* quoted: the args go through a shell */, { SBLSYL_KEEP: '1' });
if (run.includes('realtime')) {
  // playwright-bdd applies the tag filter at GENERATION time: regenerate with SBLSYL_REALTIME=1 so only feature 05 runs
  step('bddgen-realtime', ['bddgen'], { SBLSYL_REALTIME: '1' });
  step('realtime', ['playwright', 'test', '--project=chromium'], { SBLSYL_REALTIME: '1', SBLSYL_KEEP: '1', SBLSYL_KEEP_AT_SETUP: '1' });
  step('bddgen-back', ['bddgen']);
}
if (run.includes('teardown')) step('teardown', ['playwright', 'test', '--project=chromium', '--grep', '"TC-SBLSYL-REG-028"'], { SBLSYL_KEEP_AT_SETUP: '1' });
if (run.includes('wafers')) {
  // the uploaded real-time wafers are listed in reports/realtime-uploads.json (Wafer_Sequence); delete them the
  // supported way: DB mark + desktop Delete Data (the desktop app must be open on the suite database)
  const file = path.join(ROOT, 'reports', 'realtime-uploads.json');
  const seqs = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).map((x) => x.waferSequence).filter(Boolean) : [];
  if (seqs.length) {
    const clear = () => spawnSync('node', [path.join(ROOT, '..', 'shared', 'clear-web-wafers.mjs'), '--reason', 'SBL/SYL regression real-time wafers', '--uploads', seqs.join(',')], { cwd: ROOT, encoding: 'utf8', shell: false });
    // the first Delete Data right after a headed browser stage can miss the desktop window (runs 4 and 5): retry once
    let r = clear();
    if (r.status !== 0) {
      spawnSync('node', ['-e', 'setTimeout(()=>{},15000)']);
      r = clear();
    }
    fs.writeFileSync(path.join(OUT, 'wafers.log'), `${r.stdout}\n${r.stderr}`);
    summary.stages.wafers = { exit: r.status, deleted: seqs };
    if (r.status === 0) fs.renameSync(file, path.join(OUT, 'realtime-uploads.json'));
  } else summary.stages.wafers = { exit: 0, note: 'no uploaded wafers recorded' };
  save();
}
summary.finished = new Date().toISOString();
save();
console.log(`\nsbl-syl summary: ${path.relative(ROOT, path.join(OUT, 'summary.json'))}`);
for (const [k, v] of Object.entries(summary.stages)) console.log(`  ${k}: exit ${v.exit} (${v.minutes ?? '-'} min)`);
