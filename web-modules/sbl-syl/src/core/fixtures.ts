/**
 * Typed Playwright fixtures for the SBL/SYL suite: config, scenarioState, dialogLog and one fixture per page object.
 */
import { test as base } from 'playwright-bdd';

import { SblSylChartPage, SblSylDashboardPage, SblSylRulesPage, SblSylTemplatePage } from '../pages/SblSylPages';
import { loadConfig, type EnvironmentConfig } from './config';

interface SblSylFixtures {
  config: EnvironmentConfig;
  scenarioState: Map<string, unknown>;
  dialogLog: string[];
  rulesPage: SblSylRulesPage;
  templatePage: SblSylTemplatePage;
  chartPage: SblSylChartPage;
  dashboardPage: SblSylDashboardPage;
}

export const test = base.extend<SblSylFixtures>({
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
      await use(log);
    },
    { auto: true },
  ],
  rulesPage: async ({ page }, use) => use(new SblSylRulesPage(page)),
  templatePage: async ({ page }, use) => use(new SblSylTemplatePage(page)),
  chartPage: async ({ page }, use) => use(new SblSylChartPage(page)),
  dashboardPage: async ({ page }, use) => use(new SblSylDashboardPage(page)),
});
