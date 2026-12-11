#!/usr/bin/env node
// The full PAT regression (npm run pat:regression), run as ordered phases so that each
// automation level's P wafers stay in place until the scenarios that read them have run
// (QA owner decision 2026-11-16): TC-033 creates a level's P wafers, TC-034 / TC-035 / TC-042
// verify them, and only then are they cleared (shared/clear-web-wafers.mjs, through
// scripts/clear-pat-wafers.mjs's guard: PAT-REG wafers only, refuses if any other web wafer exists).
//
// Global setup resets PAT-REG items only in the first phase and global teardown only in the
// last (PAT_RESET), so fixtures built in phase 1 survive into later phases.
// Usage: npm run pat:regression [-- --from <phase> | --only <phase,phase>]   (phases listed below)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tc = (...ids) => ids.map((i) => `@TC-PAT-REG-${i}\\b`).join('|');
const row = (id, policy) => `TC-PAT-REG-${id} - [^@]*${policy} `;

/**
 * Each phase: Playwright --grep, then whether PAT-REG wafers are cleared afterwards.
 * QA owner rule (2026-11-17, all web modules): automate ONE policy, verify it everywhere needed, delete its
 * auto wafers, un-automate / delete that automation (TC-050 deletes every PAT-REG entry), then the next
 * policy. Only one Automate Business Policy Rule per device / test program can exist.
 */
const PHASES = [
  { name: 'build-and-manual', grep: tc('001', '002', '003', '004', '005', '006', '008', '009', '010', '011', '012', '013', '014', '015', '016', '017', '018', '019', '020', '021', '022', '053', '024', '025', '026', '027', '028', '029', '030'), clear: true },
  { name: 'level-dynamic-dev', grep: [row('031', 'PAT-REG-CX-POL-DYNAMIC-DEV'), row('033', 'PAT-REG-CX-POL-DYNAMIC-DEV'), tc('034'), row('035', 'PAT-REG-CX-POL-DYNAMIC-DEV')].join('|'), clear: true },
  { name: 'level-dynamic-dev-delete', grep: tc('050'), clear: false },
  { name: 'level-dynamic-tp', grep: [row('031', 'PAT-REG-CX-POL-DYNAMIC-TP'), tc('032'), row('033', 'PAT-REG-CX-POL-DYNAMIC-TP'), row('035', 'PAT-REG-CX-POL-DYNAMIC-TP'), tc('042')].join('|'), clear: true },
  { name: 'level-dynamic-tp-delete', grep: tc('050'), clear: false },
  // TC-036, one policy per phase (QA owner 2026-11-18): automate + checks, DB verify, desktop pause, clear; then
  // TC-050 un-automates and deletes the entry before the next policy.
  { name: 'two-policies-dynamic-tp', grep: row('036', 'PAT-REG-CX-POL-DYNAMIC-TP'), clear: true },
  { name: 'two-policies-dynamic-tp-delete', grep: tc('050'), clear: false },
  { name: 'two-policies-copy', grep: row('036', 'PAT-REG-CX-POL-COPY'), clear: true },
  { name: 'two-policies-copy-delete', grep: tc('050'), clear: false },
  { name: 'level-static-dev', grep: [row('031', 'PAT-REG-CX-POL-STATIC-DEV'), row('033', 'PAT-REG-CX-POL-STATIC-DEV'), row('035', 'PAT-REG-CX-POL-STATIC-DEV')].join('|'), clear: true },
  { name: 'level-static-dev-delete', grep: tc('050'), clear: false },
  { name: 'level-static-tp', grep: [row('031', 'PAT-REG-CX-POL-STATIC-TP'), row('033', 'PAT-REG-CX-POL-STATIC-TP'), row('035', 'PAT-REG-CX-POL-STATIC-TP')].join('|'), clear: true },
  // 040/041 reuse the STATIC-TP entry (No = new data only); 049 needs that entry still attached.
  { name: 'static-tp-no-and-guards', grep: tc('040', '041', '048', '049'), clear: true },
  { name: 'level-static-tp-delete', grep: tc('050'), clear: false },
  { name: 'teardown', grep: tc('051', '052'), clear: true },
];

const from = process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : PHASES[0].name;
const start = PHASES.findIndex((p) => p.name === from);
if (start < 0) throw new Error(`Unknown phase "${from}"; phases: ${PHASES.map((p) => p.name).join(', ')}`);
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
if (only) for (const n of only) if (!PHASES.some((p) => p.name === n)) throw new Error(`Unknown phase "${n}"`);
const resumeAfter = process.argv.includes('--resume-after') ? process.argv[process.argv.indexOf('--resume-after') + 1] : null;
const resumeIdx = resumeAfter ? PHASES.findIndex((p) => p.name === resumeAfter) : -1;
if (resumeAfter && resumeIdx < 0) throw new Error(`Unknown phase "${resumeAfter}"`);
const run = only ? PHASES.filter((p) => only.includes(p.name)) : resumeAfter ? PHASES.slice(resumeIdx + 1) : PHASES.slice(start);
const startsAtBeginning = run[0] === PHASES[0];
const endsAtEnd = run[run.length - 1] === PHASES[PHASES.length - 1];
let failed = false;

const clear = (phaseName) => {
  if (process.env.SKIP_WAFER_CLEAR === '1') return;
  const c = spawnSync(process.execPath, ['scripts/clear-pat-wafers.mjs', '--reason', `PAT after ${phaseName}`], { cwd: ROOT, stdio: 'inherit' });
  if (c.status !== 0) {
    console.error(`Wafer clearing after "${phaseName}" failed or was refused; stopping before the next level.`);
    process.exit(2);
  }
};

