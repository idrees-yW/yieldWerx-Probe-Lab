/**
 * Typed Playwright fixtures — the dependency-injection backbone for PAT
 * automation. Provides `config` and `scenarioState` to BDD steps, plus one
 * fixture per page/component object so steps receive a ready instance by
 * destructuring rather than constructing one themselves.
 *
 * Cross-scenario facts (a rule another feature created, the P wafers an
 * automation produced) are re-derived from the database, never carried in
 * memory: Playwright restarts its worker after a failed test, which would
 * silently drop any worker-scoped state.
 */
import { test as base } from 'playwright-bdd';

import { AppDialogs, SideMenu } from '@components/index';
import {
  AutomateBusinessRulesPage,
  LoginPage,
  ManualPatPage,
  ManualPatResultPage,
  PatDashboardPage,
  PatPoliciesPage,
  PatRadialZonesPage,
  PatRulesPage,
} from '@pages/index';
import { loadConfig, type EnvironmentConfig } from './config';

interface PatFixtures {
  config: EnvironmentConfig;
  scenarioState: Map<string, unknown>;
  loginPage: LoginPage;
  sideMenu: SideMenu;
  appDialogs: AppDialogs;
  rulesPage: PatRulesPage;
  policiesPage: PatPoliciesPage;
  zonesPage: PatRadialZonesPage;
  manualPatPage: ManualPatPage;
  resultPage: ManualPatResultPage;
  automatePage: AutomateBusinessRulesPage;
  dashboardPage: PatDashboardPage;
}

export const test = base.extend<PatFixtures>({
  config: async ({}, use) => {
    await use(loadConfig());
  },
  scenarioState: async ({}, use) => {
    await use(new Map<string, unknown>());
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  sideMenu: async ({ page }, use) => {
    await use(new SideMenu(page));
  },
  appDialogs: async ({ page }, use) => {
    await use(new AppDialogs(page));
  },
  rulesPage: async ({ page }, use) => {
    await use(new PatRulesPage(page));
  },
  policiesPage: async ({ page }, use) => {
    await use(new PatPoliciesPage(page));
  },
  zonesPage: async ({ page }, use) => {
    await use(new PatRadialZonesPage(page));
  },
  manualPatPage: async ({ page }, use) => {
    await use(new ManualPatPage(page));
  },
  resultPage: async ({ page }, use) => {
    await use(new ManualPatResultPage(page));
  },
  automatePage: async ({ page }, use) => {
    await use(new AutomateBusinessRulesPage(page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(new PatDashboardPage(page));
  },
});
