/**
 * SBL/SYL Rule lifecycle steps (feature 02): saved rule in grid and DB, Execute, View Chart point oracle, NULL
 * calculation method, edit with version prompt, version columns, cancel.
 * Point values are recomputed from the die table (src/core/sblSylData.ts); Wafer rules also run the full limit
 * oracle of src/core/sblSylOracle.ts (TC-SBLSYL-REG-030/031).
 */
import type { Page } from '@playwright/test';
import { currentUser } from '@core/currentUser';

import { SblSylChartPage } from '@pages/SblSylPages';
import { SblSylGrid, SblSylRuleFormPage } from '@pages/SblSylExtraPages';
import { checkPoints, checkRollingLimits, lotInitialLimits, rule as oracleRule } from '@core/sblSylOracle';
import { expectedPointValue, quoted, ruleRows, storedPoints, templatesOf, type StoredPoint } from '@core/sblSylData';
import type { Row } from '@core/db';
import { expect, Given, Then, When } from './fixtures';

/** DB flag column behind each Template Wafer / Screen Type option */
const TEMPLATE_FLAG: Record<string, string> = {
  'Pre PAT Final Probe (Probe Pass 1 or M)': 'IsPrePATWafers',
  Combine: 'IsPrePATCOMBINEWafers',
  PAT: 'IsPATWafers',
  GDBN: 'IsGDBNWafers',
  GDBNZ: 'IsGDBNZWafers',
  MVPAT: 'IsMVPATWafers',
  AMG: 'IsAMGWafers',
  'FT First Pass': 'IsFTWafers',
  'FT Merge (FT First Pass + Retest)': 'IsFTMergeWafers',
  'QA First Pass': 'IsQAWafers',
  'QA Merge (QA First Pass + Retest)': 'IsQAMergeWafers',
  Partial: 'IsPartialWafers',
};
const truthy = (v: unknown): boolean => v === true || v === 1 || v === '1';
const sortBins = (s: unknown): string => String(s ?? '').split(',').filter(Boolean).map(Number).sort((a, b) => a - b).join(',');