// Fresh log baseline immediately before a full run (QA coordinator 2026-11-18): the byte size of every file in
// the log folder, so the log checks read only what this run wrote. Not retaken on --resume-after, so a resumed
// run keeps the offsets of the run it continues. Read-only on the logs (stat only); no service is touched.
if (startsAtBeginning && !resumeAfter) {
  const logDir = process.env.PAT_SERVICE_LOG_DIR ?? 'C:\\YieldWerxLogs';
  const lines = fs.existsSync(logDir)
    ? fs.readdirSync(logDir).filter((f) => fs.statSync(path.join(logDir, f)).isFile()).map((f) => `${fs.statSync(path.join(logDir, f)).size} ${path.join(logDir, f)}`)
    : [];
  const out = path.join(ROOT, 'reports', `log-baseline-${new Date().toISOString().slice(0, 10)}.txt`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${lines.join('\n')}\n`);
  console.log(`Log baseline: ${lines.length} file(s) in ${logDir} -> ${out}`);
}

// Resuming after a desktop-verification pause: that phase's wafers are verified on desktop now, so clear them first.
if (resumeAfter && PHASES[resumeIdx].clear) {
  console.log(`Resuming after "${resumeAfter}": desktop verification done; clearing its generated wafers.`);
  clear(resumeAfter);
}

const verify = (phaseName, mode) =>
  spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '-c', 'playwright.verify.config.ts'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, VERIFY_PHASE: phaseName, VERIFY_MODE: mode },
  }).status;

for (const [i, phase] of run.entries()) {
  // Setup reset only when the run starts at the first phase, teardown reset only when it ends at the last one.
  const doSetup = i === 0 && startsAtBeginning;
  const doTeardown = i === run.length - 1 && endsAtEnd;
  const reset = doSetup && doTeardown ? 'both' : doSetup ? 'setup' : doTeardown ? 'teardown' : 'none';
  console.log(`\n=== PAT regression phase "${phase.name}" (reset: ${reset}) ===`);
  // Wafer-creating phases: fingerprint the source wafers first (snapshot), verify every generated wafer and
  // every source wafer afterwards, BEFORE anything is cleared. A blocker stops the run with the evidence in place.
  // PAT_SKIP_DB_VERIFY=1 (QA owner 2026-12-07: the separate DB check took too long): the scenario-level DB checks
  // (TC-033 oracle per P wafer, TC-035 dashboard vs DB) still run; only this extra deep pass is skipped.
  const deep = process.env.PAT_SKIP_DB_VERIFY !== '1';
  if (deep && phase.clear && verify(phase.name, 'snapshot') !== 0) {
    console.error(`Source-wafer snapshot before "${phase.name}" failed; stopping.`);
    process.exit(4);
  }
  // Per-phase artifacts and results: each Playwright invocation empties its own outputDir only.
  const r = spawnSync(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', '--project=chromium', '--grep', phase.grep, '--output', `test-results/${phase.name}`, '--reporter=list,json'],
    {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, PAT_RESET: reset, PLAYWRIGHT_JSON_OUTPUT_NAME: `reports/regression/${phase.name}.json` },
    },
  );
  if (r.status !== 0) failed = true;
  if (phase.clear) {
    if (deep && verify(phase.name, 'verify') !== 0) {
      console.error(`Generated-wafer verification after "${phase.name}" found a blocker (see reports/verification/${phase.name}-verify.json); stopping WITHOUT clearing so the evidence stays in the database.`);
      process.exit(3);
    }
    // Strict verification (ii): desktop checks of every generated wafer happen BEFORE deletion. The runner
    // cannot drive the desktop reports inline, so it pauses here with the wafers kept.
    const report = deep ? JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', 'verification', `${phase.name}-verify.json`), 'utf8')) : { generatedWafers: [] };
    if (!deep) console.log(`
=== deep DB pass skipped after "${phase.name}" (PAT_SKIP_DB_VERIFY=1; scenario DB checks ran) ===`);
    const generated = report.generatedWafers ?? [];
    // PAT_SKIP_DESKTOP_PAUSE=1 (QA owner decision 2026-11-19): desktop verification deferred, no pause; the DB
    // verification above stays mandatory and blocking (exit 3 without clearing). Recorded in the phase report.
    if (generated.length && process.env.PAT_SKIP_DESKTOP_PAUSE === '1') {
      report.desktopVerification = `deferred by owner (PAT_SKIP_DESKTOP_PAUSE=1, ${new Date().toISOString()}): ${generated.length} generated wafer(s) cleared after DB verification only`;
      fs.writeFileSync(path.join(ROOT, 'reports', 'verification', `${phase.name}-verify.json`), JSON.stringify(report, null, 1));
      console.log(`\n=== desktop verification deferred by owner after "${phase.name}" (${generated.length} wafer(s), DB-verified) ===`);
    } else if (generated.length && process.env.PAT_DESKTOP_VERIFIED !== phase.name) {
      console.log(`\n=== DESKTOP VERIFICATION PAUSE after "${phase.name}" — ${generated.length} generated wafer(s) kept ===`);
      for (const g of generated) console.log(`  ${g.facility} ${g.testProgram} lot ${g.lot} wafer ${g.waferId} Probing_Sequence ${g.probingSequence} Wafer_Sequence ${g.wafer} (${g.policy}): oracle good ${g.oracle?.good}/${g.oracle?.total}, yield ${g.oracle?.yield}%`);
      console.log(`Resume (clears these wafers first): npm run pat:regression -- --resume-after ${phase.name}`);
      process.exit(10);
    }
    clear(phase.name);
  }
}
process.exit(failed ? 1 : 0);
