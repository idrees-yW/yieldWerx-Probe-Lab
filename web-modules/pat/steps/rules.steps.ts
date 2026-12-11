/**
 * PAT Rules — 01-pat-rule-creation, 03-pat-rule-copy-edit and the rule parts
 * of 09-pat-teardown. Expected seed limits come from the independent oracle
 * (src/core/oracle.ts); expected stored values come from the step text.
 */
import { type Dialog, type Locator } from '@playwright/test';
import { currentUser } from '@core/currentUser';

import { type PatRuleDialog } from '@components/PatRuleDialog';
import { num, one, q, query, type Row } from '@core/db';
import { activeRule, nearRel, recordSeedWatermark, requireActiveRule, seedOracle, type RobustLimits } from '@core/oracle';
import { assertSuiteName, DATA, LOOKUP, SUITE_PREFIX } from '@core/suite';
import { pollFor } from '@core/waits';
import { expect, Given, Then, When } from './fixtures';
import { checkedFlag, matchOption, need, note, quoted, splitDeletedInfo } from './support';

type TabName = 'General' | 'Parameter' | 'Static Limits' | 'Dynamic Limits' | 'Email Notification';

function parseParameter(label: string): { testNumber: number; testName: string } {
  const m = label.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  if (!m) throw new Error(`Parameter "${label}" is not "<test number> <test name>"`);
  return { testNumber: Number(m[1]), testName: (m[2] as string).trim() };
}

async function setChecked(cb: Locator, on: boolean): Promise<void> {
  if ((await cb.isChecked()) !== on) await cb.click();
  await expect(cb).toBeChecked({ checked: on });
}

async function selectByText(dialog: PatRuleDialog, select: Locator, wanted: string): Promise<void> {
  const label = matchOption(await dialog.optionTexts(select), wanted);
  await select.selectOption({ label });
}

/** Expected K for the rule kind open in the dialog. */
async function storedK(r: Row): Promise<number | null> {
  return r.Is_Dynamic_Pat_Limit_Applied === true ? num(r.Dynamic_val_K) : num(r.Static_Val_K);
}

function lookupName(id: unknown): string | undefined {
  if (id === null || id === undefined) return undefined;
  return one<{ Name: string }>(`select Name from Lookups where ID=${Number(id)}`)?.Name;
}

// ================================================================ General / Parameter

When('on the {string} tab the user enters Name {string} and Description {string}', async ({ rulesPage, scenarioState }, tab: string, name: string, description: string) => {
  assertSuiteName(name, 'PAT rule');
  await rulesPage.dialog.openTab(tab as TabName);
  await rulesPage.dialog.name.fill(name);
  await rulesPage.dialog.description.fill(description);
  scenarioState.set('rule', name);
});

When(
  'on the {string} tab the user selects Facility {string}, Work Center {string}, Device {string} and Test Program {string}',
  async ({ rulesPage, scenarioState }, tab: string, facility: string, wc: string, device: string, tp: string) => {
    const d = rulesPage.dialog;
    await d.openTab(tab as TabName);
    await d.selectFacility(facility);
    await d.selectCascade(d.workCenter, wc);
    await d.selectCascade(d.device, device);
    await d.selectTestProgram(tp);
    expect(await d.selectedText(d.workCenter), 'Work Center').toBe(wc);
    expect(await d.selectedText(d.device), 'Device').toBe(device);
    expect(await d.selectedText(d.testProgram), 'Test Program').toBe(tp);
    scenarioState.set('facility', facility);
  },
);

When('the user selects Parameter {string}', async ({ rulesPage }, parameter: string) => {
  const p = parseParameter(parameter);
  await rulesPage.dialog.selectParameter(p.testNumber, p.testName);
});

When('the user sets "Apply PAT Rule to Device level" to {string}', async ({ rulesPage, scenarioState }, flag: string) => {
  await setChecked(rulesPage.dialog.deviceLevel, checkedFlag(flag));
  scenarioState.set('deviceLevel', checkedFlag(flag));
});

When('the user leaves "Validate PAT Limits Against" unchecked', async ({ rulesPage }) => {
  await expect(rulesPage.dialog.validateLimits).not.toBeChecked();
});

When('the user selects Bin Type {string}', async ({ page, rulesPage, policiesPage }, binType: string) => {
  if (new URL(page.url()).pathname.toLowerCase().startsWith('/policies')) {
    // Create Policy lists only rules of the selected Bin Type (QA owner 2026-11-17).
    await policiesPage.dialog.selectAndReload(policiesPage.dialog.binType, binType);
    expect(await policiesPage.dialog.selectedText(policiesPage.dialog.binType)).toBe(binType);
    return;
  }
  const d = rulesPage.dialog;
  if (!(await d.binType.isVisible())) await d.openTab('Parameter');
  await d.binType.selectOption({ label: binType });
});

// TC-010 amendment: switching back to "Both" requires the upper bins the "Lower PAT Limit" copy left empty.
When(
  'in "PAT Bin Details" the user enters the required For Upper PAT Limit Hard Bin {string} {string} Soft Bin {string} {string} with Bin Flag {string}',
  async ({ rulesPage }, hb: string, hn: string, sb: string, sn: string, flag: string) => {
    const d = rulesPage.dialog;
    await d.openTab(d.currentKind === 'static' ? 'Static Limits' : 'Dynamic Limits');
    await d.enterBins('upper', { hardBin: hb, hardName: hn, softBin: sb, softName: sn }, flag);
  },
);

