import { deleteSuiteTemplates } from './suite';

/** SPC_KEEP=1 keeps the templates (the real-time stage runs on them after the historical stage). */
export default async function globalTeardown(): Promise<void> {
  if (process.env.SPC_KEEP !== '1') deleteSuiteTemplates('teardown');
}
