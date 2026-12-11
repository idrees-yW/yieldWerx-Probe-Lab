/**
 * 03-gdbn-rule-bin-selection, 04-gdbn-rule-creation, the rule parts of
 * 06 (TC-025) and 16-gdbn-teardown (TC-063). Truth is GDBN_Rules (and
 * GDBN_Filters / Lookups for referenced ids), read after the UI action.
 */
import { type DataTable } from 'playwright-bdd';

import { lit, num, query, type Row } from '@core/db';
import { resolveTrigger } from '@core/oracle';
import { TP_RULE_DEFAULTS, isSuiteName, parseBinDetails, parseTrigger, splitList, appFilterName, type RuleSpec } from '@core/gdbnFixtures';
import { Given, Then, When, expect } from './fixtures';

/** Lookups ids (category 15 / 20 / 33 / 35) observed for the stored proven rule. */
const LOOKUP = { HardBin: 49, Fail: 75, Pass: 76, BinsToPass: 140, BinsToFail: 139, GdbnSpecificBins: 151 } as const;
const TYPE_ID: Record<string, number> = { Gross: 1, Repeater: 2, 'Gross+Repeater': 3 };

const ruleRows = (name: string, activeOnly = false): Row[] =>
  query(`select * from GDBN_Rules where Rule_Name = ${lit(name)}${activeOnly ? ' and IsActive = 1' : ''}`);
const filterId = (name: string): number => num(query(`select ID from GDBN_Filters where Name = ${lit(appFilterName(name))} and IsActive = 1`)[0]?.ID);
const guard = (name: string): void => expect(isSuiteName(name), `"${name}" is a suite (GDBN-REG-*) rule`).toBe(true);
const close = (a: unknown, b: number): boolean => Math.abs(Number(a) - b) < 1e-9;

/** Turns the 2-column table of TC-GDBN-REG-009 into a RuleSpec. */
function specFromTable(table: DataTable): RuleSpec {
  const t = Object.fromEntries(table.hashes().map((r) => [String(r.field).trim(), String(r.value).trim()]));
  const get = (k: string): string => {
    if (!(k in t)) throw new Error(`Rule table has no "${k}" row`);
    return t[k] as string;
  };
  return {
    ...TP_RULE_DEFAULTS,
    name: get('Name'),
    facility: get('Facility'),
    workCenter: get('Work Center'),
    device: get('Device'),
    testProgram: get('Test Program'),
    binType: get('Bin Type'),
    deviceLevel: get('Apply GDBN Rule to Device Level') === 'checked',
    filterOption: get('Filter option'),
    grossFilter: get('Gross filter'),
    selectBins: get('Select Bins'),
    grossThreshold: get('Initial SFM Gross Filtering Threshold'),
    repeaterThreshold: get('Initial SFM Repeater Filtering Threshold'),
    gdbnBin: get('GDBN Bin Details'),
    enableGdbnz: get('Enable GDBN-Z') === 'checked',
    gdbnzThreshold: get('GDBN-Z Threshold'),
    gdbnzTrigger: get('GDBN-Z trigger'),
    gdbnzBin: get('GDBNZ Bin Details'),
  };
}

