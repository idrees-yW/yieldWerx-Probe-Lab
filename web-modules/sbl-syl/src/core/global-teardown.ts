import { deleteSuiteRules } from './suite-reset';

/** SBLSYL_KEEP=1 keeps the rules (e.g. to run the @realtime-upload feature later on the executed rules). */
export default async function globalTeardown(): Promise<void> {
  if (process.env.SBLSYL_KEEP !== '1') deleteSuiteRules('teardown');
}