// ================================================================ Static limits

When('on the "Static Limits" tab the user enters "Value of K" {string}', async ({ rulesPage }, k: string) => {
  const d = rulesPage.dialog;
  await d.openTab('Static Limits');
  await d.staticK.fill(k);
  await d.staticK.press('Tab');
});

When(/^the user clicks "Calculate Seed", selects lots? (.+) and clicks "Calculate"$/, async ({ rulesPage, scenarioState }, lotsText: string) => {
  const lots = quoted(lotsText);
  scenarioState.set('seedLots', lots);
  scenarioState.set('screenSeed', await rulesPage.dialog.calculateSeed(lots));
});

When(
  /^on the "Static Limits" tab the user enters "Value of K" "([^"]+)", clicks "Calculate Seed", selects lots? (.+) and clicks "Calculate"$/,
  async ({ rulesPage, scenarioState }, k: string, lotsText: string) => {
    const d = rulesPage.dialog;
    await d.openTab('Static Limits');
    await d.staticK.fill(k);
    await d.staticK.press('Tab');
    const lots = quoted(lotsText);
    scenarioState.set('seedLots', lots);
    scenarioState.set('screenSeed', await d.calculateSeed(lots));
  },
);

function ruleFacility(scenarioState: Map<string, unknown>, ruleName?: string): string {
  const f = scenarioState.get('facility') as string | undefined;
  if (f) return f;
  if (ruleName) return requireActiveRule(ruleName).Facility;
  throw new Error('Facility of the rule under test is unknown');
}

Then(
  /^"Low Seed Limit" and "High Seed Limit" equal the oracle seed for T1 over lots? (\d+)(?: and (\d+))? with K (\d+(?:\.\d+)?) within ([0-9.eE-]+)$/,
  async ({ rulesPage, scenarioState }, lotA: string, lotB: string | undefined, k: string, tol: string) => {
    const lots = [lotA, ...(lotB ? [lotB] : [])];
    const facility = ruleFacility(scenarioState, scenarioState.get('copySource') as string | undefined);
    // Pin the data set the app used for this seed, for later consumers (TC-PAT-REG-029).
    const maxWaferSequence = recordSeedWatermark(facility, lots, Number(k));
    const oracle = seedOracle({ facility, device: DATA.device, testProgram: DATA.testProgram, lots, k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName, maxWaferSequence });
    scenarioState.set('oracleSeed', oracle);
    const lo = Number(await rulesPage.dialog.lowSeed.inputValue());
    const hi = Number(await rulesPage.dialog.highSeed.inputValue());
    note('oracle', `seed K${k} lots ${lots.join('+')}: n=${oracle.n} median=${oracle.median} IQR/1.35=${oracle.sigma} -> ${oracle.lo} .. ${oracle.hi}; screen ${lo} .. ${hi}`);
    // Soft: a seed mismatch is recorded as this scenario's failure while the rule is still saved for later features.
    expect.soft(Math.abs(lo - oracle.lo), `Low Seed Limit ${lo} vs oracle ${oracle.lo}`).toBeLessThanOrEqual(Number(tol));
    expect.soft(Math.abs(hi - oracle.hi), `High Seed Limit ${hi} vs oracle ${oracle.hi}`).toBeLessThanOrEqual(Number(tol));
  },
);

When(/^the user selects "(After Every Lots|After Every Days)" with value "(\d+)" for "Re-Calculate Static Limits After"$/, async ({ rulesPage }, option: string, value: string) => {
  const d = rulesPage.dialog;
  if (option === 'After Every Lots') {
    // The radio's click handler sets the rule's re-calculation mode; check() alone skips it when already checked.
    await d.recalcAfterLots.click();
    await d.recalcLotCount.fill(String(value));
    await d.recalcLotCount.press('Tab');
    const lotError = ((await d.recalcLotError.textContent()) ?? '').trim();
    if (lotError && lotError !== '*') note('app-validation', `After Every Lots "${value}": ${lotError}; the field was cleared`);
  } else {
    await d.recalcAfterDuration.click();
    await expect(d.recalcDays).toBeEnabled();
    await d.recalcDays.fill(String(value));
    await d.recalcDurationType.selectOption({ label: 'Days' });
  }
});

When('the user selects "PAT Limit to Apply" {string}', async ({ rulesPage }, option: string) => {
  await rulesPage.dialog.limitToApply.selectOption({ label: option });
});

When(
  'in "PAT Bin Details" the user enters For Lower PAT Limit Hard Bin {string} {string} Soft Bin {string} {string} and For Upper PAT Limit Hard Bin {string} {string} Soft Bin {string} {string} with Bin Flag {string}',
  async ({ rulesPage }, lhb: string, lhn: string, lsb: string, lsn: string, uhb: string, uhn: string, usb: string, usn: string, flag: string) => {
    const d = rulesPage.dialog;
    await d.enterBins('lower', { hardBin: lhb, hardName: lhn, softBin: lsb, softName: lsn }, flag);
    await d.enterBins('upper', { hardBin: uhb, hardName: uhn, softBin: usb, softName: usn }, flag);
  },
);

