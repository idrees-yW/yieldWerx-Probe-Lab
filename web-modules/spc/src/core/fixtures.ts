/** Typed fixtures for the SPC suite: config, scenarioState, dialogLog and one fixture per page object. */
import { test as base } from 'playwright-bdd';

import { SpcChartPage, SpcDashboardPage, SpcReportPage, SpcTemplatesPage } from '../pages/SpcPages';
import { loadConfig, type EnvironmentConfig } from './config';

interface SpcFixtures {
  config: EnvironmentConfig;
  scenarioState: Map<string, unknown>;
  dialogLog: string[];
  templatesPage: SpcTemplatesPage;
  chartPage: SpcChartPage;
  reportPage: SpcReportPage;
  dashboardPage: SpcDashboardPage;
}

export const test = base.extend<SpcFixtures>({
  config: async ({}, use) => {
    await use(loadConfig());
  },
  scenarioState: async ({}, use) => {
    await use(new Map<string, unknown>());
  },
  dialogLog: [
    async ({ page }, use) => {
      const log: string[] = [];
      page.on('dialog', async (d) => {
        log.push(d.message());
        await d.accept().catch(() => undefined);
      });
      // evidence for UI findings (e.g. the #dim-cover spinner that stays up): browser errors and failed requests
      page.on('console', (m) => {
        if (m.type() === 'error') console.log(`[browser console error] ${m.text().slice(0, 300)}`);
      });
      page.on('pageerror', (e) => console.log(`[browser page error] ${e.message.slice(0, 300)}`));
      page.on('response', (r) => {
        if (r.status() >= 400) console.log(`[http ${r.status()}] ${r.request().method()} ${r.url()}`);
      });
      page.on('requestfailed', (r) => console.log(`[request failed] ${r.method()} ${r.url()} ${r.failure()?.errorText ?? ''}`));
      await use(log);
    },
    { auto: true },
  ],
  templatesPage: async ({ page }, use) => use(new SpcTemplatesPage(page)),
  chartPage: async ({ page }, use) => use(new SpcChartPage(page)),
  reportPage: async ({ page }, use) => use(new SpcReportPage(page)),
  dashboardPage: async ({ page }, use) => use(new SpcDashboardPage(page)),
});
