/**
 * Typed Playwright fixtures — the dependency-injection backbone for the GDBN
 * suite. Provides `config`, `scenarioState`, `dialogLog` and one fixture per
 * page / component object, so steps receive ready instances by destructuring.
 */
import { test as base } from 'playwright-bdd';

import {
  AutomatePolicyDialog,
  ConfirmationPopup,
  FilterDialog,
  Notifications,
  PolicyDialog,
  RuleDialog,
} from '@components/index';
import {
  AutomateBusinessRulesPage,
  BinColorsPage,
  GdbnDashboardPage,
  GdbnFiltersPage,
  GdbnPoliciesPage,
  GdbnRulesPage,
  LoginPage,
  ManualGdbnPage,
  ManualPatPage,
} from '@pages/index';
import { loadConfig, type EnvironmentConfig } from './config';

interface GdbnFixtures {
  config: EnvironmentConfig;
  scenarioState: Map<string, unknown>;
  /** Every native alert / confirm message of the scenario, in order (each is accepted). */
  dialogLog: string[];
  loginPage: LoginPage;
  notifications: Notifications;
  confirmationPopup: ConfirmationPopup;
  binColorsPage: BinColorsPage;
  filtersPage: GdbnFiltersPage;
  filterDialog: FilterDialog;
  rulesPage: GdbnRulesPage;
  ruleDialog: RuleDialog;
  policiesPage: GdbnPoliciesPage;
  policyDialog: PolicyDialog;
  manualGdbnPage: ManualGdbnPage;
  automatePage: AutomateBusinessRulesPage;
  automateDialog: AutomatePolicyDialog;
  gdbnDashboard: GdbnDashboardPage;
  gdbnzDashboard: GdbnDashboardPage;
  manualPatPage: ManualPatPage;
}

export const test = base.extend<GdbnFixtures>({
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
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  notifications: async ({ page }, use) => use(new Notifications(page)),
  confirmationPopup: async ({ page }, use) => use(new ConfirmationPopup(page)),
  binColorsPage: async ({ page }, use) => use(new BinColorsPage(page)),
  filtersPage: async ({ page }, use) => use(new GdbnFiltersPage(page)),
  filterDialog: async ({ page }, use) => use(new FilterDialog(page)),
  rulesPage: async ({ page }, use) => use(new GdbnRulesPage(page)),
  ruleDialog: async ({ page }, use) => use(new RuleDialog(page)),
  policiesPage: async ({ page }, use) => use(new GdbnPoliciesPage(page)),
  policyDialog: async ({ page }, use) => use(new PolicyDialog(page)),
  manualGdbnPage: async ({ page }, use) => use(new ManualGdbnPage(page)),
  automatePage: async ({ page }, use) => use(new AutomateBusinessRulesPage(page)),
  automateDialog: async ({ page }, use) => use(new AutomatePolicyDialog(page)),
  gdbnDashboard: async ({ page }, use) => use(new GdbnDashboardPage(page, 'GDBN')),
  gdbnzDashboard: async ({ page }, use) => use(new GdbnDashboardPage(page, 'GDBN-Z')),
  manualPatPage: async ({ page }, use) => use(new ManualPatPage(page)),
});
