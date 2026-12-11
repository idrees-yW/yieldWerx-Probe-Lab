/** One-off probes requested by the QA owner (adhoc/*.spec.ts). No global setup/teardown. */
import { defineConfig, devices } from '@playwright/test';
import { loadConfig } from './src/core/config';
import { authStatePath } from './src/core/paths';

const config = loadConfig();
export default defineConfig({
  testDir: './adhoc',
  outputDir: './reports/adhoc-output',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: config.baseUrl, testIdAttribute: 'id', storageState: authStatePath('qa'), actionTimeout: 60_000, navigationTimeout: 120_000, screenshot: 'on', ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
});
