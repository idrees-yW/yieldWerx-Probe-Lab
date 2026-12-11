/**
 * BDD bindings — the single import point for every GDBN step definition file.
 * Steps MUST import `expect` from here (the assertion vocabulary point).
 */
import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

import { test } from '@core/fixtures';

export const { Given, When, Then, Before } = createBdd(test);
export { test, expect };

/**
 * Known-defect convention (docs/KNOWN-ISSUES.md): a scenario tagged
 * @known-defect:<KEY> keeps its full, correct assertions and is marked
 * expected-to-fail. Playwright reports it as "expected failure" while the
 * defect exists and as a FAILED run ("expected to fail, but passed") the day
 * the defect is fixed — the signal to remove the tag. The assertion is never
 * weakened.
 */
Before(async ({ $tags, $testInfo }) => {
  const defect = $tags.find((t) => t.startsWith('@known-defect:'));
  if (defect) $testInfo.fail(true, `${defect.slice(1)} — see docs/KNOWN-ISSUES.md`);
});