When("on the \"Email Notification\" tab the user checks \"Owner of PAT rule\" and enters the current user's name in \"Name\" and e-mail in \"E-mail\"", async ({ rulesPage }) => {
  const d = rulesPage.dialog;
  const { name, email } = currentUser();
  await d.openTab('Email Notification');
  await setChecked(d.hasOwner, true);
  await d.ownerName.fill(name);
  await d.ownerEmail.fill(email);
});

When('on the "Email Notification" tab the user unchecks "Owner of PAT rule"', async ({ rulesPage }) => {
  const d = rulesPage.dialog;
  await d.openTab('Email Notification');
  await setChecked(d.hasOwner, false);
});

// ================================================================ Dynamic limits

When('on the "Dynamic Limits" tab the user selects PAT Distribution {string}', async ({ rulesPage }, dist: string) => {
  const d = rulesPage.dialog;
  await d.openTab('Dynamic Limits');
  await selectByText(d, d.distribution, dist);
});

When('the user leaves "Apply Clustering" unchecked and the Lower\\/Upper Fence and Lower\\/Upper Trim at their defaults', async ({ rulesPage }) => {
  const d = rulesPage.dialog;
  await expect(d.applyClustering).not.toBeChecked();
  expect(await d.selectedText(d.lowerFenceType)).toBe('Prob');
  expect(await d.selectedText(d.upperFenceType)).toBe('Prob');
  await expect(d.lowerFenceValue).toHaveValue('');
  await expect(d.upperFenceValue).toHaveValue('');
  await expect(d.lowerTrim).toHaveValue('0');
  await expect(d.upperTrim).toHaveValue('0');
});

When('the user enters "Value of K" {string}', async ({ rulesPage }, k: string) => {
  await rulesPage.dialog.valueOfK.fill(k);
  await rulesPage.dialog.valueOfK.press('Tab');
});

When(
  /^on the "Dynamic Limits" tab the user selects PAT Distribution "([^"]+)", enters "Value of K" "([^"]+)" and selects "PAT Limit to Apply" "([^"]+)"$/,
  async ({ rulesPage }, dist: string, k: string, limit: string) => {
    const d = rulesPage.dialog;
    await d.openTab('Dynamic Limits');
    await selectByText(d, d.distribution, dist);
    await d.dynamicK.fill(k);
    await d.dynamicK.press('Tab');
    await d.limitToApply.selectOption({ label: limit });
  },
);

When(/^on the "Dynamic Limits" tab the user selects PAT Distribution "([^"]+)" and enters "Value of K" "([^"]+)"$/, async ({ rulesPage }, dist: string, k: string) => {
  const d = rulesPage.dialog;
  await d.openTab('Dynamic Limits');
  await selectByText(d, d.distribution, dist);
  await d.dynamicK.fill(k);
  await d.dynamicK.press('Tab');
});

When(/^the user changes For (Lower|Upper) PAT Limit Bin Flag to "(Pass|Fail)"$/, async ({ rulesPage }, side: string, flag: string) => {
  const d = rulesPage.dialog;
  await d.openTab(d.currentKind === 'static' ? 'Static Limits' : 'Dynamic Limits');
  await d.binFlag(side.toLowerCase() as 'lower' | 'upper').selectOption({ label: flag });
});

// ================================================================ validation (003, 004, 005)

When('without entering any field on any tab the user clicks "Save"', async ({ rulesPage }) => {
  await rulesPage.dialog.saveButton.click();
});

Then(/^the messages (.+) are displayed$/, async ({ rulesPage }, list: string) => {
  const shown = rulesPage.dialog.validationMessages();
  for (const m of quoted(list)) await expect(shown.filter({ hasText: m }).first(), `message "${m}"`).toBeVisible();
});

When(/^the user clicks "(New Static PAT|New Dynamic PAT)" and opens the "([^"]+)" tab$/, async ({ rulesPage }, button: string, tab: string) => {
  await rulesPage.openNew(button === 'New Static PAT' ? 'static' : 'dynamic');
  await rulesPage.dialog.openTab(tab as TabName);
});

Then('the "Validate PAT Limits Against" dropdown is disabled', async ({ rulesPage }) => {
  await expect(rulesPage.dialog.validateLimitsType).toBeDisabled();
});

Then(/^the dropdown is enabled and offers (.+)$/, async ({ rulesPage }, list: string) => {
  const d = rulesPage.dialog;
  await expect(d.validateLimitsType).toBeEnabled();
  expect(await d.optionTexts(d.validateLimitsType)).toEqual(quoted(list));
});

When('the user selects {string}', async ({ rulesPage }, option: string) => {
  await rulesPage.dialog.validateLimitsType.selectOption({ label: option });
});

