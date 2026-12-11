/**
 * BDD bindings — the single import point for every PAT step definition file.
 * Steps MUST import `expect` from here (the assertion vocabulary point).
 */
import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';

import { test } from '@core/fixtures';

export const { Given, When, Then, Before, After } = createBdd(test);
export { test, expect };
