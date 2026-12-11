#!/usr/bin/env node
// SPC regression, full cycle (QA owner weekend plan 2026-11-27). Headed throughout.
//   1. historical - features 01-06: templates created from the desktop, web checks against the die-table oracle;
//                   templates KEPT (SPC_KEEP=1)
//   2. realtime   - feature 07: charts kept open, 3 wafers uploaded through the Upload Service, open charts refresh
//   3. cleanup    - delete ONLY the suite's SpcTemplate rows (ids recorded at creation; scripts/spc-reset.ps1)
//   4. wafers     - delete the real-time test wafers (DB mark + desktop Delete Data, shared/clear-web-wafers.mjs)
// Usage (from web-modules/spc): node scripts/run-regression.mjs [--only historical,realtime,cleanup,wafers]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : null);
const STAGES = ['historical', 'realtime', 'cleanup', 'wafers'];
const run = arg('only')?.split(',') ?? STAGES;
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const OUT = path.join(ROOT, 'reports', 'regression', stamp);
fs.mkdirSync(OUT, { recursive: true });
const summary = { started: new Date().toISOString(), stages: {} };
const save = () => fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));

function step(name, args, env = {}) {
  console.log(`\n=== spc: ${name} - npx ${args.join(' ')}`);
  const t0 = Date.now();
  // Written live (not after the stage) so the owner's progress window can follow it.
  const logFile = path.join(OUT, `${name}.log`);
  const fd = fs.openSync(logFile, 'w');
  const r = spawnSync('npx', args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ['ignore', fd, fd], shell: true });
  fs.closeSync(fd);
  fs.writeFileSync(path.join(OUT, 'current.txt'), logFile);
  process.stdout.write(fs.readFileSync(logFile, 'utf8').split('\n').filter((l) => /passed|failed|skipped|flaky|TC-SPC/.test(l)).join('\n') + '\n');
  const tr = path.join(ROOT, 'test-results');
  if (args[0] === 'playwright' && fs.existsSync(tr)) fs.cpSync(tr, path.join(OUT, `${name}-test-results`), { recursive: true });
  summary.stages[name] = { exit: r.status, minutes: Math.round((Date.now() - t0) / 600) / 100, log: path.relative(ROOT, path.join(OUT, `${name}.log`)) };
  save();
  return r.status ?? 1;
}

if (run.includes('historical')) {
  step('bddgen', ['bddgen']);
  step('historical', ['playwright', 'test', '--project=chromium'], { SPC_KEEP: '1' });
}
if (run.includes('realtime')) {
  step('bddgen-realtime', ['bddgen'], { SPC_REALTIME: '1' });
  step('realtime', ['playwright', 'test', '--project=chromium'], { SPC_REALTIME: '1', SPC_KEEP: '1', SPC_KEEP_AT_SETUP: '1' });
  step('bddgen-back', ['bddgen']);
}
if (run.includes('cleanup')) {
  const r = spawnSync('npx', ['tsx', 'scripts/cleanup.ts'], { cwd: ROOT, encoding: 'utf8', shell: true });
  fs.writeFileSync(path.join(OUT, 'cleanup.log'), `${r.stdout}\n${r.stderr}`);
  summary.stages.cleanup = { exit: r.status };
  save();
}
if (run.includes('wafers')) {
  const file = path.join(ROOT, 'reports', 'realtime-uploads.json');
  const seqs = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).map((x) => x.waferSequence).filter(Boolean) : [];
  if (seqs.length) {
    const clear = () => spawnSync('node', [path.join(ROOT, '..', 'shared', 'clear-web-wafers.mjs'), '--reason', 'SPC regression real-time wafers', '--uploads', seqs.join(',')], { cwd: ROOT, encoding: 'utf8', shell: false });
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
console.log(`\nspc summary: ${path.relative(ROOT, path.join(OUT, 'summary.json'))}`);
for (const [k, v] of Object.entries(summary.stages)) console.log(`  ${k}: exit ${v.exit} (${v.minutes ?? '-'} min)`);
