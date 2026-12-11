/**
 * Wafer-write guard and shared wafer clearing.
 *
 * GDBN_NO_WAFER_WRITES=1 makes every UI action that creates wafers (SAVE TO
 * YIELDWERX, SAVE ALL TO YIELDWERX, automation Yes / No that starts
 * processing, Manual PAT save) throw before it clicks. It exists so a partial
 * live run can share the database with another suite without ever creating or
 * deleting a wafer, even if a scenario is selected by mistake.
 *
 * Wafer clearing is delegated to the shared script web-modules/shared/
 * clear-web-wafers.mjs (desktop app Delete Data; the web app cannot delete
 * wafers). It honours SKIP_WAFER_CLEAR=1 itself; this wrapper also skips when
 * the script is absent.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { createLogger } from './logger';
import { PROJECT_ROOT } from './paths';

const log = createLogger('Safety');

export function assertWaferWritesAllowed(action: string): void {
  if (process.env.GDBN_NO_WAFER_WRITES === '1') {
    throw new Error(`Blocked by GDBN_NO_WAFER_WRITES=1: "${action}" would create wafers. Run without the flag to execute it.`);
  }
}

export const CLEAR_SCRIPT = path.resolve(PROJECT_ROOT, '..', 'shared', 'clear-web-wafers.mjs');

/**
 * Deletes every web-generated wafer (Probing_Sequence -2 .. -13, including PAT
 * P wafers) through the shared script. Throws if the script fails, because a
 * dirty wafer state makes the count-based oracles below meaningless.
 */
export function clearWebWafers(reason: string): void {
  if (process.env.SKIP_WAFER_CLEAR === '1') {
    log.info(`wafer clear skipped (SKIP_WAFER_CLEAR=1) — ${reason}`);
    return;
  }
  if (!fs.existsSync(CLEAR_SCRIPT)) {
    log.info(`wafer clear skipped (${CLEAR_SCRIPT} not present) — ${reason}`);
    return;
  }
  const out = execFileSync('node', [CLEAR_SCRIPT, '--reason', `gdbn: ${reason}`], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
    env: process.env,
    timeout: 20 * 60_000,
  });
  log.info(out.trim());
}