Then('the "Lo Custom" and "Hi Custom" fields are enabled', async ({ rulesPage }) => {
  await expect(rulesPage.dialog.loCustom).toBeVisible();
  await expect(rulesPage.dialog.loCustom).toBeEnabled();
  await expect(rulesPage.dialog.hiCustom).toBeVisible();
  await expect(rulesPage.dialog.hiCustom).toBeEnabled();
});

Then('the "Name" and "E-mail" fields are disabled', async ({ rulesPage }) => {
  await expect(rulesPage.dialog.ownerName).toBeDisabled();
  await expect(rulesPage.dialog.ownerEmail).toBeDisabled();
});

Then('the "Name" and "E-mail" fields are enabled and accept text', async ({ rulesPage }) => {
  const d = rulesPage.dialog;
  await expect(d.ownerName).toBeEnabled();
  await expect(d.ownerEmail).toBeEnabled();
  const { name, email } = currentUser();
  await d.ownerName.fill(name);
  await d.ownerEmail.fill(email);
  await expect(d.ownerName).toHaveValue(name);
  await expect(d.ownerEmail).toHaveValue(email);
});

// ================================================================ grid checks

async function valueOfKColumn(rulesPage: import('@pages/PatRulesPage').PatRulesPage): Promise<string | undefined> {
  const headers = await rulesPage.grid.visibleHeaders();
  const ids = await rulesPage.grid.visibleColumnIds();
  const i = headers.findIndex((h) => h === 'Value of K');
  return i >= 0 ? (ids[i] ?? '').replace(/^RulesGrid_/, '') : undefined;
}

async function assertGridK(rulesPage: import('@pages/PatRulesPage').PatRulesPage, rule: string, k: string, soft: boolean): Promise<void> {
  const col = await valueOfKColumn(rulesPage);
  const e = soft ? expect.soft : expect;
  e(col, `PAT Rules grid has a "Value of K" column (visible: ${(await rulesPage.grid.visibleHeaders()).join(' | ')})`).toBeDefined();
  if (col) e(await rulesPage.gridColumnText(rule, col), `Value of K of ${rule}`).toBe(k);
}

Then(/^the rule "([^"]+)" appears in the PAT Rules grid with Value of K "([^"]+)"(?: and PAT Limit to Apply "([^"]+)")?$/, async ({ rulesPage }, rule: string, k: string, limit: string | undefined) => {
  await rulesPage.goto();
  expect(await rulesPage.exists(rule, 15_000), `rule ${rule} in the PAT Rules grid`).toBe(true);
  if (limit) expect(await rulesPage.gridColumnText(rule, 'LimitToApplyText')).toBe(limit);
  await assertGridK(rulesPage, rule, k, true);
});

Then(/^the rule "([^"]+)" shows Value of K "([^"]+)"(?: and PAT Limit to Apply "([^"]+)")? in the PAT Rules grid$/, async ({ rulesPage }, rule: string, k: string, limit: string | undefined) => {
  await rulesPage.goto();
  expect(await rulesPage.exists(rule, 15_000), `rule ${rule} in the PAT Rules grid`).toBe(true);
  if (limit) expect(await rulesPage.gridColumnText(rule, 'LimitToApplyText')).toBe(limit);
  await assertGridK(rulesPage, rule, k, true);
});

// QA owner 2026-11-18: the grid's "Value of K" column is missing on 4.2.27.22022 (YWPD-11523), so the cases
// check presence and PAT Limit to Apply only. The K steps above stay for reinstatement on 4.2.27.23 (LEDGER);
// K itself is still asserted from PAT_RulesDetails by each scenario's DB step.
Then(/^the rule "([^"]+)" appears in the PAT Rules grid(?: with PAT Limit to Apply "([^"]+)")?$/, async ({ rulesPage }, rule: string, limit: string | null) => {
  await rulesPage.goto();
  expect(await rulesPage.exists(rule, 15_000), `rule ${rule} in the PAT Rules grid`).toBe(true);
  if (limit) expect(await rulesPage.gridColumnText(rule, 'LimitToApplyText'), `PAT Limit to Apply of ${rule}`).toBe(limit);
});