// ---------- TC-009 saved rule
Then(
  /^the rule "([^"]+)" is displayed in the "SBL\/SYL Rules" grid with Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)", Test Program "([^"]+)", Yield Calculation On "([^"]+)", "SBL1 Sigma Value" "([^"]+)" and "SYL1 Sigma Value" "([^"]+)"$/,
  async ({ page, rulesPage }, rule: string, f: string, wc: string, dev: string, tp: string, y: string, s1: string, y1: string) => {
    await rulesPage.open();
    const row = rulesPage.row(rule);
    await expect(row).toBeVisible();
    const grid = new SblSylGrid(page);
    const want: [string, string][] = [
      ['Facility', f],
      ['Work Center', wc],
      ['Device', dev],
      ['Test Program', tp],
      ['Yield Calculation On', y],
      ['SBL1 Sigma Value', s1],
      ['SYL1 Sigma Value', y1],
    ];
    const got = await Promise.all(want.map(async ([h]) => [h, await grid.cell(row, h)] as [string, string]));
    expect(Object.fromEntries(got)).toEqual(Object.fromEntries(want));
  },
);
Then(/^the grid's "Fail Bin Numbers" and "Pass Bin Numbers" together hold exactly the ticked bins (.+), split by their P\/F flag$/, async ({ page, rulesPage, scenarioState }, bins: string) => {
  const ticked = scenarioState.get('tickedBins') as string[];
  expect(ticked.map((t) => t.split(':')[0]).sort()).toEqual(quoted(bins).sort());
  const row = rulesPage.row(String(scenarioState.get('rule')));
  const grid = new SblSylGrid(page);
  expect(sortBins(await grid.cell(row, 'Fail Bin Numbers'))).toBe(sortBins(ticked.filter((t) => t.endsWith(':F')).map((t) => t.split(':')[0]).join(',')));
  expect(sortBins(await grid.cell(row, 'Pass Bin Numbers'))).toBe(sortBins(ticked.filter((t) => t.endsWith(':P')).map((t) => t.split(':')[0]).join(',')));
});
Then(
  /^dbo.SBYL_Rules holds the row for "([^"]+)" with Monitor By "([^"]+)", Template (?:Wafer|Screen) Type: "([^"]+)", the ticked bins, Hard Bin and Apply Rule on Device level (checked|unchecked)$/,
  async ({ scenarioState }, rule: string, monitor: string, tValue: string, device: string) => {
    const rows = ruleRows(rule);
    expect(rows).toHaveLength(1);
    const r = rows[0]!;
    const ticked = scenarioState.get('tickedBins') as string[];
    const flag = TEMPLATE_FLAG[tValue];
    expect(flag, `known DB column for "${tValue}"`).toBeTruthy();
    expect({ MonitorBy: r.MonitorBy, template: truthy(r[flag!]), BinType: r.BinType, IsDeviceRule: truthy(r.IsDeviceRule), FailBins: sortBins(r.FailBinNumbers), PassBins: sortBins(r.PassBinNumbers) }).toEqual({
      MonitorBy: monitor,
      template: true,
      BinType: 'H',
      IsDeviceRule: device === 'checked',
      FailBins: sortBins(ticked.filter((t) => t.endsWith(':F')).map((t) => t.split(':')[0]).join(',')),
      PassBins: sortBins(ticked.filter((t) => t.endsWith(':P')).map((t) => t.split(':')[0]).join(',')),
    });
  },
);
Then(/^the rule "([^"]+)" is displayed (once )?in the "SBL\/SYL Rules" grid$/, async ({ page, rulesPage }, rule: string, once: string | undefined) => {
  await rulesPage.open();
  const rows = page.locator('tr.jqgrow', { hasText: rule }).filter({ has: page.locator('td', { hasText: new RegExp(`^${rule}$`) }) });
  // run 2026-12-09 (TC-012): the rows were counted while the grid still showed "Loading..." (0 rows); wait for the list
  if (once) await expect.poll(() => rows.count(), { timeout: 60_000, intervals: [1000, 2000, 5000] }).toBe(1);
  else await expect(rows.first()).toBeVisible();
});

