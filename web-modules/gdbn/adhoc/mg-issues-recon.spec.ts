/**
 * Manual GDBN issues raised in the YWPD-36829 review (2026-12-10, build 4.2.27.22024).
 *  setup : QA-owned rule QA-MG-Repro-Rule + policy QA-MG-Repro-Policy (CUSTOMER X / 4670 / PREBAKE, Gross 3x3, 0.3,
 *          HB 111 / SB 112), so every MG wafer the repro saves carries a policy name nobody else uses. Created once.
 *  recon : read-only walk of the result page (how the shown wafer is switched, which requests each action sends). Run
 *          the recon with GDBN_NO_WAFER_WRITES=1.
 */
import fs from 'node:fs';
import { test } from '@playwright/test';
import { query } from '@core/db';
import { TP_RULE_DEFAULTS } from '@core/gdbnFixtures';
import { originalWafers } from '@core/oracle';
import { RuleDialog, PolicyDialog } from '@components/index';
import { GdbnRulesPage, GdbnPoliciesPage, ManualGdbnPage } from '@pages/index';

export const RULE = 'QA-MG-Repro-Rule';
export const POLICY = 'QA-MG-Repro-Policy';
const OUT = 'reports/adhoc-output';

test('setup rule + policy', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  if (!query(`select ID from GDBN_Rules where Rule_Name = '${RULE}' and IsActive = 1`).length) {
    const rules = new GdbnRulesPage(page);
    const rd = new RuleDialog(page);
    await rules.goto();
    await rules.newRuleButton.click();
    await rd.waitOpen();
    await rd.fill({ ...TP_RULE_DEFAULTS, name: RULE, enableGdbnz: false });
    await rd.waitForBinLookups();
    await rd.save();
    await page.waitForTimeout(5000);
  }
  console.log(`rule rows: ${JSON.stringify(query(`select ID, cast(IsActive as int) a from GDBN_Rules where Rule_Name = '${RULE}'`))}`);
  if (!query(`select ID from GDBN_Policies where PolicyName = '${POLICY}' and IsActive = 1`).length) {
    const pol = new GdbnPoliciesPage(page);
    const pd = new PolicyDialog(page);
    await pol.goto();
    await page.getByText('New Policy', { exact: true }).click();
    await pd.waitOpen();
    await pd.setName(POLICY);
    await pd.setType('Test Program');
    await pd.setDevice('4670');
    await pd.setTestProgram('PREBAKE');
    await pd.setBinType('Hard Bin');
    await pd.selectRule(RULE);
    await pd.save();
    await page.waitForTimeout(5000);
    console.log(`policy error: ${await pd.errorText()}`);
  }
  console.log(`policy rows: ${JSON.stringify(query(`select ID, cast(IsActive as int) a from GDBN_Policies where PolicyName = '${POLICY}'`))}`);
});

test('recon', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const reqs: string[] = [];
  page.on('request', (r) => { if (!/\.(js|css|png|gif|woff2?|svg)(\?|$)|signalr|GetMyProfile/.test(r.url())) reqs.push(`${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${(r.postData() ?? '').slice(0, 300)}`); });
  const mg = new ManualGdbnPage(page);
  const src = originalWafers('73631').slice(0, 3);
  await mg.goto();
  await mg.selectHeader('CUSTOMER X', 'WAFER SORT', '4670', 'PREBAKE');
  await mg.selectLots(['73631']);
  await mg.selectWaferSequences(src.map((s) => s.seq));
  await mg.selectPolicy(POLICY);
  reqs.push('--- calculate');
  await mg.calculate();
  await mg.waitForResult();
  await page.screenshot({ path: `${OUT}/mg-recon-result.png`, fullPage: true });
  const switchers = await page.evaluate(() => {
    const out: { tag: string; id: string; cls: string; text: string; onclick: string; href: string }[] = [];
    document.querySelectorAll('a, li, button, option, td, span, select, input').forEach((e) => {
      const t = (e.textContent ?? '').trim();
      if (e.children.length > 3) return;
      if (/^\d+\s*~\s*\d+/.test(t) || e.tagName === 'SELECT' || /wafer|lot/i.test(e.id) || /wafer/i.test(e.getAttribute('onclick') ?? '')) out.push({ tag: e.tagName, id: e.id, cls: String((e as HTMLElement).className).slice(0, 60), text: t.slice(0, 60), onclick: (e.getAttribute('onclick') ?? '').slice(0, 160), href: (e.getAttribute('href') ?? '').slice(0, 120) });
    });
    return out.slice(0, 120);
  });
  const buttons = await page.evaluate(() => [...document.querySelectorAll('button, input[type=button], a.btn')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => ({ id: e.id, text: ((e as HTMLInputElement).value || e.textContent || '').trim().slice(0, 40), onclick: (e.getAttribute('onclick') ?? '').slice(0, 100) })));
  const header = await mg.header();
  fs.writeFileSync(`${OUT}/mg-recon.json`, JSON.stringify({ src, header, switchers, buttons, reqs }, null, 1));
  console.log(JSON.stringify({ header, switchers, buttons }, null, 1).slice(0, 8000));
});
