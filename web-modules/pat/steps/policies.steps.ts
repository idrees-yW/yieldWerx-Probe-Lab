/**
 * PAT Policies — 05-pat-policy-creation and the policy parts of 09.
 * DB truth: PAT_Policies (Type 'T.P' / 'D', IsMultiSiteLimitCalculation,
 * PolicyParameterType) and PAT_PolicyWithRules (the linked rule ids).
 */

import { ON_POLICY_EXECUTION, type OnPolicyExecution } from '@components/PolicyDialog';
import { q, query, type Row } from '@core/db';
import { assertSuiteName, DATA, SUITE_PREFIX } from '@core/suite';
import { expect, Given, Then, When } from './fixtures';
import { need, note, splitDeletedInfo } from './support';

function activePolicies(name: string): Row[] {
  return query(`select * from PAT_Policies where PolicyName=${q(name)} and IsActive=1`);
}

/** Rule names linked to the active policy (active link rows). */
function policyRuleNames(name: string): string[] {
  return query<{ Rule_Name: string }>(
    `select r.Rule_Name from PAT_PolicyWithRules pr join PAT_Policies p on p.ID=pr.PolicyID join PAT_RulesDetails r on r.ID=pr.RuleID
      where p.PolicyName=${q(name)} and p.IsActive=1 and isnull(pr.IsActive,1)=1 order by r.Rule_Name`,
  ).map((r) => r.Rule_Name);
}

When('the user enters Policy Name {string}', async ({ policiesPage }, name: string) => {
  assertSuiteName(name, 'PAT policy');
  await policiesPage.dialog.name.fill(name);
});

When(
  /^the user selects type "(Test Program|Device)", Facility "([^"]+)", Work Center "([^"]+)"(?:,| and) Device "([^"]+)"(?: and Test Program "([^"]+)")?$/,
  async ({ policiesPage, scenarioState }, level: 'Test Program' | 'Device', facility: string, wc: string, device: string, tp: string | undefined) => {
    await policiesPage.dialog.selectScope(level, facility, wc, device, tp);
    scenarioState.set('policyScope', { level, facility, tp });
  },
);

When(/^the user selects Bin Type "([^"]+)" and Rule Type "(Static|Dynamic)"$/, async ({ policiesPage, scenarioState }, binType: string, ruleType: 'Static' | 'Dynamic') => {
  await policiesPage.dialog.selectBinAndRuleType(binType, ruleType);
  scenarioState.set('ruleType', ruleType);
});

When('the user leaves "On Policy Execution" at its default option', async ({ policiesPage, scenarioState }) => {
  const checked = await policiesPage.dialog.checkedOnExecution();
  expect(checked, 'an On Policy Execution option is selected by default').toBeDefined();
  scenarioState.set('onExecution', checked);
});

Then('the "PAT Rules" table lists {string} and lists no rule of another facility or rule type', async ({ policiesPage, scenarioState }, rule: string) => {
  const listed = await policiesPage.dialog.listedRules();
  expect(listed, 'rules offered').toContain(rule);
  const scope = need<{ level: string; facility: string }>(scenarioState, 'policyScope');
  const ruleType = need<'Static' | 'Dynamic'>(scenarioState, 'ruleType');
  if (!listed.length) return;
  const rows = query<{ Rule_Name: string; Facility: string; Is_Dynamic_Pat_Limit_Applied: boolean }>(
    `select Rule_Name, Facility, Is_Dynamic_Pat_Limit_Applied from PAT_RulesDetails where IsActive=1 and Rule_Name in (${listed.map(q).join(',')})`,
  );
  for (const r of rows) {
    expect.soft(r.Facility, `facility of offered rule ${r.Rule_Name}`).toBe(scope.facility);
    expect.soft(r.Is_Dynamic_Pat_Limit_Applied, `rule type of offered rule ${r.Rule_Name}`).toBe(ruleType === 'Dynamic');
  }
});

Then('the "PAT Rules" table lists {string}', async ({ policiesPage }, rule: string) => {
  expect(await policiesPage.dialog.listedRules(), 'rules offered').toContain(rule);
});

When(/^the user enables the rule "([^"]+)"(?: in addition)?$/, async ({ policiesPage }, rule: string) => {
  await policiesPage.dialog.setRuleEnabled(rule, true);
});