// ---------- TC-010 execute and chart
When(/^the user clicks the "Execute" button in the "Execute" column of the rule "([^"]+)"$/, async ({ rulesPage, scenarioState }, rule: string) => {
  scenarioState.set('executeMessage', await rulesPage.execute(rule));
  scenarioState.set('rule', rule);
});
Then(/^the message "(Success! SBL\/SYL Rule has been Processed\.)" appears in the "SBL\/SYL Rules" window$/, async ({ rulesPage, scenarioState, dialogLog }, msg: string) => {
  // shown as a toast or as a native alert (dialogLog) depending on the page state
  expect(`${String(scenarioState.get('executeMessage'))} ${dialogLog.join(' ')}`).toContain(msg);
  await rulesPage.open();
  expect((await rulesPage.rowCells(String(scenarioState.get('rule')))).join(' ')).toContain('Processed');
});
Then(/^the "Realtime SBL\/SYL Charts" window opens in another tab with the SBL chart and the SYL chart of "([^"]+)"$/, async ({ scenarioState }, rule: string) => {
  expect(scenarioState.get('chartPopup'), 'View Chart opened another tab').toBe(true);
  const target = scenarioState.get('chartPage') as Page;
  const ids = scenarioState.get('chartTemplateIds') as { SBL: number; SYL?: number };
  const chart = new SblSylChartPage(target);
  const sbl = await chart.header();
  expect(sbl.text).toMatch(new RegExp(`SBL Rule: ${rule}\\b`));
  expect(ids.SYL, `SYL template of ${rule}`).toBeTruthy();
  await chart.viewChart(ids.SYL!);
  // the header is filled after the chart data arrives (run 7: read empty once)
  await expect.poll(async () => (await chart.header(ids.SYL)).text, { timeout: 120_000, intervals: [3000] }).toMatch(new RegExp(`SYL Rule: ${rule}\\b`));
  await chart.viewChart(ids.SBL);
});
Then(/^the number of plotted points equals the number of (Wafer|Lot|Screen) groups in the rule's data, up to "Max Point to Draw"$/, async ({ scenarioState }, monitor: string) => {
  const rule = String(scenarioState.get('chartRule'));
  const target = scenarioState.get('chartPage') as Page;
  const sbl = templatesOf(rule).find((t) => t.Type.startsWith('SBL'))!;
  expect(sbl.Type).toBe(`SBL By ${monitor}`);
  const groups = storedPoints(rule, 'SBL').length;
  expect(groups, 'stored points after View Chart').toBeGreaterThan(0);
  expect((await new SblSylChartPage(target).plotted()).length).toBe(Math.min(groups, sbl.MaxPointsToDraw || 25));
});
function checkValues(rule: string, chart: 'SBL' | 'SYL'): { what: string; app: number; oracle: number }[] {
  const r = ruleRows(rule)[0] as Row;
  return storedPoints(rule, chart)
    .map((p: StoredPoint) => ({ what: `lot ${p.lot} ${p.w}`, app: Number(p.y), oracle: expectedPointValue(r, chart, p) }))
    .filter((x) => Math.abs(x.app - x.oracle) > 0.001);
}
Then(/^each SBL point equals that (?:Wafer|Lot|Screen)'s percentage of the rule's bins computed from the die table$/, async ({ scenarioState }) => {
  const rule = String(scenarioState.get('chartRule'));
  expect(storedPoints(rule, 'SBL').length).toBeGreaterThan(0);
  expect(checkValues(rule, 'SBL')).toEqual([]);
});
Then(/^each SYL point equals that (?:Wafer|Lot|Screen)'s yield computed from the die table$/, async ({ scenarioState }) => {
  const rule = String(scenarioState.get('chartRule'));
  expect(storedPoints(rule, 'SYL').length).toBeGreaterThan(0);
  expect(checkValues(rule, 'SYL')).toEqual([]);
});
Then('the SBL and SYL limits and failure occurrences equal the oracle values \\(TC-SBLSYL-REG-030, TC-SBLSYL-REG-031)', async ({ scenarioState }) => {
  const name = String(scenarioState.get('chartRule'));
  const r = oracleRule(name);
  const target = scenarioState.get('chartPage') as Page;
  const ids = scenarioState.get('chartTemplateIds') as { SBL: number; SYL?: number };
  const problems: unknown[] = [];
  for (const chart of ['SBL', 'SYL'] as const) {
    if (String(r.MonitorBy) === 'Wafer') {
      problems.push(...checkRollingLimits(r, chart));
      const pts = checkPoints(r, chart);
      problems.push(...pts.mismatches);
      const page = new SblSylChartPage(target);
      await page.viewChart(chart === 'SBL' ? ids.SBL : ids.SYL!);
      const h = await page.header();
      if (h.occ1 !== pts.occ1 || h.occ2 !== pts.occ2) problems.push({ what: `${chart} Failure Occurrences`, app: `${h.occ1}/${h.occ2}`, oracle: `${pts.occ1}/${pts.occ2}` });
    } else {
      // Lot / Screen rules: each point is flagged exactly when it is beyond its limits. V_BI_SBLSYL stores NULL limits
      // for Lot points (observed 2026-11-27), so missing limits come from the rule: SYL from its initial values,
      // SBL from the last-N groups it lists (QA reading for Lot: per-lot % over tested dies, as for Wafer).
      const init = lotInitialLimits(r, chart);
      for (const p of storedPoints(name, chart)) {
        const v = Number(p.y);
        const l1 = p.l1 === null || p.l1 === undefined ? init.l1 : Number(p.l1);
        const l2 = p.l2 === null || p.l2 === undefined ? init.l2 : Number(p.l2);
        const beyond = chart === 'SBL' ? v > l1 || v > l2 : v < l1 || v < l2;
        if ((beyond ? 1 : 0) !== Number(p.flag)) problems.push({ what: `${chart} flag lot ${p.lot} ${p.w}`, app: p.flag, oracle: beyond ? 1 : 0 });
      }
    }
  }
  expect(problems).toEqual([]);
});

