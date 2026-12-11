/**
 * One-off (QA owner, 2026-11-25): does YWPD-36811 (threshold search not run) also hit a Repeater rule?
 * Creates YWPD-36811-Repro-Repeater-Rule (Repeater only, filter ID 2 "Repeater(3 * 3)", initial repeater threshold
 * 0.3, field size 2 x 2, Max Matching Ratio, GDBN-Z off) + a Test Program policy, then Manual GDBN on every wafer of
 * lot 73631 (PREBAKE) and SAVE ALL TO YIELDWERX. Prints the saved MG wafer per source wafer; the oracle compares.
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/repro-ywpd-36811-repeater.spec.ts
 */
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { query, lit } from '@core/db';
import { TP_RULE_DEFAULTS } from '@core/gdbnFixtures';
import { GdbnRulesPage, GdbnPoliciesPage, ManualGdbnPage } from '@pages/index';
import { RuleDialog, PolicyDialog } from '@components/index';

const RULE = process.env.REPRO_RULE ?? 'YWPD-36811-Repro-Repeater-Rule';
const POLICY = process.env.REPRO_POLICY ?? 'YWPD-36811-Repro-Repeater-Policy';
// REPRO_MR_TARGET=<0..1> selects "User MR Target" (the second Match Ratio Optimization Selection option) with that target.
const MR_TARGET = process.env.REPRO_MR_TARGET;
const WAFERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

test('YWPD-36811 on a Repeater rule: create rule + policy, Manual GDBN Save All on lot 73631', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const activeRule = (): number => query(`select ID from GDBN_Rules where Rule_Name = ${lit(RULE)} and IsActive = 1`).length;
  const activePolicy = (): number => query(`select ID from GDBN_Policies where PolicyName = ${lit(POLICY)} and IsActive = 1`).length;

  if (!activeRule()) {
    const rulesPage = new GdbnRulesPage(page);
    const dialog = new RuleDialog(page);
    await rulesPage.goto();
    await rulesPage.newRuleButton.click();
    await dialog.waitOpen();
    await dialog.fill({
      ...TP_RULE_DEFAULTS,
      name: RULE,
      description: 'Reproduces YWPD-36811 on a Repeater rule',
      // REPRO_FILTER=Gross: Gross filter ID 1 with initial gross threshold 0.3 instead of the Repeater filter
      // REPRO_FILTER=Mix: Gross+Repeater with both filters, both initial thresholds 0.3
      ...(process.env.REPRO_FILTER === 'Gross'
        ? { filterOption: 'Gross', grossFilter: 'Gross(3x3)', repeaterFilter: '', grossThreshold: '0.3' }
        : process.env.REPRO_FILTER === 'Mix'
          ? { filterOption: 'Gross+Repeater', grossFilter: 'Gross(3x3)', repeaterFilter: 'Repeater(3x3)', grossThreshold: '0.3', repeaterThreshold: '0.3' }
          : { filterOption: 'Repeater', grossFilter: '', repeaterFilter: 'Repeater(3x3)', repeaterThreshold: '0.3' }),
      enableGdbnz: false,
    });
    // Repeater Field Size (n x n) rows / columns = 2 x 2 (as in GDBN_Explained.pdf)
    await dialog.openTab('GDBN');
    if (process.env.REPRO_FILTER !== 'Gross') {
      await dialog.type('RepeaterFieldSize_Rows', '2');
      await dialog.type('RepeaterFieldSize_Columns', '2');
    }
    if (MR_TARGET) {
      const select = dialog.field('MatchRatio_OptimizationSection');
      const second = await select.evaluate((el: HTMLSelectElement) => el.options[1]?.value ?? '');
      await select.selectOption(second);
      await dialog.type('MatchRatio_Target', MR_TARGET);
    }
    await dialog.waitForBinLookups();
    await dialog.save();
    await expect.poll(activeRule, { timeout: 60_000, message: `${RULE} saved` }).toBe(1);
  }
  if (!activePolicy()) {
    const policiesPage = new GdbnPoliciesPage(page);
    const dialog = new PolicyDialog(page);
    await policiesPage.goto();
    await policiesPage.newPolicyButton.click();
    await dialog.waitOpen();
    await dialog.setName(POLICY);
    await dialog.setType('Test Program');
    await dialog.setDevice(TP_RULE_DEFAULTS.device);
    await dialog.setTestProgram(TP_RULE_DEFAULTS.testProgram);
    await dialog.setBinType(TP_RULE_DEFAULTS.binType);
    await dialog.waitForRule(RULE);
    await dialog.selectRule(RULE);
    await dialog.save();
    await expect.poll(activePolicy, { timeout: 60_000, message: `${POLICY} saved` }).toBe(1);
  }
  const rule = query(`select ID, TypeID, Gross_Filter_ID, Gross_Threshold, Repeat_Filter_ID, Repeat_Threshold, RepeaterFieldSize_Rows, RepeaterFieldSize_Columns, MatchRatio_OptimizationSection, MatchRatio_Target from GDBN_Rules where Rule_Name = ${lit(RULE)} and IsActive = 1`)[0];
  console.log(`rule: ${JSON.stringify(rule)}`);

  const maxBefore = Number(query('select max(Wafer_Sequence) m from WAFER')[0]?.m ?? 0);
  const mg = new ManualGdbnPage(page);
  await mg.goto();
  await mg.selectHeader('CUSTOMER X', 'WAFER SORT', '4670', 'PREBAKE');
  await mg.selectLots(['73631']);
  const seqs = await mg.selectWafers(WAFERS);
  await mg.selectPolicy(POLICY);
  await mg.calculate();
  await mg.waitForResult();
  await page.screenshot({ path: 'reports/adhoc-output/ywpd-36811-repeater-result.png', fullPage: true });
  await mg.saveAllToYieldwerx();
  const saved = (): { seq: number; wid: string }[] =>
    query(
      `select w.Wafer_Sequence seq, w.Wafer_ID wid from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
        where l.Lot_ID = '73631' and l.Program_Name = 'PREBAKE' and l.Facility_ID = 'CUSTOMER X'
          and w.Probing_Sequence = -6 and w.Policy_Name = ${lit(POLICY)} and w.Wafer_Sequence > ${maxBefore}`,
    ).map((r) => ({ seq: Number(r.seq), wid: String(r.wid) }));
  await expect.poll(() => saved().length, { timeout: 300_000, intervals: [5_000], message: 'MG wafers saved' }).toBe(WAFERS.length);
  const pairs = WAFERS.map((w, i) => ({ waferId: w, source: seqs[i], mg: saved().find((s) => s.wid === w)?.seq }));
  fs.writeFileSync(`reports/adhoc-output/${POLICY}-pairs.json`, JSON.stringify({ rule, pairs }, null, 1));
  console.log(`pairs: ${JSON.stringify(pairs)}`);
});