When('the user disables the rule {string}', async ({ policiesPage }, rule: string) => {
  await policiesPage.dialog.setRuleEnabled(rule, false);
});

When('the user leaves "Enable Multi Site DPAT Functionality" unchecked', async ({ policiesPage }) => {
  await expect(policiesPage.dialog.multiSite).not.toBeChecked();
});

Then(/^the policy "([^"]+)" appears (once )?in the Policies grid$/, async ({ policiesPage }, name: string, once: string | undefined) => {
  await policiesPage.goto();
  expect(await policiesPage.exists(name, 15_000), `${name} in the Policies grid`).toBe(true);
  if (once) expect(await policiesPage.countRows(name)).toBe(1);
});

Then(
  /^PAT_Policies holds one active row for "([^"]+)" with Facility "([^"]+)", Test Program "([^"]+)", Multi Site off and exactly the rule "([^"]+)"$/,
  async ({}, name: string, facility: string, tp: string, rule: string) => {
    const rows = activePolicies(name);
    expect(rows.length, `active PAT_Policies rows for ${name}`).toBe(1);
    const p = rows[0] as Row;
    expect(p.Type).toBe('T.P');
    expect(p.Facility).toBe(facility);
    expect(p.Work_Center).toBe(DATA.workCenter);
    expect(p.Device).toBe(DATA.device);
    expect(p.Test_Program).toBe(tp);
    expect(p.IsMultiSiteLimitCalculation, 'Multi Site').toBe(false);
    expect(policyRuleNames(name)).toEqual([rule]);
  },
);

Then(/^PAT_Policies holds one active row for "([^"]+)" at Device level for Device "([^"]+)" with exactly the rule "([^"]+)"$/, async ({}, name: string, device: string, rule: string) => {
  const rows = activePolicies(name);
  expect(rows.length, `active PAT_Policies rows for ${name}`).toBe(1);
  const p = rows[0] as Row;
  expect(p.Type).toBe('D');
  expect(p.Device).toBe(device);
  expect(p.IsMultiSiteLimitCalculation, 'Multi Site').toBe(false);
  expect(policyRuleNames(name)).toEqual([rule]);
});

// ---- 020 blank name
When('the user clicks "New Policy", leaves Policy Name blank and clicks "Save"', async ({ policiesPage }) => {
  await policiesPage.openNew();
  await expect(policiesPage.dialog.name).toHaveValue('');
  await policiesPage.dialog.saveButton.click();
});

Then('the Policy Name field is highlighted with a red border', async ({ policiesPage }) => {
  // the border fades to red (CSS transition): read it until it settles instead of once (a mid-fade read of
  // rgb(222, 146, 144) failed the 2026-12-04 run)
  let color = '';
  const redDominant = async (): Promise<boolean> => {
    color = await policiesPage.dialog.name.evaluate((e) => getComputedStyle(e).borderTopColor);
    const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return false;
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return r >= 180 && r - Math.max(g, b) >= 80;
  };
  await expect.poll(redDominant, { message: `border colour ${color} is red-dominant`, timeout: 3000, intervals: [100] }).toBe(true);
  await expect(policiesPage.dialog.container).toBeVisible();
});

// ---- 021 copy / 022 edit
Given('the PAT_Policies row for {string} is recorded', async ({ scenarioState }, name: string) => {
  const rows = activePolicies(name);
  expect(rows.length).toBe(1);
  scenarioState.set(`policyRow:${name}`, { row: rows[0], rules: policyRuleNames(name) });
});

Then('the PAT_Policies row for {string} equals the recorded row', async ({ scenarioState }, name: string) => {
  const before = need<{ row: Row; rules: string[] }>(scenarioState, `policyRow:${name}`);
  const rows = activePolicies(name);
  expect(rows.length).toBe(1);
  expect(rows[0]).toEqual(before.row);
  expect(policyRuleNames(name)).toEqual(before.rules);
});

