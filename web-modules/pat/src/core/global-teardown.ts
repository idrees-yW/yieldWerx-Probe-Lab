/**
 * Runs once after the suite, pass or fail: deletes every PAT-REG-* item that
 * 09-pat-teardown did not (an interrupted or partial run), then clears web
 * wafers through the shared desktop script unless SKIP_WAFER_CLEAR=1.
 */
import { resetPatFixtures } from './global-reset';

export default async function globalTeardown(): Promise<void> {
  await resetPatFixtures('teardown');
}