Then(/^the rule "([^"]+)" shows PAT Limit to Apply "([^"]+)" in the PAT Rules grid$/, async ({ rulesPage }, rule: string, limit: string) => {
  await rulesPage.goto();
  expect(await rulesPage.exists(rule, 15_000), `rule ${rule} in the PAT Rules grid`).toBe(true);
  expect(await rulesPage.gridColumnText(rule, 'LimitToApplyText'), `PAT Limit to Apply of ${rule}`).toBe(limit);
});

Then('the PAT Rules grid column immediately after "PAT Limit to Apply" is "Value of K" and the column immediately after it is "Last Edit Date\\/Time"', async ({ rulesPage }) => {
  const headers = (await rulesPage.grid.visibleHeaders()).filter((h) => h !== '');
  const i = headers.indexOf('PAT Limit to Apply');
  expect(i, `"PAT Limit to Apply" column present in [${headers.join(' | ')}]`).toBeGreaterThanOrEqual(0);
  expect(headers.slice(i, i + 3), 'columns from "PAT Limit to Apply"').toEqual(['PAT Limit to Apply', 'Value of K', 'Last Edit Date/Time']);
});

Then('for every PAT-REG-* rule the "Value of K" cell equals the K stored for that rule in PAT_RulesDetails', async ({ rulesPage }) => {
  const rows = query(`select * from PAT_RulesDetails where IsActive=1 and Rule_Name like '${SUITE_PREFIX}%'`);
  expect(rows.length, 'active PAT-REG-* rules').toBeGreaterThan(0);
  const col = await valueOfKColumn(rulesPage);
  expect(col, '"Value of K" column').toBeDefined();
  for (const r of rows) {
    const k = await storedK(r);
    expect.soft(Number(await rulesPage.gridColumnText(String(r.Rule_Name), col as string)), `K of ${String(r.Rule_Name)}`).toBe(k);
  }
});

Then('the rules {string} and {string} both show Value of K {string}', async ({ rulesPage }, a: string, b: string, k: string) => {
  for (const r of [a, b]) await assertGridK(rulesPage, r, k, false);
});

// ================================================================ DB checks (001, 002)

function activeRows(name: string): Row[] {
  return query(`select * from PAT_RulesDetails where Rule_Name=${q(name)} and IsActive=1`);
}

Then(
  /^PAT_RulesDetails holds one active row \(IsActive = 1\) for "([^"]+)" with Facility "([^"]+)", Test Program "([^"]+)", device-level flag "(checked|unchecked)"(?:,| and) K (\d+)( and the oracle Low\/High Seed Limits)?$/,
  async ({ scenarioState }, rule: string, facility: string, tp: string, flag: string, k: string, seed: string | undefined) => {
    const rows = activeRows(rule);
    expect(rows.length, `active PAT_RulesDetails rows for ${rule}`).toBe(1);
    const r = rows[0] as Row;
    expect(r.Facility).toBe(facility);
    expect(r.Work_Center).toBe(DATA.workCenter);
    expect(r.Device).toBe(DATA.device);
    expect(r.Test_Program).toBe(tp);
    expect(Number(r.Test_Number)).toBe(DATA.parameter.testNumber);
    expect(String(r.Test_Name).trim()).toBe(DATA.parameter.testName);
    expect(r.IsPAT_Rule_Applied_ToDevie, 'device-level flag').toBe(checkedFlag(flag));
    expect(await storedK(r), 'K').toBe(Number(k));
    if (seed) {
      const lots = need<string[]>(scenarioState, 'seedLots');
      const o = seedOracle({ facility, device: DATA.device, testProgram: tp, lots, k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName });
      expect(Math.abs(Number(r.Static_PAT_Lo_Limit) - o.lo), `stored Low Seed ${String(r.Static_PAT_Lo_Limit)} vs oracle ${o.lo}`).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(Number(r.Static_PAT_Hi_Limit) - o.hi), `stored High Seed ${String(r.Static_PAT_Hi_Limit)} vs oracle ${o.hi}`).toBeLessThanOrEqual(1e-6);
    }
  },
);

// ================================================================ copy / edit (03)

Given('the PAT_RulesDetails row for {string} is recorded', async ({ scenarioState }, rule: string) => {
  scenarioState.set(`ruleRow:${rule}`, requireActiveRule(rule));
});

Then('the PAT_RulesDetails row for {string} equals the recorded row', async ({ scenarioState }, rule: string) => {
  const before = need<Row>(scenarioState, `ruleRow:${rule}`);
  const now = requireActiveRule(rule);
  expect(now, `PAT_RulesDetails row of ${rule}`).toEqual(before);
});

When(/^the user clicks "(Copy|Edit)" on the rule "([^"]+)"$/, async ({ rulesPage, scenarioState }, action: string, rule: string) => {
  await rulesPage.goto();
  if (action === 'Copy') await rulesPage.openCopy(rule);
  else await rulesPage.openEdit(rule);
  scenarioState.set(action === 'Copy' ? 'copySource' : 'rule', rule);
  scenarioState.set('facility', requireActiveRule(rule).Facility);
});

Then('the Create PAT Rule window opens pre-filled with Facility {string}, Parameter {string} and Value of K {string}', async ({ rulesPage }, facility: string, parameter: string, k: string) => {
  const d = rulesPage.dialog;
  await expect(d.container).toBeVisible();
  await d.openTab('Parameter');
  expect(await d.selectedText(d.facility)).toBe(facility);
  const p = parseParameter(parameter);
  const sel = await d.selectedParameter();
  expect(sel, 'a parameter row is selected').toBeDefined();
  expect(Number(sel?.testNumber)).toBe(p.testNumber);
  expect(sel?.testName.trim()).toBe(p.testName);
  await d.openTab(d.currentKind === 'static' ? 'Static Limits' : 'Dynamic Limits');
  await expect(d.valueOfK).toHaveValue(k);
});

When(/^the user changes Name to "([^"]+)"(?: and Description to "([^"]+)")?$/, async ({ rulesPage, scenarioState }, name: string, description: string | undefined) => {
  assertSuiteName(name, 'PAT rule');
  const d = rulesPage.dialog;
  await d.openTab('General');
  await d.name.fill(name);
  if (description != null) await d.description.fill(description);
  scenarioState.set('rule', name);
});

