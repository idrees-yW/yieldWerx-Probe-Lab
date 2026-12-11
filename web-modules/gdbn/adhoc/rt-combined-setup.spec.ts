/**
 * One-off (QA owner, 2026-11-26): combined real-time PAT + GDBN set-up, GDBN side.
 * Creates GDBN-REG-RT-Rule (Gross, filter "Gross(3x3)", TP_RULE_DEFAULTS: bins 111/112, GDBN-Z 113/114, GDBN-Z min 10)
 * and the Test Program policy GDBN-REG-RT-Policy (4670 / PREBAKE), creates its Automate Business Policy Rule and
 * automates it with "No" (historical wafers are skipped; only newly uploaded wafers are processed).
 * GDBN-REG-* prefix: the suite reset deletes these items. PAT stays automated separately.
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/rt-combined-setup.spec.ts
 */
import { expect, test } from '@playwright/test';
import { query, lit } from '@core/db';
import { DATA, TP_RULE_DEFAULTS } from '@core/gdbnFixtures';
import { AutomateBusinessRulesPage, GdbnPoliciesPage, GdbnRulesPage } from '@pages/index';
import { AutomatePolicyDialog, ConfirmationPopup, PolicyDialog, RuleDialog } from '@components/index';

const RULE = 'GDBN-REG-RT-Rule';
const POLICY = 'GDBN-REG-RT-Policy';

test('GDBN real-time set-up: rule, policy, automation with No', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const activeRule = (): number => query(`select ID from GDBN_Rules where Rule_Name = ${lit(RULE)} and IsActive = 1`).length;
  const policyId = (): number => Number(query(`select ID from GDBN_Policies where PolicyName = ${lit(POLICY)} and IsActive = 1`)[0]?.ID ?? 0);
  const automations = (): { ID: number; Status: string }[] =>
    query(`select a.ID, a.Status from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = ${lit(POLICY)} and a.IsActive = 1`) as unknown as { ID: number; Status: string }[];

  if (!activeRule()) {
    const rules = new GdbnRulesPage(page);
    const dialog = new RuleDialog(page);
    await rules.goto();
    await rules.newRuleButton.click();
    await dialog.waitOpen();
    await dialog.fill({ ...TP_RULE_DEFAULTS, name: RULE, description: 'Combined real-time PAT + GDBN check (2026-11-26)' });
    await dialog.waitForBinLookups();
    await dialog.save();
    await expect.poll(activeRule, { timeout: 60_000, message: `${RULE} saved` }).toBe(1);
  }
  if (!policyId()) {
    const policies = new GdbnPoliciesPage(page);
    const dialog = new PolicyDialog(page);
    await policies.goto();
    await policies.newPolicyButton.click();
    await dialog.waitOpen();
    await dialog.setName(POLICY);
    await dialog.setType('Test Program');
    await dialog.setDevice(TP_RULE_DEFAULTS.device);
    await dialog.setTestProgram(TP_RULE_DEFAULTS.testProgram);
    await dialog.setBinType(TP_RULE_DEFAULTS.binType);
    await dialog.waitForRule(RULE);
    await dialog.selectRule(RULE);
    await dialog.save();
    await expect.poll(policyId, { timeout: 60_000, message: `${POLICY} saved` }).toBeGreaterThan(0);
  }
  console.log(`rule: ${JSON.stringify(query(`select ID, Gross_Filter_ID, Gross_Threshold, GDBNZ_Threshold, IsEnabledGDBNZ, GDBNZAfterNoofWafers, IsGDBNZAfterLotComplete, GdbnFailedBinNumber, GdbnzFailedBinNumber from GDBN_Rules where Rule_Name = ${lit(RULE)} and IsActive = 1`)[0])}`);

  const automate = new AutomateBusinessRulesPage(page);
  const automateDialog = new AutomatePolicyDialog(page);
  const confirm = new ConfirmationPopup(page);
  await automate.goto();
  // QA owner (2026-11-26): delete the inactive automation of YWPD-36811-Repro-GR-MRT-Policy that holds the one
  // CUSTOMER X / 4670 / PREBAKE automation slot. The repro rule and policy stay.
  const BLOCKER = 'YWPD-36811-Repro-GR-MRT-Policy';
  const blockerActive = (): number =>
    query(`select a.ID from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = ${lit(BLOCKER)} and a.IsActive = 1`).length;
  if (blockerActive()) {
    await automate.reload();
    if (await automate.isTicked(BLOCKER)) {
      await automate.toggle(BLOCKER);
      await confirm.choose('Yes', false);
      await automate.reload();
    }
    await automate.clickDelete(BLOCKER);
    await confirm.choose('Yes', false);
    await expect.poll(blockerActive, { timeout: 60_000, message: `${BLOCKER} automation deleted` }).toBe(0);
    await automate.reload();
  }
  if (!automations().length) {
    await automate.createButton.click();
    await automateDialog.waitOpen();
    await automateDialog.select(DATA.facility, DATA.workCenter, DATA.device, DATA.prebake);
    await automateDialog.selectPolicy(POLICY);
    await automateDialog.save();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'reports/adhoc-output/rt-combined-after-save.png' });
    console.log('after save: ' + (await page.locator('.toast, .alert, .modal-body, .bootbox-body').filter({ visible: true }).allInnerTexts()).join(' | ').slice(0, 400));
    await expect(automateDialog.saveButton).toBeHidden({ timeout: 60_000 });
    await automate.reload();
  }
  if (!(await automate.isTicked(POLICY))) {
    await automate.toggle(POLICY);
    await expect(confirm.root).toBeVisible({ timeout: 30_000 });
    await confirm.choose('No', true);
  }
  await automate.reload();
  expect(await automate.isTicked(POLICY)).toBe(true);
  await page.screenshot({ path: 'reports/adhoc-output/rt-combined-gdbn-automated.png', fullPage: true });
  console.log(`automation: ${JSON.stringify(automations())}`);
});