/** Every stored-value mismatch between a GDBN_Rules row and a spec (empty = stored exactly). */
function storedMismatches(r: Row, spec: RuleSpec): string[] {
  const m: string[] = [];
  const chk = (what: string, ok: boolean, got: unknown): void => {
    if (!ok) m.push(`${what}: stored ${JSON.stringify(got)}`);
  };
  chk('Facility', r.Facility === spec.facility, r.Facility);
  chk('Work_Center', r.Work_Center === spec.workCenter, r.Work_Center);
  chk('Device', r.Device === spec.device, r.Device);
  if (!spec.deviceLevel) chk('Test_Program', r.Test_Program === spec.testProgram, r.Test_Program);
  chk('BinType (Hard Bin = h)', r.BinType === (spec.binType === 'Hard Bin' ? 'h' : 's'), r.BinType);
  chk('IsGDBN_Rule_Applied_ToDevie', r.IsGDBN_Rule_Applied_ToDevie === spec.deviceLevel, r.IsGDBN_Rule_Applied_ToDevie);
  chk('TypeID', num(r.TypeID) === TYPE_ID[spec.filterOption], r.TypeID);
  if (spec.filterOption !== 'Repeater') chk('Gross_Filter_ID', num(r.Gross_Filter_ID) === filterId(spec.grossFilter), r.Gross_Filter_ID);
  const srcSel = spec.selectBins.match(/^Bin\(s\) to (Pass|Fail)\s*:\s*(All .+)$/i);
  if (srcSel) {
    const SOURCE_LOOKUP: Record<string, number> = { 'All Pass Bins': 147, 'All Fail Bins': 148, 'All Probe 1|M Fail Bins': 149, 'All PAT Fail Bins': 150 };
    chk('BinSelectionGDBN', num(r.BinSelectionGDBN) === (srcSel[1] === 'Pass' ? LOOKUP.BinsToPass : LOOKUP.BinsToFail), r.BinSelectionGDBN);
    chk(`GDBNBinsOptions = ["${SOURCE_LOOKUP[(srcSel[2] as string).trim()]}"]`, String(r.GDBNBinsOptions ?? '') === `["${SOURCE_LOOKUP[(srcSel[2] as string).trim()]}"]`, r.GDBNBinsOptions);
    chk('no specific bins stored', r.PassBins === null || String(r.PassBins).trim() === '', r.PassBins);
  }
  const sel = spec.selectBins.match(/^(Pass|Fail) Bins\s*:\s*(.+)$/i);
  if (sel) {
    chk('BinSelectionGDBN', num(r.BinSelectionGDBN) === (/pass/i.test(sel[1] as string) ? LOOKUP.BinsToPass : LOOKUP.BinsToFail), r.BinSelectionGDBN);
    // stored as typed on 4.2.27.22021; compared without whitespace
    const bins = (sel[2] as string).replace(/\s/g, '');
    const stored = [r.PassBins, r.FailBins, r.GDBNBins].map((v) => String(v ?? '').replace(/\s/g, ''));
    chk(`specific bins "${bins}" (PassBins / FailBins / GDBNBins)`, stored.includes(bins), stored);
    chk('GDBNBinsOptions includes Specific Bin/s (151)', String(r.GDBNBinsOptions ?? '').includes(String(LOOKUP.GdbnSpecificBins)), r.GDBNBinsOptions);
  }
  chk('Gross_Threshold', close(r.Gross_Threshold, Number(spec.grossThreshold)), r.Gross_Threshold);
  chk('Repeat_Threshold', close(r.Repeat_Threshold, Number(spec.repeaterThreshold)), r.Repeat_Threshold);
  const g = parseBinDetails(spec.gdbnBin);
  chk('GdbnFailedBinNumber', num(r.GdbnFailedBinNumber) === Number(g.hb), r.GdbnFailedBinNumber);
  chk('GdbnSoftFailedBinNumber', num(r.GdbnSoftFailedBinNumber) === Number(g.sb), r.GdbnSoftFailedBinNumber);
  chk('GdbnPassFailFlag', num(r.GdbnPassFailFlag) === (g.flag === 'Fail' ? LOOKUP.Fail : LOOKUP.Pass), r.GdbnPassFailFlag);
  chk('IsEnabledGDBNZ', r.IsEnabledGDBNZ === spec.enableGdbnz, r.IsEnabledGDBNZ);
  if (spec.enableGdbnz) {
    chk('GDBNZ_Threshold', close(r.GDBNZ_Threshold, Number(spec.gdbnzThreshold)), r.GDBNZ_Threshold);
    const tr = parseTrigger(resolveTrigger(spec));
    chk('IsGDBNZAfterLotComplete', r.IsGDBNZAfterLotComplete === tr.lotCompletion, r.IsGDBNZAfterLotComplete);
    if (!tr.lotCompletion) chk('GDBNZAfterNoofWafers', num(r.GDBNZAfterNoofWafers) === Number(tr.minWafers), r.GDBNZAfterNoofWafers);
    const z = parseBinDetails(spec.gdbnzBin);
    chk('GdbnzFailedBinNumber', num(r.GdbnzFailedBinNumber) === Number(z.hb), r.GdbnzFailedBinNumber);
    chk('GdbnzSoftFailedBinNumber', num(r.GdbnzSoftFailedBinNumber) === Number(z.sb), r.GdbnzSoftFailedBinNumber);
    chk('GdbnzPassFailFlag', num(r.GdbnzPassFailFlag) === (z.flag === 'Fail' ? LOOKUP.Fail : LOOKUP.Pass), r.GdbnzPassFailFlag);
  }
  return m;
}

