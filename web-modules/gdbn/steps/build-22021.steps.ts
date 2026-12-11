/**
 * Bindings for the cases amended on 2026-11-16 to describe build
 * 4.2.27.22021 as observed live (Bin Selection with "Specific Bin/s", no
 * IsActive on GDBN_BinColors, rule / policy edits save directly). Truth:
 * GDBN_BinColors and GDBN_Rules rows; native alert texts come from the
 * dialogLog fixture.
 */
import { lit, num, query } from '@core/db';
import { TP_RULE_DEFAULTS, isSuiteName } from '@core/gdbnFixtures';
import { Given, Then, When, expect } from './fixtures';

const SPECIFIC = 'Specific Bin/s (optional) :';
const expectSpecific = (label: string): void => expect(label, 'the only specific-bin input on this build').toBe(SPECIFIC);

Then('the count of GDBN_BinColors rows equals the number of rows in the Bin Colors window', async ({ binColorsPage }) => {
  const n = num(query('select count(*) n from GDBN_BinColors')[0]?.n);
  await binColorsPage.goto();
  expect(n).toBe((await binColorsPage.rows()).length);
});

Then(
  'the {string} input of {string} is read-only and shows the hint {string}',
  async ({ ruleDialog }, label: string, section: string, hint: string) => {
    expectSpecific(label);
    await expect(ruleDialog.binSelectionRadio(section)).toBeChecked();
    await expect(ruleDialog.specificInput).toHaveAttribute('readonly', /.*/);
    await expect(ruleDialog.specificInput).toHaveAttribute('title', hint);
  },
);

When('the user ticks {string}', async ({ ruleDialog }, label: string) => {
  expectSpecific(label);
  await ruleDialog.openTab('GDBN');
  await ruleDialog.specificCheckbox.check();
});

Then('the {string} input of {string} is editable', async ({ ruleDialog }, label: string, section: string) => {
  expectSpecific(label);
  await expect(ruleDialog.binSelectionRadio(section)).toBeChecked();
  await expect(ruleDialog.specificInput).toBeEditable();
});

When('the user ticks the predefined bin sources {string} and {string} together', async ({ ruleDialog }, a: string, b: string) => {
  for (const s of [a, b]) await ruleDialog.sourceCheckbox(s).check();
});

Then('both predefined bin sources {string} and {string} are ticked', async ({ ruleDialog }, a: string, b: string) => {
  for (const s of [a, b]) await expect(ruleDialog.sourceCheckbox(s), s).toBeChecked();
});

Then('the Specific Bin\\(s) input of {string} still contains {string}', async ({ ruleDialog }, section: string, value: string) => {
  await expect(ruleDialog.binSelectionRadio(section)).toBeChecked();
  await expect(ruleDialog.specificInput).toHaveValue(value);
});

Then('{string} is selected and {string} is not selected in Bin Selection', async ({ ruleDialog }, on: string, off: string) => {
  await expect(ruleDialog.binSelectionRadio(on)).toBeChecked();
  await expect(ruleDialog.binSelectionRadio(off)).not.toBeChecked();
});

When('the user selects {string} in Bin Selection', async ({ ruleDialog }, option: string) => {
  await ruleDialog.binSelectionRadio(option).check();
});

When(
  'the user creates a GDBN \\/ GDBN-Z Rule like {string} named {string} with Select Bins {string}',
  async ({ rulesPage, ruleDialog, scenarioState }, like: string, name: string, selectBins: string) => {
    expect(like).toBe('GDBN-REG-Rule-TP');
    expect(isSuiteName(name), `"${name}" is a suite rule`).toBe(true);
    const spec = { ...TP_RULE_DEFAULTS, name, selectBins };
    scenarioState.set('ruleSpec', spec);
    await rulesPage.goto();
    await rulesPage.newRuleButton.click();
    await ruleDialog.waitOpen();
    await ruleDialog.fill(spec);
  },
);

Then('GDBN_Rules has exactly one active row named {string} with Pass Bins {string}', async ({}, name: string, bins: string) => {
  const rows = query(`select PassBins p, BinSelectionGDBN b, GDBNBinsOptions o from GDBN_Rules where Rule_Name = ${lit(name)} and IsActive = 1`);
  expect(rows.length).toBe(1);
  expect(String(rows[0]?.p ?? '').trim()).toBe(bins);
  expect(num(rows[0]?.b), 'Bin Selection "Bin(s) to Pass" (Lookups 140)').toBe(140);
  expect(String(rows[0]?.o ?? ''), 'Specific Bin/s option (Lookups 151)').toContain('151');
});

Then(/^"Specific Bin\/s \(optional\) :" is ticked and its input shows "([^"]*)"$/, async ({ ruleDialog }, value: string) => {
  await expect(ruleDialog.specificCheckbox).toBeChecked();
  await expect(ruleDialog.specificInput).toHaveValue(value);
});

Then(
  'the active GDBN_Rules row named {string} stores Match Ratio Optimization Selection {string} and Match Ratio Target {float}',
  async ({ scenarioState }, name: string, option: string, target: number) => {
    const chosen = scenarioState.get('matchRatioOption') as { value: string; text: string } | undefined;
    expect(chosen?.text, 'the option selected in this scenario').toBe(option);
    const r = query(`select MatchRatio_OptimizationSection s, MatchRatio_Target t from GDBN_Rules where Rule_Name = ${lit(name)} and IsActive = 1`)[0];
    expect(String(num(r?.s))).toBe(chosen?.value);
    expect(num(r?.t)).toBeCloseTo(target, 9);
  },
);

// ---- TC-GDBN-REG-013 (3-digit bin fields) ----

When('the user types {string} into the {string} field of {string}', async ({ ruleDialog }, value: string, field: string, section: string) => {
  await ruleDialog.typeBinNumber(section, field, value);
});

Then('the {string} field of {string} shows {string}', async ({ ruleDialog }, field: string, section: string, value: string) => {
  const f = ruleDialog.binNumberField(section, field);
  await expect(f).toHaveValue(value);
  await expect(f).toHaveAttribute('maxlength', String(value.length));
});

// ---- TC-GDBN-REG-024 (Final Test facility not offered) ----

Given('Final Test lots exist for Facility {string} Work Center {string}', async ({}, facility: string, wc: string) => {
  const n = num(query(`select count(*) n from LOT where Facility_ID = ${lit(facility)} and Work_Center = ${lit(wc)}`)[0]?.n);
  expect(n, `LOT rows for ${facility} / ${wc}`).toBeGreaterThan(0);
});

Then('the Facility list offers {string} and does not offer {string}', async ({ manualGdbnPage }, offered: string, notOffered: string) => {
  const opts = await manualGdbnPage.waitForOptions('Facility', 60_000);
  expect(opts).toContain(offered);
  expect(opts).not.toContain(notOffered);
});

Then('the page shows the note {string}', async ({ manualGdbnPage }, note: string) => {
  await expect(manualGdbnPage.restrictionNote()).toBeVisible();
  expect(note).toContain(await manualGdbnPage.restrictionNote().innerText());
});
