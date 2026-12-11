import { deleteSuiteRules, login } from './suite-reset';

export default async function globalSetup(): Promise<void> {
  await login();
  if (process.env.SBLSYL_KEEP_AT_SETUP !== '1') deleteSuiteRules('setup');
}
