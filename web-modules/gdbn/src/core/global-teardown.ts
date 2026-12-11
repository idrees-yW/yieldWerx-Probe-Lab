/**
 * Runs once after the whole suite (pass or fail):
 *   1. diffs the run-level source-wafer baseline (BLOCKING — the run fails on any change),
 *   2. records the desktop-verification status,
 *   3. the same safety net as globalSetup — un-automates and deletes GDBN-REG-* automations,
 *      then the GDBN-REG-* policies, rules and filters, then clears web wafers (last).
 */
import fs from 'node:fs';
import path from 'node:path';

import { resetGdbnFixtures } from './global-reset';
import { createLogger } from './logger';
import { PROJECT_ROOT } from './paths';
import { verifySourceBaseline } from './sourceBaseline';

const log = createLogger('GlobalTeardown');

function recordDesktopStatus(): void {
  const note =
    process.env.GDBN_SKIP_DESKTOP_PAUSE === '1'
      ? 'desktop verification deferred by owner (GDBN_SKIP_DESKTOP_PAUSE=1); DB verification only'
      : 'desktop verification not performed by this runner (no desktop pause exists); generated wafers are listed in reports/generated-wafers.json';
  fs.mkdirSync(path.join(PROJECT_ROOT, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(PROJECT_ROOT, 'reports', 'desktop-verification.txt'), `${new Date().toISOString()} ${note}\n`);
  log.info(note);
}

export default async function globalTeardown(): Promise<void> {
  let violations: string[];
  try {
    violations = verifySourceBaseline();
  } catch (error) {
    violations = [`source baseline check failed to run: ${error instanceof Error ? error.message : String(error)}`];
  }
  recordDesktopStatus();
  // GDBN_KEEP_FIXTURES=1: keep the GDBN-REG-* automation, policies and rules (and wafers) for a following cross-module
  // case (TC-PAT-REG-047 automates a PAT policy beside the GDBN-REG policy); the next GDBN run's setup removes them.
  if (process.env.GDBN_KEEP_FIXTURES === '1') log.info('teardown reset skipped (GDBN_KEEP_FIXTURES=1)');
  else await resetGdbnFixtures('teardown');
  if (violations.length) throw new Error(`BLOCKER — source wafers changed during the run:\n${violations.join('\n')}`);
}