When(/^the user clicks "(Copy|Edit)" on the policy "([^"]+)"$/, async ({ policiesPage }, action: string, name: string) => {
  await policiesPage.goto();
  if (action === 'Copy') await policiesPage.openCopy(name);
  else await policiesPage.openEdit(name);
  // QA owner 2026-12-04 (YWPD-38525 rejected): Copy / Edit do not pre-select the policy's selection criteria - the
  // user selects them (Type, Facility, Work Center, Device, Test Program, and the Rule Type of the policy's rules),
  // as stored for the policy, before the rules are listed
  const [p] = activePolicies(name);
  if (!p) throw new Error(`no active PAT_Policies row for ${name}`);
  const level = String(p.Type) === 'T.P' ? 'Test Program' : 'Device';
  const d = policiesPage.dialog;
  await d.selectScope(level, String(p.Facility), String(p.Work_Center), String(p.Device), level === 'Test Program' ? String(p.Test_Program) : undefined);
  const dynamic = query<{ d: number }>(
    `select count(*) d from PAT_PolicyWithRules pr join PAT_RulesDetails r on r.ID=pr.RuleID where pr.PolicyID=${Number(p.ID)} and isnull(pr.IsActive,1)=1 and r.Is_Dynamic_Pat_Limit_Applied=1`,
  )[0]?.d;
  if (Number(dynamic) > 0) await d.selectBinAndRuleType('Hard Bin', 'Dynamic');
});

Then('the Create Policy window opens with Facility {string}, Test Program {string} and rule {string} enabled', async ({ policiesPage }, facility: string, tp: string, rule: string) => {
  const d = policiesPage.dialog;
  await expect(d.container).toBeVisible();
  expect(await d.selectedText(d.facility)).toBe(facility);
  expect(await d.selectedText(d.testProgram)).toBe(tp);
  await expect(d.ruleRow(rule)).toBeVisible();
  expect(await d.isRuleEnabled(rule), `${rule} enabled`).toBe(true);
});

When('the user changes Policy Name to {string}', async ({ policiesPage }, name: string) => {
  assertSuiteName(name, 'PAT policy');
  await policiesPage.dialog.name.fill(name);
});

When('the user selects a different "On Policy Execution" option', async ({ policiesPage, scenarioState }) => {
  const d = policiesPage.dialog;
  const current = await d.checkedOnExecution();
  const other = (Object.keys(ON_POLICY_EXECUTION) as OnPolicyExecution[]).find((o) => o !== current) as OnPolicyExecution;
  await d.onExecution(other).check();
  scenarioState.set('onExecution', other);
});

Then(
  /^PAT_Policies holds an active row for "([^"]+)" with Multi Site on and exactly the rules "([^"]+)" and "([^"]+)"$/,
  async ({ scenarioState }, name: string, a: string, b: string) => {
    const rows = activePolicies(name);
    expect(rows.length).toBe(1);
    expect(rows[0]?.IsMultiSiteLimitCalculation, 'Multi Site').toBe(true);
    expect(policyRuleNames(name)).toEqual([a, b].sort());
    const chosen = scenarioState.get('onExecution') as OnPolicyExecution | undefined;
    if (chosen) {
      const stored = String(rows[0]?.PolicyParameterType);
      const expected = { 'Match Test Name & Test Number': 'Both', 'Match Test Name Only': 'Name', 'Match Test Number Only': 'Number' }[chosen];
      expect.soft(stored, `PolicyParameterType for "${chosen}"`).toBe(expected);
    }
  },
);