When('the user changes Description to {string}', async ({ rulesPage }, description: string) => {
  const d = rulesPage.dialog;
  await d.openTab('General');
  await d.description.fill(description);
});

When('the user checks "Validate PAT Limits Against", selects "Custom Limit" and enters Lo Custom {string} and Hi Custom {string}', async ({ rulesPage }, lo: string, hi: string) => {
  const d = rulesPage.dialog;
  await d.openTab('Parameter');
  await setChecked(d.validateLimits, true);
  await d.validateLimitsType.selectOption({ label: 'Custom Limit' });
  await d.loCustom.fill(lo);
  await d.hiCustom.fill(hi);
});

When('the user checks "Validate PAT Limits Against" and selects {string}', async ({ rulesPage }, option: string) => {
  const d = rulesPage.dialog;
  await d.openTab('Parameter');
  await setChecked(d.validateLimits, true);
  await d.validateLimitsType.selectOption({ label: option });
});

Then(
  /^PAT_RulesDetails holds an active row for "([^"]+)" with Custom Limit (-?[\d.]+)\/(-?[\d.]+), Bin Type (Soft|Hard), K (\d+) and the oracle seed for lot (\d+)$/,
  async ({ scenarioState }, rule: string, lo: string, hi: string, binType: string, k: string, lot: string) => {
    const rows = activeRows(rule);
    expect(rows.length, `active rows for ${rule}`).toBe(1);
    const r = rows[0] as Row;
    expect(r.IsValidate_PAT_Limits, 'Validate PAT Limits Against').toBe(true);
    expect(r.SelectedLimitType).toBe('CUSTOM');
    expect(num(r.Lo_Custom)).toBe(Number(lo));
    expect(num(r.Hi_Custom)).toBe(Number(hi));
    expect(r.Points_GetBy_IsHardBin, 'Bin Type Hard?').toBe(binType === 'Hard');
    expect(num(r.Static_Val_K)).toBe(Number(k));
    const facility = String(r.Facility);
    const o = seedOracle({ facility, device: DATA.device, testProgram: DATA.testProgram, lots: [lot], k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName });
    scenarioState.set('oracleSeed', o);
    expect(Math.abs(Number(r.Static_PAT_Lo_Limit) - o.lo)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(Number(r.Static_PAT_Hi_Limit) - o.hi)).toBeLessThanOrEqual(1e-6);
    expect(lookupName(r.LimitToApplyId)).toBe('Lower PAT Limit');
  },
);

Then(
  /^PAT_RulesDetails holds an active row for "([^"]+)" with device-level flag checked, distribution (\w+), Raw Data Spec Limit validation and K (\d+)$/,
  async ({}, rule: string, dist: string, k: string) => {
    const rows = activeRows(rule);
    expect(rows.length, `active rows for ${rule}`).toBe(1);
    const r = rows[0] as Row;
    expect(r.IsPAT_Rule_Applied_ToDevie).toBe(true);
    expect(lookupName(r.PatDistributionTypeId)?.toLowerCase()).toBe(dist.toLowerCase());
    expect(r.IsValidate_PAT_Limits).toBe(true);
    expect(r.SelectedLimitType).toBe('SPEC');
    expect(num(r.Dynamic_val_K)).toBe(Number(k));
    expect(lookupName(r.LimitToApplyId)).toBe('Upper PAT Limit');
    expect(num(r.PassFailFlagUpper)).toBe(LOOKUP.flag.Fail);
  },
);

// TC-009 amendment (QA owner 2026-11-18): this data has no Low/Hi Spec, so the copy validates against Custom Limit.
Then(
  /^PAT_RulesDetails holds an active row for "([^"]+)" with device-level flag checked, distribution (\w+), Custom Limit (-?[\d.]+)\/(-?[\d.]+) validation and K (\d+)$/,
  async ({}, rule: string, dist: string, lo: string | number, hi: string | number, k: string | number) => {
    const rows = activeRows(rule);
    expect(rows.length, `active rows for ${rule}`).toBe(1);
    const r = rows[0] as Row;
    expect(r.IsPAT_Rule_Applied_ToDevie, 'device-level flag').toBe(true);
    expect(lookupName(r.PatDistributionTypeId)?.toLowerCase()).toBe(dist.toLowerCase());
    expect(r.IsValidate_PAT_Limits, 'Validate PAT Limits Against').toBe(true);
    expect(r.SelectedLimitType).toBe('CUSTOM');
    expect(num(r.Lo_Custom)).toBe(Number(lo));
    expect(num(r.Hi_Custom)).toBe(Number(hi));
    expect(num(r.Dynamic_val_K)).toBe(Number(k));
    expect(lookupName(r.LimitToApplyId)).toBe('Upper PAT Limit');
    expect(num(r.PassFailFlagUpper)).toBe(LOOKUP.flag.Fail);
  },
);

