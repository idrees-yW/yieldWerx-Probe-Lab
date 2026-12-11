/**
 * GDBN desktop-verification expectation builder (desktop-verification/expected.spec.ts). No browser, no global
 * setup/teardown (it must not reset fixtures or clear wafers), database reads only. Run with DESKTOP_PHASE=<phase>
 * after the GDBN run and before any wafer is cleared; its output feeds ../shared/desktop/desktop-verify.mjs.
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './desktop-verification',
  outputDir: './reports/desktop/test-output',
  timeout: 30 * 60_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
});
