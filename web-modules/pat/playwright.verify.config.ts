/**
 * Database verifier of generated PAT wafers (verification/generated-wafers.spec.ts). No browser, no
 * global setup: scripts/run-regression.mjs runs it with VERIFY_MODE=snapshot before and VERIFY_MODE=verify
 * after every wafer-creating phase, before any wafer is cleared.
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './verification',
  // Own output folder: Playwright empties its outputDir at start, which must never wipe the suite's test-results.
  outputDir: './reports/verification/test-output',
  timeout: 60 * 60_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
});
