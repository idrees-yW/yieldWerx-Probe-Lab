/**
 * BDD bindings: the single import point for every SPC step file.
 * Known-defect convention (as in the GDBN / SBL-SYL suites): a scenario tagged @known-defect:<KEY> keeps its full
 * assertions and is expected to fail; it turns red the day the defect is fixed.
 */
import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

import { test } from '@core/fixtures';

export const { Given, When, Then, Before } = createBdd(test);
export { test, expect };

Before(async ({ $tags, $testInfo }) => {
  const defect = $tags.find((t) => t.startsWith('@known-defect:'));
  if (defect) $testInfo.fail(true, `${defect.slice(1)} - see docs/qa/spc-automation-suite/bugs/`);
});
