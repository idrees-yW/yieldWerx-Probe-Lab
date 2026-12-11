/**
 * Desktop-verification expectation builder (desktop-verification/expected.spec.ts). No browser. Run by
 * scripts/desktop-phase.mjs after the DB verifier and before the clear; its output feeds
 * ../shared/desktop/desktop-verify.mjs, which drives the desktop reports.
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