const likeTp = (name: string, extra: Partial<RuleSpec> = {}): RuleSpec => ({ ...TP_RULE_DEFAULTS, name, ...extra });

async function createRule(
  { rulesPage, ruleDialog, scenarioState }: { rulesPage: import('@pages/index').GdbnRulesPage; ruleDialog: import('@components/index').RuleDialog; scenarioState: Map<string, unknown> },
  spec: RuleSpec,
): Promise<void> {
  guard(spec.name);
  scenarioState.set('ruleSpec', spec);
  await rulesPage.goto();
  await rulesPage.newRuleButton.click();
  await ruleDialog.waitOpen();
  await ruleDialog.fill(spec);
}

// ---------- 03 (YWPD-21271) ----------

Given(
  'the user opens a new GDBN \\/ GDBN-Z Rule for Facility {string} Work Center {string} Device {string} Test Program {string} Bin Type {string}',
  async ({ rulesPage, ruleDialog }, facility: string, wc: string, device: string, tp: string, binType: string) => {
    await rulesPage.goto();
    await rulesPage.newRuleButton.click();
    await ruleDialog.waitOpen();
    await ruleDialog.setSelection(facility, wc, device, tp);
    await ruleDialog.setBinType(binType);
  },
);

Given('the user is on the {string} tab', async ({ ruleDialog }, tab: string) => {
  await ruleDialog.openTab(tab as 'GDBN');
});

Then('the helper label {string} is displayed under {string}', async ({ ruleDialog }, label: string, section: string) => {
  expect(await ruleDialog.helperLabelUnder(section as 'Bins to Detect')).toContain(label);
});

When('the user types {string} into the Specific Bin\\(s) input of {string}', async ({ ruleDialog }, value: string, section: string) => {
  if (section === 'Bin(s) to Pass' || section === 'Bin(s) to Fail') {
    await ruleDialog.binSelectionRadio(section).check();
    await ruleDialog.typeSpecific(value);
  } else await ruleDialog.typeIntoBinSection(section as 'Bins to Detect', value);
});

Then('no validation error is shown', async ({ ruleDialog, notifications, dialogLog }) => {
  expect(dialogLog, 'native validation alerts').toEqual([]);
  expect(await ruleDialog.errorTexts()).toEqual([]);
  await expect(notifications.error).toHaveCount(0);
});

Then(/^the "(Bins to Detect|Bins to Skip)" bin tags are (?:still )?exactly "([^"]*)"$/, async ({ ruleDialog }, section: string, tags: string) => {
  expect(await ruleDialog.binTags(section as 'Bins to Detect')).toEqual(splitList(tags));
});

When('the user removes the bin tag {string} with its close \\(x) icon', async ({ ruleDialog }, tag: string) => {
  await ruleDialog.removeBinTag('Bins to Detect', tag);
});

When(
  'the user adds the predefined bin sources {string} and {string} to {string} together',
  async ({ ruleDialog }, a: string, b: string, section: string) => {
    await ruleDialog.checkPredefinedSources(section as 'Bins to Skip', [a, b]);
  },
);

Then('{string} shows both predefined bin sources {string} and {string}', async ({ ruleDialog }, section: string, a: string, b: string) => {
  const text = await ruleDialog.helperLabelUnder(section as 'Bins to Skip');
  expect(text).toContain(a);
  expect(text).toContain(b);
});

When('the user enters rule name {string} on the {string} tab', async ({ ruleDialog }, name: string, tab: string) => {
  guard(name);
  expect(tab).toBe('General');
  await ruleDialog.setName(name);
});

Then('the validation message {string} is shown', async ({ ruleDialog, notifications, dialogLog }, message: string) => {
  await expect
    .poll(async () => [...(await ruleDialog.errorTexts()), ...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 15_000 })
    .toContain(message);
});

Then('an overlap warning naming bin {string} is shown', async ({ ruleDialog, notifications, dialogLog }, bin: string) => {
  await expect
    .poll(async () => [...(await ruleDialog.errorTexts()), ...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 15_000 })
    .toMatch(new RegExp(`overlap[^|]*\\b${bin}\\b|\\b${bin}\\b[^|]*overlap`, 'i'));
});

// ---------- save / outcome ----------

When('the user clicks {string} on the Create GDBN \\/ GDBN-Z Rule window', async ({ ruleDialog }, button: string) => {
  expect(button).toBe('Save');
  await ruleDialog.save();
});

