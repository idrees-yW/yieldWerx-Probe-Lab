/**
 * Hooks into things outside the browser and the read-only database:
 *
 *  - clearWebWafers(): the shared desktop-driven script that deletes every
 *    generated (P/G/Z/MP...) wafer between automation levels. The web app has
 *    no wafer delete. Honours SKIP_WAFER_CLEAR=1 (the script itself does too)
 *    and is skipped with a warning when the shared script is absent.
 *  - runHook(): realtime upload / re-probe / desktop hard-delete commands the
 *    @realtime-upload feature needs. They are environment-specific (a loader
 *    drop folder, a desktop action), so each is an env-configured command; an
 *    unconfigured hook fails the step with an explicit message.
 *  - serviceLogLines(): lines written to the PAT (or GDBN / web) service log
 *    since a moment, from a configured log directory.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { createLogger } from './logger';
import { PROJECT_ROOT } from './paths';

const log = createLogger('EnvHooks');

export const CLEAR_WAFERS_SCRIPT = path.resolve(PROJECT_ROOT, '..', 'shared', 'clear-web-wafers.mjs');

export function waferClearSkipped(): boolean {
  return process.env.SKIP_WAFER_CLEAR === '1';
}

/**
 * Clears PAT-REG web wafers through scripts/clear-pat-wafers.mjs, which only runs the shared desktop
 * script when every web wafer present belongs to a PAT-REG policy (it refuses otherwise).
 */
export function clearWebWafers(reason: string): 'cleared' | 'skipped' | 'missing' {
  if (waferClearSkipped()) {
    log.info(`wafer clear skipped (SKIP_WAFER_CLEAR=1) — ${reason}`);
    return 'skipped';
  }
  if (!fs.existsSync(CLEAR_WAFERS_SCRIPT)) {
    log.warn(`wafer clear script not found at ${CLEAR_WAFERS_SCRIPT} — ${reason}`);
    return 'missing';
  }
  execFileSync('node', [path.join(PROJECT_ROOT, 'scripts', 'clear-pat-wafers.mjs'), '--reason', reason], {
    cwd: PROJECT_ROOT,
    stdio: 'inherit',
    timeout: 15 * 60_000,
  });
  return 'cleared';
}

/**
 * Runs an environment-configured command (for example PAT_UPLOAD_CMD) with
 * extra arguments and returns its stdout. Throws when the hook is not set.
 */
export function runHook(envVar: string, args: readonly string[]): string {
  const cmd = process.env[envVar];
  if (!cmd) {
    throw new Error(
      `${envVar} is not configured: this step needs an environment hook (see README "Real-time upload hooks")`,
    );
  }
  log.info(`running ${envVar} ${args.join(' ')}`);
  return execFileSync(cmd, [...args], { cwd: PROJECT_ROOT, encoding: 'utf8', shell: true, timeout: 30 * 60_000 });
}

/** Lines written to log files under a configured directory since `since` (file mtime filter). */
/** Log file of each service in C:\YieldWerxLogs (QA owner 2026-11-17). */
const LOG_FILES: Record<string, RegExp> = {
  PAT_SERVICE_LOG_DIR: /^yw_pat_service\.log$/i,
  GDBN_SERVICE_LOG_DIR: /^yw_gdbn_service\.log$/i,
  WEB_LOG_DIR: /^yw_web\.log$/i,
};

/** Byte offsets recorded before the run for files IIS keeps locked (reports/log-baseline-*.txt: "<bytes> <path>"). */
function logBaselines(): Map<string, number> {
  const out = new Map<string, number>();
  const dir = path.join(PROJECT_ROOT, 'reports');
  if (!fs.existsSync(dir)) return out;
  // Only the newest baseline counts: scripts/run-regression.mjs writes a fresh one immediately before a full run.
  for (const f of fs.readdirSync(dir).filter((x) => /^log-baseline-.*\.txt$/.test(x)).sort().slice(-1)) {
    for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/)) {
      const m = line.trim().match(/^(\d+)\s+(.+)$/);
      if (m) out.set(path.basename(m[2] as string).toLowerCase(), Number(m[1]));
    }
  }
  return out;
}

/**
 * Lines a service wrote to its log after `since`. The folder defaults to C:\YieldWerxLogs; only the
 * service's own file is read, and for a file with a recorded baseline only the bytes after that offset.
 * Throws when the file does not exist (nothing could be checked).
 */
export function serviceLogLines(envVar: 'PAT_SERVICE_LOG_DIR' | 'GDBN_SERVICE_LOG_DIR' | 'WEB_LOG_DIR', since: Date): string[] {
  const dir = process.env[envVar] ?? 'C:\\YieldWerxLogs';
  if (!fs.existsSync(dir)) throw new Error(`${envVar}=${dir} does not exist`);
  const want = LOG_FILES[envVar] as RegExp;
  const files = fs.readdirSync(dir).filter((f) => want.test(f));
  if (!files.length) throw new Error(`no ${want.source} in ${dir}: the service wrote no log, so nothing could be checked`);
  const baselines = logBaselines();
  const lines: string[] = [];
  for (const f of files) {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (!st.isFile() || st.mtime < since) continue;
    const offset = Math.min(baselines.get(f.toLowerCase()) ?? 0, st.size);
    const fd = fs.openSync(p, 'r');
    const buf = Buffer.alloc(st.size - offset);
    fs.readSync(fd, buf, 0, buf.length, offset);
    fs.closeSync(fd);
    for (const line of buf.toString('utf8').split(/\r?\n/)) {
      const m = line.match(/^(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2})/);
      if (m && new Date(m[1] as string) < since) continue;
      lines.push(`${f}: ${line}`);
    }
  }
  return lines;
}

export const errorLines = (lines: readonly string[]): string[] => lines.filter((l) => /\b(error|exception|fatal)\b/i.test(l));