Then(
  /^PAT_RulesDetails for "([^"]+)" stores K (\d+), Description "([^"]+)" and the K-(\d+) oracle seed limits$/,
  async ({ scenarioState }, rule: string, k: string, description: string, kSeed: string) => {
    const rows = activeRows(rule);
    expect(rows.length, `active rows for ${rule}`).toBe(1);
    const r = rows[0] as Row;
    expect(num(r.Static_Val_K)).toBe(Number(k));
    expect(r.Rule_Description).toBe(description);
    const lots = need<string[]>(scenarioState, 'seedLots');
    const o: RobustLimits = seedOracle({ facility: String(r.Facility), device: DATA.device, testProgram: DATA.testProgram, lots, k: Number(kSeed), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName });
    scenarioState.set('oracleSeed', o);
    expect(Math.abs(Number(r.Static_PAT_Lo_Limit) - o.lo), 'stored Low Seed vs oracle').toBeLessThanOrEqual(1e-6);
    expect(Math.abs(Number(r.Static_PAT_Hi_Limit) - o.hi), 'stored High Seed vs oracle').toBeLessThanOrEqual(1e-6);
    expect(lookupName(r.LimitToApplyId)).toBe('Both (Lower & Upper) PAT Limits');
    expect(num(r.PassFailFlagLower)).toBe(LOOKUP.flag.Fail);
  },
);

Then(/^the newest active PAT_RulesWithLimits row for "([^"]+)" carries the K-(\d+) oracle seed limits$/, async ({ scenarioState }, rule: string, _k: string) => {
  const r = requireActiveRule(rule);
  const o = need<RobustLimits>(scenarioState, 'oracleSeed');
  const lim = one(
    `select top 1 l.* from PAT_RulesWithLimits l join PAT_RulesDetails r on r.ID=l.RuleId where r.Rule_Name=${q(rule)} order by case when l.RuleId=${r.ID} then 0 else 1 end, l.ID desc`,
  );
  expect(lim, `a PAT_RulesWithLimits row for ${rule}`).toBeDefined();
  expect(Number(lim?.RuleId), 'newest limits row belongs to the active rule version').toBe(r.ID);
  expect(nearRel(Number(lim?.LowerPatLimit), o.lo, 1e-9) || Math.abs(Number(lim?.LowerPatLimit) - o.lo) <= 1e-6, `LowerPatLimit ${String(lim?.LowerPatLimit)} vs ${o.lo}`).toBe(true);
  expect(nearRel(Number(lim?.UpperPatLimit), o.hi, 1e-9) || Math.abs(Number(lim?.UpperPatLimit) - o.hi) <= 1e-6, `UpperPatLimit ${String(lim?.UpperPatLimit)} vs ${o.hi}`).toBe(true);
});

Then(
  /^PAT_RulesDetails for "([^"]+)" stores distribution (\w+), K (\d+), Upper Bin Flag (Pass|Fail) and the current user's e-mail as owner$/,
  async ({}, rule: string, dist: string, k: string, flag: string) => {
    const owner = currentUser().email;
    const rows = activeRows(rule);
    expect(rows.length, `active rows for ${rule}`).toBe(1);
    const r = rows[0] as Row;
    expect(lookupName(r.PatDistributionTypeId)?.toLowerCase()).toBe(dist.toLowerCase());
    expect(num(r.Dynamic_val_K)).toBe(Number(k));
    expect(num(r.PassFailFlagUpper)).toBe(flag === 'Pass' ? LOOKUP.flag.Pass : LOOKUP.flag.Fail);
    expect(r.HasOwner).toBe(true);
    expect(r.Owner_Email).toBe(owner);
  },
);

// ================================================================ checks (generic)

When('the user checks {string}', async ({ page, rulesPage, policiesPage, dashboardPage }, label: string) => {
  const path = new URL(page.url()).pathname.toLowerCase();
  if (label === 'Enable Multi Site DPAT Functionality' && path.startsWith('/policies')) return setChecked(policiesPage.dialog.multiSite, true);
  if (label === 'Show Inactive Wafers') return dashboardPage.setShowInactive(true);
  const d = rulesPage.dialog;
  const map: Record<string, { tab: TabName; cb: Locator }> = {
    'Validate PAT Limits Against': { tab: 'Parameter', cb: d.validateLimits },
    'Owner of PAT rule': { tab: 'Email Notification', cb: d.hasOwner },
    'Apply PAT Rule to Device level': { tab: 'Parameter', cb: d.deviceLevel },
  };
  const hit = map[label];
  if (!hit) throw new Error(`No checkbox "${label}" on ${path}`);
  if (!(await hit.cb.isVisible())) await d.openTab(hit.tab);
  await setChecked(hit.cb, true);
});

When('the user unchecks {string}', async ({ policiesPage }, label: string) => {
  if (label !== 'Enable Multi Site DPAT Functionality') throw new Error(`No uncheck handler for "${label}"`);
  await setChecked(policiesPage.dialog.multiSite, false);
});

// ================================================================ teardown (09: 048, 052)