Then('the rule is not saved and the Create GDBN \\/ GDBN-Z Rule window stays open', async ({ ruleDialog, notifications }) => {
  await expect(notifications.success).toHaveCount(0, { timeout: 10_000 });
  expect(await ruleDialog.isOpen(), 'the Create GDBN / GDBN-Z Rule window is still open').toBe(true);
});

Then('GDBN_Rules has no row named {string}', async ({}, name: string) => {
  expect(ruleRows(name).length).toBe(0);
});

When('the GDBN-Z bin lookup has completed', async ({ ruleDialog }) => {
  await ruleDialog.waitForBinLookups();
});

// ---------- 04 create ----------

When('the user creates a GDBN \\/ GDBN-Z Rule with:', async ({ rulesPage, ruleDialog, scenarioState }, table: DataTable) => {
  await createRule({ rulesPage, ruleDialog, scenarioState }, specFromTable(table));
});

When(
  'the user creates a GDBN \\/ GDBN-Z Rule like {string} named {string} with {string} checked',
  async ({ rulesPage, ruleDialog, scenarioState }, like: string, name: string, option: string) => {
    expect(like).toBe('GDBN-REG-Rule-TP');
    expect(option).toBe('Apply GDBN Rule to Device Level');
    await createRule({ rulesPage, ruleDialog, scenarioState }, likeTp(name, { deviceLevel: true }));
  },
);

When(
  'the user creates a GDBN \\/ GDBN-Z Rule like {string} named {string} with filter option {string} using {string}',
  async ({ rulesPage, ruleDialog, scenarioState }, like: string, name: string, option: string, filters: string) => {
    expect(like).toBe('GDBN-REG-Rule-TP');
    const list = splitList(filters);
    await createRule(
      { rulesPage, ruleDialog, scenarioState },
      likeTp(name, {
        filterOption: option,
        grossFilter: list.find((f) => /gross/i.test(f)) ?? '',
        repeaterFilter: list.find((f) => /repeater/i.test(f)) ?? '',
      }),
    );
  },
);

When(
  'the user creates a GDBN \\/ GDBN-Z Rule like {string} named {string} with Bins to Detect {string} and Bins to Skip {string}',
  async ({ rulesPage, ruleDialog, scenarioState }, like: string, name: string, detect: string, skip: string) => {
    expect(like).toBe('GDBN-REG-Rule-TP');
    await createRule({ rulesPage, ruleDialog, scenarioState }, likeTp(name, { binsToDetect: detect, binsToSkip: skip }));
  },
);

When(
  'the user creates a GDBN \\/ GDBN-Z Rule like {string} named {string} with GDBNZ Bin Details {string}',
  async ({ rulesPage, ruleDialog, scenarioState }, like: string, name: string, bin: string) => {
    expect(like).toBe('GDBN-REG-Rule-TP');
    await createRule({ rulesPage, ruleDialog, scenarioState }, likeTp(name, { gdbnzBin: bin }));
  },
);

Then('the rule {string} appears in the GDBN \\/ GDBN-Z Rules list', async ({ rulesPage, notifications, ruleDialog }, name: string) => {
  // A successful save closes the dialog and reloads the list; a refused one leaves the dialog open with its reason.
  const closed = await ruleDialog.root
    .getByTestId('Rule_Name')
    .waitFor({ state: 'hidden', timeout: 60_000 })
    .then(() => true)
    .catch(() => false);
  if (!closed)
    throw new Error(`Create GDBN / GDBN-Z Rule stayed open after Save: ${[...(await ruleDialog.errorTexts()), ...(await notifications.texts())].join(' | ')}`);
  await expect.poll(async () => (await rulesPage.goto(), (await rulesPage.names()).includes(name)), { timeout: 60_000 }).toBe(true);
});

Then('the rules list shows the columns {string}, {string} and {string}', async ({ rulesPage }, a: string, b: string, c: string) => {
  await rulesPage.goto();
  const headers = await rulesPage.grid.headers();
  for (const h of [a, b, c]) expect(headers, `GDBN / GDBN-Z Rules grid column "${h}"`).toContain(h);
});

