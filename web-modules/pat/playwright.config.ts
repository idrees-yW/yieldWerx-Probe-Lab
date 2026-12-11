/**
 * Playwright configuration — the real yieldWerx Web PAT module (build
 * 4.2.27.22021). No webServer block: the application is started and owned
 * outside this project; Playwright only connects to it at config.baseUrl.
 */
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

import { loadConfig } from './src/core/config';
import { authStatePath } from './src/core/paths';

const config = loadConfig();

const bddTestDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: 'steps/**/*.ts',
  /*
   * The five scenarios kept as `@manual @automation-deferred` (TC-PAT-REG-007,
   * 023, 037, 038, 039 — open data questions approved as manual-only at the
   * Design Gate) stay in the feature files but are never generated or run.
   */
  tags: 'not @automation-deferred',
});

export default defineConfig({
  testDir: bddTestDir,
  /*
   * delete -> rebuild -> exercise -> delete: globalSetup removes PAT-REG-*
   * leftovers and saves the login session; globalTeardown removes whatever
   * 09-pat-teardown did not and clears generated web wafers through the
   * shared desktop script (skipped with SKIP_WAFER_CLEAR=1). Only items named
   * PAT-REG-* are ever touched (src/core/suite.ts).
   */
  globalSetup: './src/core/global-setup.ts',
  globalTeardown: './src/core/global-teardown.ts',
  /*
   * 10 minutes per scenario: the automation scenarios wait for the PAT
   * service to process 20-40 historical wafers, and Manual PAT runs reload
   * per-die wafer data in several sequential calls.
   */
  timeout: 600_000,
  expect: { timeout: 15_000 },
  /*
   * One worker, files in name order, scenarios in file order: the features
   * are a lifecycle (rules -> policies -> Manual PAT -> automation ->
   * teardown) against one shared, stateful application, so they must never
   * run concurrently or out of order.
   */
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'reports/playwright-report' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
    ['json', { outputFile: 'reports/results.json' }],
  ],
  use: {
    baseURL: config.baseUrl,
    /*
     * This ASP.NET MVC app has no data-testid; every form field, grid and
     * action button carries a stable `id` (Rule_Name, PolicyName,
     * btn-save-automate-policy, RulesGrid ...). Pointing getByTestId() at `id`
     * makes it the locator-policy-compliant vocabulary for this app.
     */
    testIdAttribute: 'id',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    acceptDownloads: true,
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
    /* Logged in once by globalSetup; every scenario starts authenticated. */
    storageState: authStatePath('qa'),
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        /* Headed and maximized: a null viewport takes the real window size. */
        viewport: null,
        deviceScaleFactor: undefined,
        headless: false,
        launchOptions: { args: ['--start-maximized'] },
      },
    },
  ],
});