Given(/^the rule "([^"]+)" has been copied and saved unchanged as "([^"]+)", which no policy uses$/, async ({ rulesPage }, source: string, copy: string) => {
  assertSuiteName(copy, 'PAT rule');
  if (!activeRule(copy)) {
    await rulesPage.goto();
    await rulesPage.openCopy(source);
    await rulesPage.dialog.openTab('General');
    await rulesPage.dialog.name.fill(copy);
    await rulesPage.dialog.saveButton.click();
    expect(await rulesPage.dialog.waitClosed(60_000), `copy ${copy} saved`).toBe(true);
  }
  expect(activeRule(copy), `${copy} stored`).toBeDefined();
  const used = query(`select pr.ID from PAT_PolicyWithRules pr join PAT_RulesDetails r on r.ID=pr.RuleID join PAT_Policies p on p.ID=pr.PolicyID where r.Rule_Name=${q(copy)} and p.IsActive=1`);
  expect(used.length, `${copy} is used by no policy`).toBe(0);
});

When(/^the user checks (.+) and clicks "Delete" above the grid$/, async ({ page, rulesPage, policiesPage, scenarioState }, list: string) => {
  const names = quoted(list);
  const path = new URL(page.url()).pathname.toLowerCase();
  const target = path.startsWith('/rules') ? rulesPage : policiesPage;
  await target.goto();
  await target.checkRows(names);
  scenarioState.set('multiDelete', names);
  page.once('dialog', (dlg) => {
    scenarioState.set('pendingNative', dlg);
  });
  await target.deleteSelectedButton.click();
});

Then(/^the prompt "([^"]+)" is displayed$/, async ({ appDialogs, scenarioState }, prompt: string) => {
  const native = scenarioState.get('pendingNative') as Dialog | undefined;
  if (native) {
    expect(native.message(), 'native confirm text').toContain(prompt);
    return;
  }
  const dlg = appDialogs.dialog(new RegExp(prompt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
  await expect(dlg).toBeVisible();
});

When('the user confirms', async ({ page, appDialogs, scenarioState }) => {
  const nativeInfo: string[] = [];
  page.on('dialog', (d) => {
    nativeInfo.push(d.message());
    void d.accept();
  });
  const native = scenarioState.get('pendingNative') as Dialog | undefined;
  if (native) await native.accept();
  else await appDialogs.button('Yes').click();
  const info = appDialogs.dialog(/Information|deleted/i);
  const text = await pollFor(
    async () => (nativeInfo.length ? nativeInfo.join(' ') : (await info.isVisible()) ? ((await info.textContent()) ?? '') : undefined),
    { timeout: 60_000, message: 'the delete result pop-up' },
  );
  scenarioState.set('deleteInfo', text.replace(/\s+/g, ' ').trim());
});

Then(
  /^the information pop-up lists "([^"]+)" and "([^"]+)" as deleted and "([^"]+)" as not deleted because it is used in a policy$/,
  async ({ scenarioState, appDialogs, rulesPage }, a: string, b: string, kept: string) => {
    const info = need<string>(scenarioState, 'deleteInfo');
    note('information pop-up', info);
    const [deletedPart, notDeletedPart] = splitDeletedInfo(info);
    expect(deletedPart, `deleted list in "${info}"`).toContain(a);
    expect(deletedPart).toContain(b);
    expect(deletedPart).not.toContain(kept);
    expect(notDeletedPart, `not-deleted list in "${info}"`).toContain(kept);
    expect(notDeletedPart.toLowerCase()).toMatch(/polic/);
    await appDialogs.button('Ok').or(appDialogs.button('OK')).first().click().catch(() => undefined);
    await rulesPage.goto();
  },
);


Then(
  /^PAT_RulesDetails stores IsActive = 0 for "([^"]+)" and "([^"]+)" and IsActive = 1 for "([^"]+)"$/,
  async ({}, a: string, b: string, kept: string) => {
    for (const n of [a, b]) expect(activeRule(n), `${n} inactive`).toBeUndefined();
    for (const n of [a, b]) expect(query(`select ID from PAT_RulesDetails where Rule_Name=${q(n)}`).length, `${n} rows kept (soft delete)`).toBeGreaterThan(0);
    expect(activeRule(kept), `${kept} still active`).toBeDefined();
  },
);

When('for each remaining PAT-REG-* rule the user clicks "Delete" at the end of its row and confirms', async ({ rulesPage, scenarioState }) => {
  const names = query<{ Rule_Name: string }>(`select distinct Rule_Name from PAT_RulesDetails where IsActive=1 and Rule_Name like '${SUITE_PREFIX}%'`).map((r) => r.Rule_Name);
  expect(names.length, 'remaining PAT-REG-* rules to delete (none means the delete path was not exercised)').toBeGreaterThan(0);
  scenarioState.set('deletedRules', names);
  await rulesPage.goto();
  for (const n of names) {
    if (!(await rulesPage.exists(n))) continue;
    await rulesPage.deleteRow(n);
  }
});

Then('the PAT Rules grid refreshes without that rule', async ({ rulesPage, scenarioState }) => {
  await rulesPage.goto();
  for (const n of need<string[]>(scenarioState, 'deletedRules')) expect(await rulesPage.exists(n, 2_000), `${n} gone from the grid`).toBe(false);
});

Then('PAT_RulesDetails stores IsActive = 0 for every PAT-REG-* rule', async () => {
  const left = query(`select Rule_Name from PAT_RulesDetails where IsActive=1 and Rule_Name like '${SUITE_PREFIX}%'`);
  expect(left.map((r) => r.Rule_Name), 'active PAT-REG-* rules').toEqual([]);
});