Then(
  /^the row "([^"]+)" shows Version "(\d+)", Modified By the logged-in user and Modified Date today$/,
  async ({ rulesPage, policiesPage, config }, name: string, version: string) => {
    const isPolicy = /Policy/.test(name);
    const pageObj = isPolicy ? policiesPage : rulesPage;
    await pageObj.goto();
    const v = await pageObj.cellByHeader(name, 'Version');
    expect(v, `"Version" column for "${name}" (absent on this build's grid)`).not.toBeNull();
    expect(v).toBe(version);
    const by = (await pageObj.cellByHeader(name, 'Modified By')) ?? '';
    const user = config.auth.roles.qa?.username ?? '';
    const display = await pageObj.loggedInDisplayName();
    expect([user.toLowerCase(), display.toLowerCase()]).toContain(by.toLowerCase());
    const date = (await pageObj.cellByHeader(name, 'Modified Date')) ?? '';
    const today = new Date();
    expect(new Date(date).toDateString(), `Modified Date "${date}"`).toBe(today.toDateString());
  },
);

Then(
  'GDBN_Rules has exactly one active row named {string} storing every value in the table above with the device-level flag off',
  async ({ scenarioState }, name: string) => {
    const rows = ruleRows(name, true);
    expect(rows.length).toBe(1);
    const spec = scenarioState.get('ruleSpec') as RuleSpec;
    expect(spec.deviceLevel).toBe(false);
    expect(storedMismatches(rows[0] as Row, spec)).toEqual([]);
  },
);

Then(
  'GDBN_Rules has exactly one active row named {string} with the device-level flag on and Device {string}',
  async ({ scenarioState }, name: string, device: string) => {
    const rows = ruleRows(name, true);
    expect(rows.length).toBe(1);
    const r = rows[0] as Row;
    expect(r.IsGDBN_Rule_Applied_ToDevie).toBe(true);
    expect(r.Device).toBe(device);
    expect(storedMismatches(r, scenarioState.get('ruleSpec') as RuleSpec)).toEqual([]);
  },
);

Then(
  'GDBN_Rules has exactly one active row named {string} with filter option {string} referencing {string}',
  async ({}, name: string, option: string, filters: string) => {
    const rows = ruleRows(name, true);
    expect(rows.length).toBe(1);
    const r = rows[0] as Row;
    expect(num(r.TypeID)).toBe(TYPE_ID[option]);
    for (const f of splitList(filters)) {
      const id = filterId(f);
      expect(id, `active GDBN_Filters row "${f}"`).toBeGreaterThan(0);
      if (/gross/i.test(f)) expect(num(r.Gross_Filter_ID)).toBe(id);
      else expect(num(r.Repeat_Filter_ID)).toBe(id);
    }
  },
);

// ---------- edit ----------

When('the user clicks {string} for the rule {string}', async ({ rulesPage, ruleDialog }, button: string, name: string) => {
  guard(name);
  expect(button).toBe('Edit');
  await rulesPage.goto();
  await rulesPage.showAll();
  await rulesPage.clickEdit(name);
  await ruleDialog.waitOpen();
});

When('the user clicks {string} for the rule {string} and opens the {string} tab', async ({ rulesPage, ruleDialog }, button: string, name: string, tab: string) => {
  guard(name);
  expect(button).toBe('Edit');
  await rulesPage.goto();
  await rulesPage.showAll();
  await rulesPage.clickEdit(name);
  await ruleDialog.waitOpen();
  await ruleDialog.openTab(tab as 'GDBN');
});

When('the user closes the rule window without saving', async ({ ruleDialog }) => {
  await ruleDialog.cancel();
});

Then('the rule {string} still shows Version {string}', async ({ rulesPage }, name: string, version: string) => {
  await rulesPage.goto();
  const v = await rulesPage.cellByHeader(name, 'Version');
  expect(v, `"Version" column for "${name}" (absent on this build's grid)`).not.toBeNull();
  expect(v).toBe(version);
});

When('the user changes the rule description to {string}', async ({ ruleDialog }, text: string) => {
  await ruleDialog.setDescription(text);
});

When('the user changes {string} to {string}', async ({ ruleDialog }, label: string, value: string) => {
  await ruleDialog.setByLabel(label, value);
});

When('the user selects the second option of {string}', async ({ ruleDialog, scenarioState }, label: string) => {
  expect(label).toBe('Match Ratio Optimization Selection');
  await ruleDialog.openTab('GDBN');
  const select = ruleDialog.field('MatchRatio_OptimizationSection');
  const second = await select.evaluate((s: HTMLSelectElement) => ({ value: s.options[1]?.value ?? '', text: s.options[1]?.text.trim() ?? '' }));
  expect(second.value, 'a second option exists').not.toBe('');
  await select.selectOption(second.value);
  scenarioState.set('matchRatioOption', second);
});


