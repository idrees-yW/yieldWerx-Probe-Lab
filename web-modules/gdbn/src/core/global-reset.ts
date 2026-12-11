/**
 * Shared reset for globalSetup and globalTeardown: deletes this suite's own
 * active GDBN-REG-* records through the UI, in dependency order —
 *   1. Automate Business Rules on GDBN-REG-* policies (un-automate, then delete),
 *   2. GDBN-REG-* policies, 3. GDBN-REG-* rules, 4. GDBN-REG-* filters —
 * and then clears the web-generated wafers through the shared script.
 * Names come from the database (prefix match), so leftovers of earlier
 * exploratory work (GDBN-REG-CX-*) are cleaned too; nothing else is touched.
 *
 * Un-automating and deleting an automation never creates or deletes wafers.
 * Deliberately forgiving: every failure is logged and swallowed so a reset can
 * never turn a run red.
 */
import { chromium, selectors, type Page } from '@playwright/test';

import fs from 'node:fs';
import path from 'node:path';

import { ConfirmationPopup } from '../components/ConfirmationPopup';
import { AutomateBusinessRulesPage } from '../pages/AutomateBusinessRulesPage';
import { GdbnFiltersPage } from '../pages/GdbnFiltersPage';
import { GdbnPoliciesPage } from '../pages/GdbnPoliciesPage';
import { GdbnRulesPage } from '../pages/GdbnRulesPage';
import { LoginPage } from '../pages/LoginPage';
import { credentialsFor, loadConfig } from './config';
import { query } from './db';
import { SUITE_PREFIX } from './gdbnFixtures';
import { createLogger } from './logger';
import { AUTH_DIR, PROJECT_ROOT, authStatePath } from './paths';
import { clearWebWafers } from './safety';

const log = createLogger('GlobalReset');

const like = `'${SUITE_PREFIX}%'`;

const activeNames = (sql: string): string[] => query(sql).map((r) => String(Object.values(r)[0]));

async function attempt(label: string, what: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    log.info(`[${label}] could not ${what} (${error instanceof Error ? error.message.split('\n')[0] : String(error)})`);
  }
}

