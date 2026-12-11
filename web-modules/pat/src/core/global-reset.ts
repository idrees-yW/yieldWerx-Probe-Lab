/**
 * Shared reset for globalSetup and globalTeardown: removes every active
 * PAT-REG-* item this suite owns, in dependency order —
 *   automation entries (un-automate first, then delete)
 *   -> policies -> rules -> radial zones —
 * through the real UI, leaving every other record untouched. The names come
 * from the database (active rows with the suite prefix), so leftovers of an
 * interrupted run or of exploratory work are cleaned too.
 *
 * Then, if wafers may have been generated, the shared desktop script clears
 * web wafers (skipped with SKIP_WAFER_CLEAR=1).
 *
 * Forgiving by design (as in the SWM suite): a reset must never turn a run
 * red, so each failure is logged and the next item is attempted.
 */
import { chromium, selectors } from '@playwright/test';
import fs from 'node:fs';

import { AutomateBusinessRulesPage } from '../pages/AutomateBusinessRulesPage';
import { LoginPage } from '../pages/LoginPage';
import { PatPoliciesPage } from '../pages/PatPoliciesPage';
import { PatRadialZonesPage } from '../pages/PatRadialZonesPage';
import { PatRulesPage } from '../pages/PatRulesPage';
import { credentialsFor, loadConfig } from './config';
import { query } from './db';
import { clearWebWafers } from './environment-hooks';
import { createLogger } from './logger';
import { AUTH_DIR, authStatePath } from './paths';
import { SUITE_PREFIX } from './suite';

const log = createLogger('GlobalReset');

const like = `'${SUITE_PREFIX.replace(/'/g, "''")}%'`;

function activeSuiteNames(): { automations: string[]; policies: string[]; rules: string[]; zones: string[] } {
  const col = (rows: Record<string, unknown>[], k: string): string[] => [...new Set(rows.map((r) => String(r[k])))];
  return {
    automations: col(
      query(`select p.PolicyName from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where a.IsActive=1 and p.PolicyName like ${like}`),
      'PolicyName',
    ),
    policies: col(query(`select PolicyName from PAT_Policies where IsActive=1 and PolicyName like ${like}`), 'PolicyName'),
    rules: col(query(`select Rule_Name from PAT_RulesDetails where IsActive=1 and Rule_Name like ${like}`), 'Rule_Name'),
    zones: col(query(`select ZoneName from PAT_Radial_Zones where IsActive=1 and ZoneName like ${like}`), 'ZoneName'),
  };
}

async function attempt(label: string, what: string, fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return true;
  } catch (e) {
    log.warn(`[${label}] ${what} failed: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`);
    return false;
  }
}

export async function resetPatFixtures(label: 'setup' | 'teardown'): Promise<void> {
  selectors.setTestIdAttribute('id');
  const config = loadConfig();
  const onUnhandled = (e: unknown): void => log.info(`[${label}] swallowed an unhandled rejection (${e instanceof Error ? e.message : String(e)})`);
  process.on('unhandledRejection', onUnhandled);
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    browser = await chromium.launch({ headless: false, args: ['--start-maximized'] });
    const context = await browser.newContext({ viewport: null, baseURL: config.baseUrl });
    const page = await context.newPage();
    await new LoginPage(page).signIn(credentialsFor(config, 'qa'));
    if (label === 'setup') {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
      await context.storageState({ path: authStatePath('qa') });
    }

    const mode = process.env.PAT_RESET ?? 'both';
    if (process.env.PAT_SKIP_RESET === '1' || mode === 'none' || (mode !== 'both' && mode !== label)) {
      log.info(`[${label}] reset skipped (PAT_RESET=${mode}) — suite items left in place`);
      return;
    }

    const names = activeSuiteNames();
    log.info(`[${label}] suite items: ${names.automations.length} automation(s), ${names.policies.length} polic(ies), ${names.rules.length} rule(s), ${names.zones.length} zone(s)`);

    const automate = new AutomateBusinessRulesPage(page);
    for (const n of names.automations) {
      await attempt(label, `automation ${n}`, async () => {
        await automate.goto();
        while (await automate.exists(n, 3_000)) {
          await automate.unautomateIfAutomated(n);
          await automate.goto();
          await automate.deleteEntry(n);
          await automate.goto();
        }
      });
    }

    const policies = new PatPoliciesPage(page);
    for (const n of names.policies) {
      await attempt(label, `policy ${n}`, async () => {
        await policies.goto();
        if (await policies.exists(n)) await policies.deleteRow(n);
      });
    }

    const rules = new PatRulesPage(page);
    for (const n of names.rules) {
      await attempt(label, `rule ${n}`, async () => {
        await rules.goto();
        if (await rules.exists(n)) await rules.deleteRow(n);
      });
    }

    const zones = new PatRadialZonesPage(page);
    for (const n of names.zones) {
      await attempt(label, `zone ${n}`, async () => {
        await zones.goto();
        if (await zones.exists(n)) await zones.deleteZone(n);
      });
    }

    const left = activeSuiteNames();
    const remaining = [...left.automations, ...left.policies, ...left.rules, ...left.zones];
    log.info(`[${label}] done; ${remaining.length ? `still active: ${remaining.join(', ')}` : 'no PAT-REG-* item left'}`);
  } catch (e) {
    log.warn(`[${label}] reset skipped (${e instanceof Error ? e.message : String(e)})`);
  } finally {
    await browser?.close();
    process.off('unhandledRejection', onUnhandled);
  }

  const mode = process.env.PAT_RESET ?? 'both';
  if (process.env.PAT_SKIP_RESET === '1' || mode === 'none' || (mode !== 'both' && mode !== label)) return;
  try {
    clearWebWafers(`PAT suite ${label}`);
  } catch (e) {
    log.warn(`[${label}] wafer clear failed (${e instanceof Error ? e.message : String(e)})`);
  }
}
