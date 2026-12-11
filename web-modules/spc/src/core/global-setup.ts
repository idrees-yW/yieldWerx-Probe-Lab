import { deleteSuiteTemplates, login } from './suite';

/** login; remove templates a previous run left behind (unless SPC_KEEP_AT_SETUP=1, used by the real-time stage) */
export default async function globalSetup(): Promise<void> {
  await login();
  if (process.env.SPC_KEEP_AT_SETUP !== '1') deleteSuiteTemplates('setup');
}