export async function resetGdbnFixtures(label: 'setup' | 'teardown', page?: Page): Promise<void> {
  selectors.setTestIdAttribute('id');
  const config = loadConfig();
  const onUnhandled = (e: unknown): void => log.info(`[${label}] swallowed unhandled rejection (${e instanceof Error ? e.message : String(e)})`);
  process.on('unhandledRejection', onUnhandled);
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    let p = page;
    if (!p) {
      browser = await chromium.launch({ headless: false, args: ['--start-maximized'] });
      const context = await browser.newContext({ viewport: null, baseURL: config.baseUrl });
      p = await context.newPage();
      p.on('dialog', (d) => void d.accept().catch(() => undefined));
      await new LoginPage(p).signIn(credentialsFor(config, 'qa'));
      if (label === 'setup') {
        fs.mkdirSync(AUTH_DIR, { recursive: true });
        await context.storageState({ path: authStatePath('qa') });
      }
      // Record the build label the run is executed against (footer "Version x.y.z"), read live.
      const version = ((await p.getByText(/^\s*Version \d+\.\d+/).first().textContent().catch(() => '')) ?? '').trim();
      log.info(`[${label}] application build: ${version || 'not found'}`);
      if (label === 'setup' && version) {
        fs.mkdirSync(path.join(PROJECT_ROOT, 'reports'), { recursive: true });
        fs.writeFileSync(path.join(PROJECT_ROOT, 'reports', 'build.txt'), `${version}\n`);
      }
    }

    // GDBN_KEEP_FIXTURES=1: a follow-up run (TC-GDBN-REG-065, TC-PAT-REG-047) needs the GDBN-REG automation built
    // earlier, so the setup only logs in (session saved above) and deletes nothing.
    if (process.env.GDBN_KEEP_FIXTURES === '1') {
      log.info(`[${label}] reset skipped (GDBN_KEEP_FIXTURES=1)`);
      return;
    }

    // 1. automations
    const automations = activeNames(
      `select distinct p.PolicyName n from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where a.IsActive = 1 and p.PolicyName like ${like}`,
    );
    const ab = new AutomateBusinessRulesPage(p);
    const popup = new ConfirmationPopup(p);
    for (const name of automations) {
      await attempt(label, `remove automation for "${name}"`, async () => {
        await ab.reload();
        if (!(await ab.row(name).count())) return;
        if (await ab.isTicked(name)) {
          await ab.toggle(name);
          await popup.choose('Yes', false);
          await ab.reload();
        }
        await ab.clickDelete(name);
        await popup.choose('Yes', false);
      });
    }

    // 2. policies
    const policies = activeNames(`select distinct PolicyName n from GDBN_Policies where IsActive = 1 and PolicyName like ${like}`);
    const pp = new GdbnPoliciesPage(p);
    for (const name of policies) {
      await attempt(label, `delete policy "${name}"`, async () => {
        await pp.goto();
        if (!(await pp.names()).includes(name)) return;
        await pp.clickDelete(name);
        await pp.confirmIfAsked();
      });
    }

    // 3. rules
    const rules = activeNames(`select distinct Rule_Name n from GDBN_Rules where IsActive = 1 and Rule_Name like ${like}`);
    const rp = new GdbnRulesPage(p);
    for (const name of rules) {
      await attempt(label, `delete rule "${name}"`, async () => {
        await rp.goto();
        if (!(await rp.names()).includes(name)) return;
        await rp.clickDelete(name);
        await rp.confirmIfAsked();
      });
    }

    // 4. filters
    const filters = activeNames(`select distinct Name n from GDBN_Filters where IsActive = 1 and Name like ${like}`);
    const fp = new GdbnFiltersPage(p);
    for (const name of filters) {
      await attempt(label, `delete filter "${name}"`, async () => {
        await fp.goto();
        if (!(await fp.names()).includes(name)) return;
        await fp.clickDelete(name);
        await fp.confirmIfAsked();
      });
    }

    const left = activeNames(
      `select Rule_Name n from GDBN_Rules where IsActive = 1 and Rule_Name like ${like} union all select PolicyName from GDBN_Policies where IsActive = 1 and PolicyName like ${like} union all select Name from GDBN_Filters where IsActive = 1 and Name like ${like}`,
    );
    log.info(
      `[${label}] removed: ${automations.length} automation(s), ${policies.length} polic(ies), ${rules.length} rule(s), ${filters.length} filter(s) requested; still active: ${left.length ? left.join(', ') : 'none'}`,
    );
  } catch (error) {
    log.info(`[${label}] reset skipped (${error instanceof Error ? error.message.split('\n')[0] : String(error)})`);
  } finally {
    await browser?.close();
    process.off('unhandledRejection', onUnhandled);
  }

  // Wafers last: nothing is automated any more, so nothing can recreate them.
  // Standing rule (QA owner, 2026-11-17): generated wafers (G, Z, MG, MZ, P, ...) are never deleted until every
  // test case that depends on them has run. Setup therefore does NOT clear by default (it would delete the PAT
  // suite's P wafers that TC-GDBN-REG-038 consumes); the clear runs last, in teardown. GDBN_CLEAR_AT_SETUP=1 opts in.
  // GDBN_KEEP_WAFERS=1 (combined PAT + GDBN regression): keep every generated wafer through teardown too, so the
  // combined database and desktop verification can run over both modules' wafers before the single final deletion.
  const preserve = (label === 'setup' && process.env.GDBN_CLEAR_AT_SETUP !== '1') || process.env.GDBN_KEEP_WAFERS === '1';
  if (preserve) log.info(`[${label}] wafer clear skipped (GDBN_CLEAR_AT_SETUP / GDBN_KEEP_WAFERS)`);
  else
    try {
      clearWebWafers(`${label} of the GDBN regression`);
    } catch (error) {
      log.info(`[${label}] wafer clear failed (${error instanceof Error ? error.message.split('\n')[0] : String(error)})`);
    }
}
