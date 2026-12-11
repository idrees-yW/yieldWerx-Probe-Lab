/**
 * Runs once before any feature: logs in (saving the session every scenario
 * reuses) and removes any PAT-REG-* leftovers so the run starts from the clean
 * slate the lifecycle expects (delete -> rebuild -> exercise -> delete).
 */
import { resetPatFixtures } from './global-reset';

export default async function globalSetup(): Promise<void> {
  await resetPatFixtures('setup');
}