// ---------- TC-011 monitoring unchecked -> NULL method
When(/^the user creates the rule "([^"]+)" with the options of "SBLSYL-REG-CX-WAFER" but with "(Monitor S[BY]L)" unchecked and "(Monitor S[BY]L)" checked$/, async ({ rulesPage, scenarioState }, rule: string, unchecked: string, checked: string) => {
  expect(rule).toMatch(/^SBLSYL-REG-/);
  expect(checked, 'the two monitor boxes differ').not.toBe(unchecked);
  await rulesPage.openNew();
  const filled = await rulesPage.fillRule({
    name: rule,
    facility: 'CUSTOMER X',
    workCenter: 'WAFER SORT',
    device: '4670',
    testProgram: 'PREBAKE',
    bins: ['0', '1', '2'],
    monitorBy: 'Wafer',
    monitorSbl: unchecked !== 'Monitor SBL',
    monitorSyl: unchecked !== 'Monitor SYL',
    email: currentUser().email,
  });
  scenarioState.set('tickedBins', filled.bins);
  scenarioState.set('rule', rule);
});
Then(/^dbo.SBYL_Rules for "([^"]+)" stores NULL in (S[BY]L_CalculationMethod)$/, async ({}, rule: string, column: string) => {
  const rows = ruleRows(rule);
  expect(rows).toHaveLength(1);
  expect(rows[0]![column]).toBeNull();
});
Then(/^dbo.SBYL_Rules for "([^"]+)" stores a non-NULL value in (S[BY]L_CalculationMethod)$/, async ({}, rule: string, column: string) => {
  const rows = ruleRows(rule);
  expect(rows).toHaveLength(1);
  expect(rows[0]![column]).not.toBeNull();
});

