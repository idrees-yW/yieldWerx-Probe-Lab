/**
 * Playwright configuration - yieldWerx Web SBL/SYL module (Closed Loop Monitoring > SBL/SYL), build 4.2.27.22023.
 * Headed and maximised (QA owner 2026-11-26: test in the visible web app, not silently in the background).
 * Feature files carry a numeric prefix that IS the lifecycle order: rule form, rule lifecycle (create + execute),
 * templates, charts and limit calculation, dashboard, teardown. @realtime-upload (05) runs only with
 * SBLSYL_REALTIME=1, as a separate later step on the executed rules (run the historical pass with SBLSYL_KEEP=1).
 */
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

import { loadConfig } from './src/core/config';
import { authStatePath } from './src/core/paths';

const config = loadConfig();

const bddTestDir = defineBddConfig({
  features: 'features/**/*.feature',
  steps: 'steps/**/*.ts',
  tags: process.env.SBLSYL_REALTIME === '1' ? '@realtime-upload and not @automation-deferred and not @retired and not @skip-release:4.2.27.22023' : 'not @automation-deferred and not @realtime-upload and not @retired and not @skip-release:4.2.27.22023',
});

export default defineConfig({
  testDir: bddTestDir,
  globalSetup: './src/core/global-setup.ts',
  globalTeardown: './src/core/global-teardown.ts',
  timeout: 20 * 60_000,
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
