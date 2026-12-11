/**
 * Playwright configuration - yieldWerx Web SPC module (Closed Loop Monitoring > SPC), build 4.2.27.22023.
 * Headed and maximised (QA owner: test in the visible web app). SPC templates are created from the yieldWerx desktop
 * (src/core/spcDesktop.ts); the feature-file prefix is the lifecycle order. @realtime-upload (07) runs only with
 * SPC_REALTIME=1, after the historical stage (SPC_KEEP=1).
 */
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

import { loadConfig } from './src/core/config';
import { authStatePath } from './src/core/paths';

const config = loadConfig();
const common = 'not @automation-deferred and not @retired and not @manual and not @pending-automation';
const bddTestDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: 'steps/**/*.ts',
  tags: process.env.SPC_REALTIME === '1' ? `@realtime-upload and ${common}` : `not @realtime-upload and ${common}`,
});

export default defineConfig({
  testDir: bddTestDir,
  globalSetup: './src/core/global-setup.ts',
  globalTeardown: './src/core/global-teardown.ts',
  timeout: 30 * 60_000,
  expect: { timeout: 15_000 },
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
    testIdAttribute: 'id',
    trace: 'retain-on-failure',
    screenshot: 'on',
    video: 'retain-on-failure',
    actionTimeout: 60_000,
    navigationTimeout: 120_000,
    storageState: authStatePath('qa'),
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: null, deviceScaleFactor: undefined, launchOptions: { args: ['--start-maximized'] }, headless: false },
    },
  ],
});