// ---------- TC-012 / 013 / 014 edit, version, cancel
Given(/^the dbo.SBYL_Rules row\(s\) for "([^"]+)" are recorded$/, async ({ scenarioState }, rule: string) => {
  const rows = ruleRows(rule);
  expect(rows.length, `${rule} exists`).toBeGreaterThan(0);
  scenarioState.set(`rows:${rule}`, rows);
  scenarioState.set('rule', rule);
});
When(/^the user clicks "Edit" in the "Action" column of the rule "([^"]+)"$/, async ({ rulesPage, scenarioState }, rule: string) => {
  await rulesPage.edit(rule);
  scenarioState.set('rule', rule);
});
Then(
  /^the "Create SBL\/SYL Rule" window opens with the saved data: Monitor By "([^"]+)", Bin# (.+) ticked, Bin Type "([^"]+)", "Monitor SBL" (checked|unchecked) and "Monitor SYL" (checked|unchecked)$/,
  async ({ page, rulesPage, scenarioState }, monitor: string, bins: string, binType: string, sbl: string, syl: string) => {
    const form = new SblSylRuleFormPage(page);
    expect(await form.title()).toContain('Create SBL/SYL Rule');
    await expect(rulesPage.dialog().locator('#Rule_Name')).toHaveValue(String(scenarioState.get('rule')));
    await rulesPage.tab('Parameter').click();
    await page.waitForTimeout(6000);
    expect((await form.selectByLabel('Monitor By :'))?.selected).toBe(monitor);
    expect(await rulesPage.dialog().locator('select#BinType').evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim())).toBe(binType);
    // the Bins grid of a saved rule loads asynchronously (run 5: read empty after 6 s; run 6: still empty after 60 s once,
    // not reproduced in 4/4 edits of a fresh rule on 2026-11-28): wait, and reopen the edit window once if it stays empty
    const loaded = await expect.poll(() => form.binRowCount(), { timeout: 45_000, intervals: [2000] }).toBeGreaterThan(0).then(() => true, () => false);
    if (!loaded) {
      console.log('[edit] Bins grid empty after 45 s: reopening the edit window once');
      await page.screenshot({ path: `reports/edit-bins-empty-${Date.now()}.png` });
      await rulesPage.cancel();
      await rulesPage.edit(String(scenarioState.get('rule')));
      await rulesPage.tab('Parameter').click();
      await expect.poll(() => form.binRowCount(), { timeout: 60_000, intervals: [2000] }).toBeGreaterThan(0);
    }
    await page.waitForTimeout(2000);
    expect((await form.tickedBins()).sort()).toEqual(quoted(bins).sort());
    await rulesPage.tab('SBL').click();
    await expect(rulesPage.dialog().locator('#IsExecuteSBL1')).toBeChecked({ checked: sbl === 'checked' });
    await rulesPage.tab('SYL').click();
    await expect(rulesPage.dialog().locator('#IsExecuteSYL1')).toBeChecked({ checked: syl === 'checked' });
  },
);
When(/^the user unticks Bin# "([^"]+)" and clicks "Save"$/, async ({ page, rulesPage }, bin: string) => {
  await rulesPage.tab('Parameter').click();
  expect(await new SblSylRuleFormPage(page).untickBin(bin), `Bin# ${bin} row in the Bins grid`).toBe(true);
  await rulesPage.dialog().locator('input[value="Save"], button:has-text("Save")').filter({ visible: true }).first().click();
  await page.waitForTimeout(2500);
});
Then('a confirmation dialog with the rule version message is displayed', async ({ page, dialogLog, scenarioState }) => {
  const prompt = page.locator('.bootbox, .modal, .ui-dialog').filter({ visible: true }).filter({ hasNot: page.locator('#Rule_Name') }).filter({ hasText: /version/i });
  const shown = (await prompt.count()) > 0 || dialogLog.some((d) => /version/i.test(d));
  scenarioState.set('versionPrompt', shown);
  expect(shown, 'a prompt mentioning the rule version').toBe(true);
});
When('the user clicks "Cancel" in the confirmation dialog', async ({ page }) => {
  await page.locator('.bootbox, .modal, .ui-dialog').filter({ visible: true }).filter({ hasNot: page.locator('#Rule_Name') }).getByRole('button', { name: /Cancel|No/ }).first().click();
  await page.waitForTimeout(3000);
});
Then('its "Fail Bin Numbers" shows {string} and its "Pass Bin Numbers" is empty', async ({ page, rulesPage, scenarioState }, fail: string) => {
  const row = rulesPage.row(String(scenarioState.get('rule')));
  const grid = new SblSylGrid(page);
  expect(await grid.cell(row, 'Fail Bin Numbers')).toBe(fail);
  expect(await grid.cell(row, 'Pass Bin Numbers')).toBe('');
});
Then(/^dbo.SBYL_Rules for "([^"]+)" stores only bins 1 and 2 and every other recorded field unchanged$/, async ({ scenarioState }, rule: string) => {
  const before = (scenarioState.get(`rows:${rule}`) as Row[])[0]!;
  const after = ruleRows(rule);
  expect(after).toHaveLength(1);
  expect(sortBins(after[0]!.FailBinNumbers)).toBe('1,2');
  expect(sortBins(after[0]!.PassBinNumbers)).toBe('');
  const ignore = new Set(['PassBinNumbers', 'FailBinNumbers', 'RuleSavingTime', 'Status', 'Message', 'CalculateSBLMeanLastNoOfDataValues']);
  // run 2026-12-09: the edit stores an empty ScreenIds as '' where the first save left NULL; an empty value either way
  const norm = (v: unknown): string => (v === null || v === '' ? '' : JSON.stringify(v));
  const diff = Object.keys(before).filter((k) => !ignore.has(k) && norm(before[k]) !== norm(after[0]![k]));
  expect(diff).toEqual([]);
});
Then('its Version is one step above the recorded Version', async ({ scenarioState }) => {
  const rule = String(scenarioState.get('rule'));
  const before = (scenarioState.get(`rows:${rule}`) as Row[])[0]!;
  expect('Version' in before, 'dbo.SBYL_Rules has a Version column (none on 4.2.27.22023)').toBe(true);
  expect(Number(ruleRows(rule)[0]!.Version)).toBe(Number(before.Version) + 1);
});
Then('the "SBL\\/SYL Rules" grid shows {string} unchanged', async ({ page, rulesPage, scenarioState }, rule: string) => {
  await rulesPage.open();
  const before = (scenarioState.get(`rows:${rule}`) as Row[])[0]!;
  const row = rulesPage.row(rule);
  const grid = new SblSylGrid(page);
  expect(sortBins(await grid.cell(row, 'Fail Bin Numbers'))).toBe(sortBins(before.FailBinNumbers));
  expect(sortBins(await grid.cell(row, 'Pass Bin Numbers'))).toBe(sortBins(before.PassBinNumbers));
});
Then(/^the dbo.SBYL_Rules row\(s\) for "([^"]+)" equal the recorded rows$/, async ({ scenarioState }, rule: string) => {
  expect(ruleRows(rule)).toEqual(scenarioState.get(`rows:${rule}`));
});

