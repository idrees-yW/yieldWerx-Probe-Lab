/**
 * Playwright configuration — the real yieldWerx Web GDBN / GDBN-Z module
 * (build 4.2.27.22021). No webServer block: the application is started and
 * owned outside this project; Playwright only connects to it at config.baseUrl.
 */
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

import { loadConfig } from './src/core/config';
import { authStatePath } from './src/core/paths';

const config = loadConfig();

const bddTestDir = defineBddConfig({
  /*
   * Feature files carry a numeric prefix (01- … 16-) that IS the lifecycle
   * order: bin colours, filters, rules, policies, Manual GDBN, automation,
   * dashboards, un-automate / delete, post-PAT, PAT-on-GDBN, lot completion,
   * teardown. With one worker and fullyParallel off, Playwright runs the
   * generated files in that alphabetical order.
   */
  features: 'features/**/*.feature',
  steps: 'steps/**/*.ts',
  /*
   * The 17 @automation-deferred scenarios (TC-GDBN-REG-044 … 060: MES / HTKS
   * feed, WIP and leftover services) stay in the approved feature files but are
   * not generated, so they can never run.
   */
  tags: 'not @automation-deferred',
});

export default defineConfig({
  testDir: bddTestDir,
  /*
   * delete → rebuild → exercise → delete: globalSetup removes this suite's own
   * GDBN-REG-* automations, policies, rules and filters (and clears web
   * wafers through web-modules/shared/clear-web-wafers.mjs); the feature files
   * rebuild and exercise them; globalTeardown deletes them again. Nothing not
   * named GDBN-REG-* is ever touched (src/core/global-reset.ts).
   */
  globalSetup: './src/core/global-setup.ts',
  globalTeardown: './src/core/global-teardown.ts',
  /*
   * 15 minutes per scenario: the automation scenarios (09, 12, 14) poll the
   * database until 20 G wafers and 20 active GDBN-Z wafers exist, which the
   * app's background service produces at its own pace; Manual GDBN
   * Calculate alone was observed taking up to a minute.
   */
  timeout: 15 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  /*
   * @cross-module scenarios need the PAT regression's policies and P wafers. They run only in the combined
   * PAT + GDBN regression (GDBN_CROSS_MODULE=1); the separate GDBN regression leaves them out (QA owner, 2026-11-24).
   */
  // @realtime-upload needs a wafer upload the web suite cannot perform yet (planned later work); GDBN_REALTIME=1 includes it.
  grepInvert: (() => {
    const out = [process.env.GDBN_CROSS_MODULE === '1' ? '' : '@cross-module', process.env.GDBN_REALTIME === '1' ? '' : '@realtime-upload'].filter(Boolean);
    return out.length ? new RegExp(out.join('|')) : undefined;
  })(),
  /* One shared, stateful application: later files depend on records earlier files created. */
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
     * This legacy ASP.NET MVC app has no data-testid; every control carries a
     * stable HTML id (Rule_Name, IsPatRequired, btn-save-to-yieldwerx, …), so
     * getByTestId() targets `id`.
     */
    testIdAttribute: 'id',
    /* GDBN_EVIDENCE=1 keeps trace / screenshot / video for every test — needed for expected failures
       (@known-defect), whose artifacts retain-on-failure would discard. */
    trace: process.env.GDBN_EVIDENCE === '1' ? 'on' : 'retain-on-failure',
    screenshot: process.env.GDBN_EVIDENCE === '1' ? 'on' : 'only-on-failure',
    video: process.env.GDBN_EVIDENCE === '1' ? 'on' : 'retain-on-failure',
    acceptDownloads: true,
    actionTimeout: 60_000,
    navigationTimeout: 120_000,
    /* Logged in once by globalSetup; every scenario starts authenticated. */
    storageState: authStatePath('qa'),
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        /* Headed and maximized: viewport null + --start-maximized (deviceScaleFactor must be unset with a null viewport). */
        viewport: null,
        deviceScaleFactor: undefined,
        launchOptions: { args: ['--start-maximized'] },
        headless: false, // QA owner: every test runs in a visible browser
      },
    },
  ],
});
