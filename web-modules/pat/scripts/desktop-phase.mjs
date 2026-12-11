// Automated desktop verification of one phase's generated wafers: build the expectations from the oracle
// (playwright.desktop.config.ts), then drive and read the desktop reports (../shared/desktop/desktop-verify.mjs).
// Called by run-regression.mjs after the DB verifier and before the clear; also runnable on its own:
//   node scripts/desktop-phase.mjs <phase> [--reports de,bh,...] [--dry-run]
// Returns/exits 0 when every value matched, 3 on a BLOCKER (mismatch or unreadable value), 4 when the desktop could
// not be driven. Any non-zero: keep the wafers.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function desktopPhase(phase, extra = []) {
  const out = path.join(ROOT, 'reports', 'desktop', phase);
  const exp = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '-c', 'playwright.desktop.config.ts'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, DESKTOP_PHASE: phase },
  });
  if (exp.status !== 0) {
    console.error(`Desktop expectations for "${phase}" could not be built (exit ${exp.status}).`);
    return 4;
  }
  const r = spawnSync(process.execPath, [path.join(ROOT, '..', 'shared', 'desktop', 'desktop-verify.mjs'), '--expected', path.join(out, 'expected.json'), '--out', out, ...extra], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  return r.status ?? 4;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [phase, ...rest] = process.argv.slice(2);
  if (!phase) {
    console.error('usage: node scripts/desktop-phase.mjs <phase> [--reports de,bh,sbdH,sbdS,wm,yw] [--dry-run]');
    process.exit(2);
  }
  if (!fs.existsSync(path.join(ROOT, 'reports', 'verification', `${phase}-verify.json`))) {
    console.error(`No DB verification report for "${phase}" (reports/verification/${phase}-verify.json).`);
    process.exit(2);
  }
  process.exit(desktopPhase(phase, rest));
}