Then('a version prompt is shown for the rule {string}', async ({ notifications, dialogLog, ruleDialog }, name: string) => {
  const refused = (await ruleDialog.isOpen()) ? await ruleDialog.errorTexts() : [];
  expect(refused, `Save was refused before any version prompt for "${name}"`).toEqual([]);
  await expect
    .poll(async () => ((await notifications.versionPrompt.count()) ? 'modal' : '') + dialogLog.filter((m) => /version/i.test(m)).join('|'), {
      timeout: 20_000,
      message: `a version prompt for "${name}" (YWPD-TC-8764)`,
    })
    .not.toBe('');
});

When('the user accepts the version prompt', async ({ notifications }) => {
  const prompt = notifications.versionPrompt;
  if (await prompt.count()) await prompt.getByRole('button', { name: /^(Yes|OK|Ok|Save|Confirm)$/ }).first().click();
});

When('the user cancels the version prompt', async ({ notifications }) => {
  const prompt = notifications.versionPrompt;
  expect(await prompt.count(), 'version prompt still open').toBeGreaterThan(0);
  await prompt.getByRole('button', { name: /^(Cancel|No)$/ }).first().click();
});

When(
  'the user clicks {string} on the Create GDBN \\/ GDBN-Z Rule window and accepts any version prompt',
  async ({ ruleDialog, notifications }, button: string) => {
    expect(button).toBe('Save');
    await ruleDialog.save();
    const prompt = notifications.versionPrompt;
    await prompt.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
    if (await prompt.count()) await prompt.getByRole('button', { name: /^(Yes|OK|Ok|Save|Confirm)$/ }).first().click();
  },
);

Then(
  'the active GDBN_Rules row named {string} stores Repeater threshold {float}, GDBN-Z threshold {float}, minimum wafers {int} and description {string}',
  async ({}, name: string, rep: number, z: number, wafers: number, desc: string) => {
    await expect.poll(() => num(ruleRows(name, true)[0]?.Repeat_Threshold), { timeout: 30_000 }).toBeCloseTo(rep, 9);
    const r = ruleRows(name, true)[0] as Row;
    expect(num(r.GDBNZ_Threshold)).toBeCloseTo(z, 9);
    expect(num(r.GDBNZAfterNoofWafers)).toBe(wafers);
    expect(r.Description).toBe(desc);
  },
);

Then('GDBN_Rules has exactly one active row named {string}', async ({}, name: string) => {
  expect(ruleRows(name, true).length).toBe(1);
});

Then('the active GDBN_Rules row named {string} stores Gross threshold {float}', async ({}, name: string, value: number) => {
  await expect.poll(() => num(ruleRows(name, true)[0]?.Gross_Threshold), { timeout: 30_000 }).toBeCloseTo(value, 9);
});

// ---------- 13 / error ----------

Then('an error message containing {string} is shown', async ({ ruleDialog, notifications, dialogLog }, text: string) => {
  await expect
    .poll(async () => [...(await ruleDialog.errorTexts()), ...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 30_000 })
    .toContain(text);
});

// ---------- 16 teardown ----------

When('the user deletes each of these rules from the GDBN \\/ GDBN-Z Rules list:', async ({ rulesPage, scenarioState }, table: DataTable) => {
  const names = table.hashes().map((r) => String(r.rule));
  scenarioState.set('deletedRules', names);
  for (const name of names) {
    guard(name);
    await rulesPage.goto();
    if (!(await rulesPage.names()).includes(name)) continue; // already absent: the Then steps still check the database
    await rulesPage.clickDelete(name);
    await rulesPage.confirmIfAsked();
  }
});

Then('none of those rules appears in the GDBN \\/ GDBN-Z Rules list', async ({ rulesPage, scenarioState }) => {
  await rulesPage.goto();
  const names = await rulesPage.names();
  for (const n of scenarioState.get('deletedRules') as string[]) expect(names).not.toContain(n);
});

Then('every GDBN_Rules row with one of those names has IsActive = 0', async ({ scenarioState }) => {
  for (const n of scenarioState.get('deletedRules') as string[]) expect(ruleRows(n, true).length, n).toBe(0);
});