Then(/^PAT_Policies for "([^"]+)" holds Multi Site off and exactly the rule "([^"]+)"$/, async ({}, name: string, rule: string) => {
  const rows = activePolicies(name);
  expect(rows.length).toBe(1);
  expect(rows[0]?.IsMultiSiteLimitCalculation, 'Multi Site').toBe(false);
  expect(policyRuleNames(name)).toEqual([rule]);
});

// ---- 021/022 redesign (QA owner 2026-11-18): One-Time DPAT and Multi Site exist only for a Dynamic Rule policy
When(
  'the user checks "Enable One-Time DPAT Limit Calculation" and "Enable Multi Site DPAT Functionality" and enters "Number of Dies to Recalculate Limits" {string}',
  async ({ policiesPage }, dies: string) => {
    const d = policiesPage.dialog;
    for (const cb of [d.oneTimeDpat, d.multiSite]) {
      await expect(cb, 'checkbox shown for a Dynamic Rule policy').toBeVisible();
      if (!(await cb.isChecked())) await cb.click();
      await expect(cb).toBeChecked();
    }
    await expect(d.numberOfDies).toBeVisible();
    await d.numberOfDies.fill(dies);
    await expect(d.numberOfDies).toHaveValue(dies);
  },
);

Then(
  /^PAT_Policies holds an active row for "([^"]+)" with One-Time DPAT on, (\d+) dies, Multi Site on and exactly the rule "([^"]+)"$/,
  async ({ scenarioState }, name: string, dies: number, rule: string) => {
    const rows = activePolicies(name);
    expect(rows.length, `active PAT_Policies rows for ${name}`).toBe(1);
    const p = rows[0] as Row;
    expect(p.SingleCalculation, 'One-Time DPAT').toBe(true);
    expect(Number(p.NumberOfDies), 'Number of Dies to Recalculate Limits').toBe(Number(dies));
    expect(p.IsMultiSiteLimitCalculation, 'Multi Site').toBe(true);
    expect(policyRuleNames(name)).toEqual([rule]);
    const chosen = scenarioState.get('onExecution') as OnPolicyExecution | undefined;
    if (chosen) {
      const expected = { 'Match Test Name & Test Number': 'Both', 'Match Test Name Only': 'Name', 'Match Test Number Only': 'Number' }[chosen];
      expect(String(p.PolicyParameterType), `PolicyParameterType for "${chosen}"`).toBe(expected);
    }
  },
);

Then(/^PAT_Policies for "([^"]+)" holds Multi Site off, One-Time DPAT on and exactly the rule "([^"]+)"$/, async ({}, name: string, rule: string) => {
  const rows = activePolicies(name);
  expect(rows.length).toBe(1);
  expect(rows[0]?.IsMultiSiteLimitCalculation, 'Multi Site').toBe(false);
  expect(rows[0]?.SingleCalculation, 'One-Time DPAT').toBe(true);
  expect(policyRuleNames(name)).toEqual([rule]);
});

// ---- 09 teardown: 049, 051
Then(
  /^the information pop-up lists "([^"]+)" as deleted and "([^"]+)" as not deleted because it is attached to an automated policy$/,
  async ({ scenarioState, appDialogs, policiesPage }, deleted: string, kept: string) => {
    const info = need<string>(scenarioState, 'deleteInfo');
    note('information pop-up', info);
    const [deletedPart, notDeletedPart] = splitDeletedInfo(info);
    expect(deletedPart, `deleted list in "${info}"`).toContain(deleted);
    expect(deletedPart).not.toContain(kept);
    expect(notDeletedPart, `not-deleted list in "${info}"`).toContain(kept);
    expect(notDeletedPart.toLowerCase()).toMatch(/automat/);
    await appDialogs.button('Ok').or(appDialogs.button('OK')).first().click().catch(() => undefined);
    await policiesPage.goto();
  },
);

Then(/^PAT_Policies stores IsActive = 0 for "([^"]+)" and IsActive = 1 for "([^"]+)"$/, async ({}, gone: string, kept: string) => {
  expect(activePolicies(gone).length, `${gone} inactive`).toBe(0);
  expect(query(`select ID from PAT_Policies where PolicyName=${q(gone)}`).length, `${gone} kept as a soft-deleted row`).toBeGreaterThan(0);
  expect(activePolicies(kept).length, `${kept} active`).toBe(1);
});

When('for each remaining PAT-REG-* policy the user clicks "Delete" at the end of its row and confirms', async ({ policiesPage, scenarioState }) => {
  const names = query<{ PolicyName: string }>(`select distinct PolicyName from PAT_Policies where IsActive=1 and PolicyName like '${SUITE_PREFIX}%'`).map((r) => r.PolicyName);
  expect(names.length, 'remaining PAT-REG-* policies to delete (none means the delete path was not exercised)').toBeGreaterThan(0);
  scenarioState.set('deletedPolicies', names);
  await policiesPage.goto();
  for (const n of names) if (await policiesPage.exists(n)) await policiesPage.deleteRow(n);
});

Then('the Policies grid refreshes without that policy', async ({ policiesPage, scenarioState }) => {
  await policiesPage.goto();
  for (const n of need<string[]>(scenarioState, 'deletedPolicies')) expect(await policiesPage.exists(n, 2_000), `${n} gone`).toBe(false);
});

Then('PAT_Policies stores IsActive = 0 for every PAT-REG-* policy', async () => {
  const left = query(`select PolicyName from PAT_Policies where IsActive=1 and PolicyName like '${SUITE_PREFIX}%'`);
  expect(left.map((r) => r.PolicyName)).toEqual([]);
});
