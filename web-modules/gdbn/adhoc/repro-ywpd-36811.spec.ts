/**
 * One-off (QA owner request, 2026-11-25): create a GDBN rule + Test Program policy with which YWPD-36811 can be
 * reproduced by hand in Manual GDBN / GDBN-Z (lot 73631 wafer 2, PREBAKE). Same values as GDBN-REG-Rule-TP in the
 * bug report. Names are outside the suite's GDBN-REG-* namespace on purpose, so no suite reset/teardown deletes them.
 * Run: npx playwright test --config playwright.adhoc.config.ts   (no global setup/teardown; nothing else is touched)
 */
import { expect, test } from '@playwright/test';
import { query, lit } from '@core/db';
import { TP_RULE_DEFAULTS } from '@core/gdbnFixtures';
import { GdbnRulesPage, GdbnPoliciesPage } from '@pages/index';
import { RuleDialog, PolicyDialog } from '@components/index';

const RULE = 'YWPD-36811-Repro-Rule';
const POLICY = 'YWPD-36811-Repro-Policy';

test('create the YWPD-36811 reproduction rule and policy', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const activeRule = (): number => query(`select ID from GDBN_Rules where Rule_Name = ${lit(RULE)} and IsActive = 1`).length;
  const activePolicy = (): number => query(`select ID from GDBN_Policies where PolicyName = ${lit(POLICY)} and IsActive = 1`).length;

  if (!activeRule()) {
    const rulesPage = new GdbnRulesPage(page);
    const dialog = new RuleDialog(page);
    await rulesPage.goto();
    await rulesPage.newRuleButton.click();
    await dialog.waitOpen();
    await dialog.fill({ ...TP_RULE_DEFAULTS, name: RULE, description: 'Reproduces YWPD-36811 (threshold search not run)' });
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

  const r = query(
    `select Rule_Name, Facility, Device, Test_Program, Gross_Filter_ID, Gross_Threshold, Repeat_Threshold, MatchRatio_OptimizationSection, GdbnFailedBinNumber, GdbnSoftFailedBinNumber, GdbnzFailedBinNumber, GdbnzSoftFailedBinNumber, GDBNZ_Threshold, GDBNZAfterNoofWafers from GDBN_Rules where Rule_Name = ${lit(RULE)} and IsActive = 1`,
  )[0];
  console.log(`rule: ${JSON.stringify(r)}`);
  console.log(`policy ${POLICY} active: ${activePolicy()}`);
});