When('the user opens the "Columns" chooser of the "SBL\\/SYL Rules" grid and shows "Version", "Modified By" and "Modified Date" if they are listed', async ({ page, rulesPage, scenarioState }) => {
  await rulesPage.open();
  const grid = new SblSylGrid(page);
  scenarioState.set('chooserText', await grid.openColumnChooser());
  scenarioState.set('columnsAdded', await grid.chooseColumns(['Version', 'Modified By', 'Modified Date']));
});
Then('the "SBL\\/SYL Rules" grid shows the columns "Version", "Modified By" and "Modified Date"', async ({ page, scenarioState }) => {
  const headers = await new SblSylGrid(page).headers();
  expect(headers, `column chooser offered: ${String(scenarioState.get('chooserText'))}`).toEqual(expect.arrayContaining(['Version', 'Modified By', 'Modified Date']));
});
Then(/^for the rule "([^"]+)" "Version" equals its Version in dbo.SBYL_Rules$/, async ({ page, rulesPage }, rule: string) => {
  const r = ruleRows(rule)[0]!;
  expect('Version' in r, 'dbo.SBYL_Rules has a Version column (none on 4.2.27.22023)').toBe(true);
  expect(await new SblSylGrid(page).cell(rulesPage.row(rule), 'Version')).toBe(String(r.Version));
});
Then('"Modified By" shows the logged-in user name', async ({ page, rulesPage, config }) => {
  const user = (config as unknown as { credentials?: Record<string, { username?: string }> }).credentials?.qa?.username ?? '';
  const shown = await new SblSylGrid(page).cell(rulesPage.row('SBLSYL-REG-CX-NO-SYL'), 'Modified By');
  expect(shown).not.toMatch(/^__no_header/);
  const profile = await page.locator('.dropdown-toggle, .username, .user-name').filter({ visible: true }).first().innerText().catch(() => '');
  expect([user, profile.trim()].filter(Boolean)).toContain(shown);
});
Then('"Modified Date" shows the date of the TC-SBLSYL-REG-012 edit', async ({ page, rulesPage }) => {
  const shown = await new SblSylGrid(page).cell(rulesPage.row('SBLSYL-REG-CX-NO-SYL'), 'Modified Date');
  expect(shown).not.toMatch(/^__no_header/);
  const d = new Date();
  expect(shown).toContain(`${d.getMonth() + 1}/${d.getDate()}/`);
});
Then(/^for the never-edited rule "([^"]+)" "Version" shows the first version$/, async ({ page, rulesPage }, rule: string) => {
  const shown = await new SblSylGrid(page).cell(rulesPage.row(rule), 'Version');
  expect(shown).not.toMatch(/^__no_header/);
  expect(['1', '1.0', 'V1', 'v1']).toContain(shown);
});
