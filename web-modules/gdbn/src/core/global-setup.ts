/**
 * Runs once before any test file: fingerprints the source wafers (run-level baseline,
 * src/core/sourceBaseline.ts), logs in once (saving the session every scenario reuses)
 * and deletes this suite's own GDBN-REG-* leftovers. Wafers are not cleared at setup
 * unless GDBN_CLEAR_AT_SETUP=1 (README "Run phases").
 */
import { resetGdbnFixtures } from './global-reset';
import { captureSourceBaseline } from './sourceBaseline';

export default async function globalSetup(): Promise<void> {
  captureSourceBaseline();
  await resetGdbnFixtures('setup');
}
