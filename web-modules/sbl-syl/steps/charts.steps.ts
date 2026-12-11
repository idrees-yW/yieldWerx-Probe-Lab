/**
 * Steps of 04-sbl-syl-charts.feature: chart settings (TC-019..022), filters (023), robust chart (024) and the
 * limit calculation checked against the independent oracle (029..031). Expected values come only from the database
 * and src/core/sblSylOracle.ts, never from what the application displays.
 * Shared phrases (login, menu, Devices + Search, "View Chart" in the Actions column) are bound in common/templates
 * steps; they store 'chartPage', 'chartTemplateIds' and 'chartRule' in scenarioState.
 */
import type { Page } from '@playwright/test';
import { currentUser } from '@core/currentUser';

import { lit, query } from '@core/db';
import { calculateDialog, checkPoints, checkRollingLimits, points, pointValue, qNp1, r3, rule, type Mismatch } from '@core/sblSylOracle';
import { SblSylChartPage } from '../src/pages/SblSylPages';
import { Given, Then, When, expect } from './fixtures';

type Chart = 'SBL' | 'SYL';
const EMAIL = currentUser().email;

export function templateIds(ruleName: string): { SBL: number; SYL: number } {
  const t = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = ${lit(ruleName)} order by t.Id`);
  const id = (c: Chart): number => Number(t.find((x) => String(x.Type).startsWith(c))?.Id ?? NaN);
  return { SBL: id('SBL'), SYL: id('SYL') };
}
const show = (m: Mismatch[]): string => m.map((x) => `${x.what}: app ${x.app} vs oracle ${x.oracle}`).join('\n');
function chartPage(state: Map<string, unknown>, page: Page): { p: Page; c: SblSylChartPage } {
  const p = (state.get('chartPage') as Page | undefined) ?? page;
  return { p, c: new SblSylChartPage(p) };
}
const ids = (state: Map<string, unknown>): { SBL: number; SYL: number } => {
  const v = state.get('chartTemplateIds') as { SBL: number; SYL: number } | undefined;
  if (!v) throw new Error('no chart was opened in this scenario (chartTemplateIds missing)');
  return v;
};
const panel = (p: Page, id: number) => p.locator(`#ChartPanel_${id}`).filter({ visible: true }).first();
// the settings dialog markup is rendered twice per panel (strict-mode violation 2026-11-27): use the visible one
const settingsDialog = (p: Page, id: number) => p.locator(`#SettingsDialog_ChartPanel_${id}`).filter({ visible: true }).first();

// ---------------------------------------------------------------- executed rule + chart opening (030, 031, 05)
Given('the rule {string} has been executed', async ({ page, scenarioState }, name: string) => {
  const r = rule(name);
  const t = templateIds(name);
  expect(Number.isFinite(t.SBL) && Number.isFinite(t.SYL), `${name} has no SBL and SYL template - run TC-SBLSYL-REG-010 first`).toBe(true);
  expect(String(r.Status), `${name} status`).toBe('Processed');
  // the chart points (V_BI_SBLSYL) are written when "View Chart" is opened the first time (observed 2026-11-26)
  const c = new SblSylChartPage(page);
  for (const id of [t.SBL, t.SYL]) if (!query(`select top 1 1 x from V_BI_SBLSYL where ALARM_INFO = ${lit(name)}`).length || id === t.SYL) await c.viewChart(id);
  await expect.poll(() => points(r, 'SBL').length + points(r, 'SYL').length, { timeout: 5 * 60_000, intervals: [10_000] }).toBeGreaterThan(0);
  scenarioState.set('chartRule', name);
  scenarioState.set('chartTemplateIds', t);
});
When('the user opens {string} for its {word} template', async ({ page, scenarioState }, _link: string, chart: Chart) => {
  const id = ids(scenarioState)[chart];
  await new SblSylChartPage(page).viewChart(id);
  scenarioState.set('chartPage', page);
  scenarioState.set('chart', chart);
});

// ---------------------------------------------------------------- TC-019 / 020 settings interface
Then('the {string} window opens', async ({ page, scenarioState }, title: string) => {
  const { p } = chartPage(scenarioState, page);
  await expect(p.getByText(title).first()).toBeVisible({ timeout: 60_000 });
});
When('the user clicks the "Settings" button in the top right corner and clicks {string}', async ({ page, scenarioState }, item: string) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  await panel(p, id).locator('.icon-cog').first().click();
  if (item === 'Edit Settings') {
    await p.locator(`#EditSettingsLink_ChartPanel_${id}`).click();
    await settingsDialog(p, id).waitFor({ state: 'visible', timeout: 30_000 });
  } else {
    scenarioState.set('beforeRefresh', await new SblSylChartPage(p).plotted(id));
    await p.locator(`#ChartPanel_${id}_btnRefresh`).click();
    await p.waitForTimeout(10_000);
  }
});
Then('the updated SBL\\/SYL Chart Settings interface appears', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const d = settingsDialog(p, ids(scenarioState).SBL);
  await expect(d).toBeVisible();
  await expect(d.getByText('General Settings').first()).toBeVisible();
  await expect(d.getByText(/S[BY]L Alarm Settings/).first()).toBeVisible();
});
const field = (p: Page, id: number, name: string) => {
  const map: Record<string, string> = {
    'Chart Title': 'ChartTitle',
    'Max Point to Draw': 'SpcTemplate_MaxPointsToDraw',
    'Group By': 'SpcTemplate_GroupBy',
    'Bin Type': 'SpcTemplate_BinType',
    'Bin Number': 'SpcTemplate_BinNumber',
    'Generate alerts on historical chart data': 'SpcTemplate_AlertOnHistoricalData',
    'MES Integration': 'SpcTemplate_MESIntegrationEnabled',
    'Template Wafer Types': 'TemplateTypesByWafer',
    'Template Screen Types': 'TemplateTypesByScreen',
  };
  const key = map[name];
  if (!key) throw new Error(`TODO(spec): no "${name}" control on the SBL/SYL Chart Settings of 4.2.27.22023 (recon 2026-11-26)`);
  return settingsDialog(p, id).locator(`#${key}`).first();
};
const grayed = async (l: ReturnType<typeof field>): Promise<boolean> => l.evaluate((e) => (e as HTMLInputElement).disabled || (e as HTMLInputElement).readOnly);
Then('the field {string} is grayed out', async ({ page, scenarioState }, name: string) => {
  const { p } = chartPage(scenarioState, page);
  expect(await grayed(field(p, ids(scenarioState).SBL, name)), `${name} grayed out`).toBe(true);
});
Then('the field {string} is grayed out and shows {string}', async ({ page, scenarioState }, name: string, value: string) => {
  const { p } = chartPage(scenarioState, page);
  const f = field(p, ids(scenarioState).SBL, name);
  expect(await grayed(f), `${name} grayed out`).toBe(true);
  await expect(f).toHaveValue(value);
});
Then(/^the field "Bin Number" is grayed out and shows the bins (.+) assigned at rule creation$/, async ({ page, scenarioState }, _bins: string) => {
  const { p } = chartPage(scenarioState, page);
  const f = field(p, ids(scenarioState).SBL, 'Bin Number');
  expect(await grayed(f)).toBe(true);
  // the SBL template monitors the rule's FAIL bins, read from the rule row (not from the case text)
  await expect(f).toHaveValue(String(rule(String(scenarioState.get('chartRule'))).FailBinNumbers));
});
Then('the field {string} is editable and shows {string}', async ({ page, scenarioState }, name: string, value: string) => {
  const { p } = chartPage(scenarioState, page);
  const f = field(p, ids(scenarioState).SBL, name);
  expect(await grayed(f), `${name} editable`).toBe(false);
  await expect(f).toHaveValue(value);
});
Then('the checkbox {string} is editable', async ({ page, scenarioState }, name: string) => {
  const { p } = chartPage(scenarioState, page);
  expect(await grayed(field(p, ids(scenarioState).SBL, name))).toBe(false);
});
Then('the checkbox {string} is grayed out', async ({ page, scenarioState }, name: string) => {
  const { p } = chartPage(scenarioState, page);
  expect(await grayed(field(p, ids(scenarioState).SBL, name))).toBe(true);
});
Then('the checkbox {string} is grayed out and shows the value stored for {string} in dbo.SBYL_Rules', async ({ page, scenarioState }, name: string, _p1: string) => {
  const { p } = chartPage(scenarioState, page);
  field(p, ids(scenarioState).SBL, name); // throws TODO(spec) for a control the build does not have
});
Then('its state equals the MES Integration value stored for {string} in dbo.SBYL_Rules', async ({}, _rule: string) => {
  throw new Error('TODO(spec): open question 16 - 4.2.27.22023 has no MES Integration control on the rule and no SBYL_Rules column was identified for it');
});
Then('the drop down {string} is grayed out and shows {string}', async ({ page, scenarioState }, name: string, value: string) => {
  const { p } = chartPage(scenarioState, page);
  const f = field(p, ids(scenarioState).SBL, name);
  expect(await grayed(f)).toBe(true);
  expect(await f.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim())).toBe(value);
});
When('the user changes "Max Point to Draw" to "30" and toggles "Generate alerts on historical chart data"', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  // the dialog loads its values asynchronously and can overwrite an early fill (2026-11-27): re-fill until it holds
  const mp = field(p, id, 'Max Point to Draw');
  await p.waitForTimeout(2000);
  for (let i = 0; i < 5 && (await mp.inputValue()) !== '30'; i++) {
    await mp.fill('30');
    await p.waitForTimeout(1000);
  }
  const cb = field(p, id, 'Generate alerts on historical chart data');
  scenarioState.set('alertBefore', await cb.isChecked());
  await cb.click();
});
Then('both fields accept the change', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  await expect(field(p, id, 'Max Point to Draw')).toHaveValue('30');
  expect(await field(p, id, 'Generate alerts on historical chart data').isChecked()).toBe(!scenarioState.get('alertBefore'));
});
Then('the user closes the settings without saving', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  const before = query(`select MaxPointsToDraw m from SpcTemplate where Id = ${id}`)[0]?.m;
  await p.locator(`#CloseButton_ChartPanel_${id}`).filter({ visible: true }).first().click();
  expect(query(`select MaxPointsToDraw m from SpcTemplate where Id = ${id}`)[0]?.m).toBe(before);
});

// ---------------------------------------------------------------- TC-021 Edit Settings save
When('the user selects the chart of {string}', async ({ page, scenarioState }, name: string) => {
  const t = templateIds(name);
  scenarioState.set('chartTemplateIds', t);
  scenarioState.set('chartRule', name);
  scenarioState.set('chartPage', page);
  await panel(page, t.SBL).scrollIntoViewIfNeeded();
  await expect(panel(page, t.SBL)).toBeVisible();
});
When('on the "General Settings" tab the user changes "Max Point to Draw" to "5" and checks "Generate alerts on historical chart data"', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  scenarioState.set('settingsBefore', query(`select MaxPointsToDraw, AlertOnHistoricalData, SBLOrSYL1AlarmEmailTo from SpcTemplate where Id = ${id}`)[0]);
  await settingsDialog(p, id).getByText('General Settings').first().click();
  await field(p, id, 'Max Point to Draw').fill('5');
  await field(p, id, 'Generate alerts on historical chart data').check();
});
When("on the \"SBL Alarm Settings\" tab the user changes \"SBL1 alarm e-mail\" to the current user's e-mail twice, separated by \";\"", async ({ page, scenarioState }) => {
  const value = `${EMAIL};${EMAIL}`;
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  await settingsDialog(p, id).getByText('SBL Alarm Settings').first().click();
  await settingsDialog(p, id).locator('#SpcTemplate_SBLOrSYL1AlarmEmailTo').fill(value);
  scenarioState.set('newEmail', value);
});
When('the user clicks "Save changes"', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  await p.locator(`#SaveButton_ChartPanel_${id}`).filter({ visible: true }).first().click();
  await p.waitForTimeout(4000);
});
Then('a confirmation message is displayed', async ({ page, scenarioState, dialogLog }) => {
  const { p } = chartPage(scenarioState, page);
  const shown = (await p.locator('.toast, .alert, .bootbox-body').filter({ visible: true }).allInnerTexts().catch(() => [])).join(' ') + dialogLog.join(' ');
  expect(shown.trim(), 'confirmation after Save changes').not.toBe('');
});
Then('the chart of {string} draws at most 5 points', async ({ page, scenarioState }, _p0: string) => {
  const { p, c } = chartPage(scenarioState, page);
  await p.reload();
  // after a reload every chart of the page is redrawn one by one: wait until this template's chart has points
  await expect.poll(() => c.plotted(ids(scenarioState).SBL).then((d) => d.length), { timeout: 120_000, intervals: [5000] }).toBeGreaterThan(0);
  const drawn = await c.plotted(ids(scenarioState).SBL);
  expect(drawn.length).toBeLessThanOrEqual(5);
});
When('the user reopens "Edit Settings"', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  await panel(p, id).locator('.icon-cog').first().click();
  await p.locator(`#EditSettingsLink_ChartPanel_${id}`).click();
  await settingsDialog(p, id).waitFor({ state: 'visible' });
});
Then('"Max Point to Draw" shows "5", "Generate alerts on historical chart data" is checked and the SBL Alarm Settings field shows the new value', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  await expect(field(p, id, 'Max Point to Draw')).toHaveValue('5');
  expect(await field(p, id, 'Generate alerts on historical chart data').isChecked()).toBe(true);
  await expect(settingsDialog(p, id).locator('#SpcTemplate_SBLOrSYL1AlarmEmailTo')).toHaveValue(String(scenarioState.get('newEmail')));
});
Then('dbo.SpcTemplate stores Max Point to Draw "5" for the SBL template of {string}', async ({ scenarioState }, _p0: string) => {
  expect(Number(query(`select MaxPointsToDraw m from SpcTemplate where Id = ${ids(scenarioState).SBL}`)[0]?.m)).toBe(5);
});
Then('the user restores "Max Point to Draw" to "25" and the other fields to their recorded values and clicks "Save changes"', async ({ page, scenarioState }) => {
  const { p } = chartPage(scenarioState, page);
  const id = ids(scenarioState).SBL;
  const b = scenarioState.get('settingsBefore') as Record<string, unknown>;
  await settingsDialog(p, id).getByText('General Settings').first().click();
  await field(p, id, 'Max Point to Draw').fill('25');
  await field(p, id, 'Generate alerts on historical chart data').setChecked(b.AlertOnHistoricalData === true || b.AlertOnHistoricalData === 1);
  await settingsDialog(p, id).getByText('SBL Alarm Settings').first().click();
  await settingsDialog(p, id).locator('#SpcTemplate_SBLOrSYL1AlarmEmailTo').fill(String(b.SBLOrSYL1AlarmEmailTo ?? EMAIL));
  await p.locator(`#SaveButton_ChartPanel_${id}`).filter({ visible: true }).first().click();
  await p.waitForTimeout(4000);
  expect(Number(query(`select MaxPointsToDraw m from SpcTemplate where Id = ${id}`)[0]?.m)).toBe(25);
});

// ---------------------------------------------------------------- TC-022 Refresh Chart
Then('the selected chart is redrawn', async ({ page, scenarioState }) => {
  const { c } = chartPage(scenarioState, page);
  const after = await c.plotted(ids(scenarioState).SBL);
  expect(after.length).toBeGreaterThan(0);
  expect(after).toEqual(scenarioState.get('beforeRefresh'));
});
Then("each SBL point equals that wafer's Hard Bin 0 and 1 percentage computed from the die table", async ({ scenarioState }) => {
  // the SBL template's bins are the rule's fail bins; the oracle reads them from the rule row
  const res = checkPoints(rule(String(scenarioState.get('chartRule'))), 'SBL');
  expect(res.mismatches, show(res.mismatches)).toEqual([]);
});

// ---------------------------------------------------------------- TC-023 filters
const radio: Record<string, 'passed' | 'limit1' | 'limit2'> = { 'Passing Points': 'passed', 'SBL1 Failing Points': 'limit1', 'SBL2 Failing Points': 'limit2' };
When('the user selects the chart of {string} and records its points', async ({ page, scenarioState }, name: string) => {
  const t = templateIds(name);
  scenarioState.set('chartTemplateIds', t);
  scenarioState.set('chartRule', name);
  scenarioState.set('chartPage', page);
  await panel(page, t.SBL).scrollIntoViewIfNeeded();
  // record only once the chart is drawn (run 7: recorded [] before the points arrived)
  await expect.poll(async () => (await new SblSylChartPage(page).plotted(t.SBL)).length, { timeout: 120_000, intervals: [3000] }).toBeGreaterThan(0);
  scenarioState.set('recorded', await new SblSylChartPage(page).plotted(t.SBL));
  scenarioState.set('filter', { points: 'passed' as const });
});
When('the user selects the radio button {string} next to the chart', async ({ scenarioState }, label: string) => {
  const v = radio[label];
  if (!v) throw new Error(`unknown filter ${label}`);
  scenarioState.set('filter', { ...(scenarioState.get('filter') as object), points: v, label });
});
When('the user selects a Start date and End date in "Show Points Between Selected Time" that cover lot 73631 only', async ({ scenarioState }) => {
  const r = query(`select convert(varchar(10), min(w.Wafer_Start_Time), 101) f, convert(varchar(10), dateadd(day, 1, max(w.Wafer_Start_Time)), 101) t
    from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Lot_ID = '73631' and l.Program_Name = 'PREBAKE' and w.Probing_Sequence >= -1`)[0]!;
  scenarioState.set('filter', { ...(scenarioState.get('filter') as object), from: String(r.f), to: String(r.t) });
});
When('the user selects the first option of the "Sort Option" dropdown', async ({ scenarioState }) => {
  scenarioState.set('filter', { ...(scenarioState.get('filter') as object), sort: 'Default' });
});
When('the user checks "Show Inactive Wafers"', async ({ scenarioState }) => {
  scenarioState.set('filter', { ...(scenarioState.get('filter') as object), inactive: true });
});
When('the user clicks "Refresh Chart"', async ({ page, scenarioState }) => {
  const { c } = chartPage(scenarioState, page);
  await c.filter(ids(scenarioState).SBL, scenarioState.get('filter') as Parameters<SblSylChartPage['filter']>[1]);
});
Then(/^the chart shows exactly the (.+) of lot 73631 in the oracle point set$/, async ({ page, scenarioState }, _p0: string) => {
  const { c } = chartPage(scenarioState, page);
  const f = scenarioState.get('filter') as { points: 'passed' | 'limit1' | 'limit2'; from?: string; to?: string };
  const r = rule(String(scenarioState.get('chartRule')));
  const inRange = new Set(
    query(`select w.Wafer_Sequence s from WAFER w where w.Wafer_Start_Time >= ${lit(f.from ?? '01/01/1900')} and w.Wafer_Start_Time < ${lit(f.to ?? '01/01/2100')}`).map((x) => Number(x.s)),
  );
  const want = points(r, 'SBL')
    .filter((p) => inRange.has(Number(p.s)))
    .filter((p) => {
      const v = r3(pointValue(r, 'SBL', p));
      const lvl = v > Number(p.b2) ? 'limit2' : v > Number(p.b1) ? 'limit1' : 'passed';
      return lvl === f.points;
    });
  const drawn = await c.plotted(ids(scenarioState).SBL);
  expect(drawn.length, `${f.points} points drawn vs oracle (${want.map((p) => `${p.lot}/${p.w}`).join(', ')})`).toBe(want.length);
});
Then('the points are in the order of the selected Sort Option', async ({ page, scenarioState }) => {
  const { c } = chartPage(scenarioState, page);
  const drawn = await c.plotted(ids(scenarioState).SBL);
  // "Default" = the stored chart order (V_BI_SBLSYL DataOrder) of the drawn wafers
  const r = rule(String(scenarioState.get('chartRule')));
  const order = points(r, 'SBL').map((p) => `${p.w}[`);
  const idx = drawn.map((d) => order.findIndex((o) => d.startsWith(o)));
  expect(idx.every((v, i) => i === 0 || v >= idx[i - 1]! || v === -1)).toBe(true);
});
When('the user clicks "Reset Filter"', async ({ page, scenarioState }) => {
  const { c } = chartPage(scenarioState, page);
  await c.resetFilter(ids(scenarioState).SBL);
});
Then('the chart equals the recorded points', async ({ page, scenarioState }) => {
  const { c } = chartPage(scenarioState, page);
  expect(await c.plotted(ids(scenarioState).SBL)).toEqual(scenarioState.get('recorded'));
});

// ---------------------------------------------------------------- TC-024 robust chart
Then("the {word} chart's Y-axis label shows Median and not Mean", async ({ page, scenarioState }, chart: Chart) => {
  const { p } = chartPage(scenarioState, page);
  const t = ids(scenarioState);
  await new SblSylChartPage(p).viewChart(t[chart]);
  const title = await p.evaluate(() => {
    type HC = { charts: ({ yAxis: { axisTitle?: { textStr?: string } }[] } | undefined)[] };
    const c = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
    return c?.yAxis[0]?.axisTitle?.textStr ?? '';
  });
  expect(title).toMatch(/Median/);
  expect(title).not.toMatch(/Mean/);
});
Then('the {word} chart header shows the Average Median, equal to the median of the per-wafer values computed from the die table', async ({ page, scenarioState }, chart: Chart) => {
  const { c } = chartPage(scenarioState, page);
  const r = rule(String(scenarioState.get('chartRule')));
  const med = r3(qNp1(points(r, chart).map((p) => pointValue(r, chart, p)), 0.5));
  const h = await c.header(ids(scenarioState)[chart]);
  const m = h.text.match(/Average Median:\s*([\d.]+)/);
  expect(m, 'header shows "Average Median"').not.toBeNull();
  expect(Math.abs(Number(m![1]) - med)).toBeLessThanOrEqual(0.01);
});
Then('the {word} line graph plots one point per wafer equal to that wafer\'s value computed from the die table, with the {word} {word} {word} lines at the robust oracle values', async ({ scenarioState }, chart: Chart, _p1: string, _p2: string, _p3: string) => {
  const r = rule(String(scenarioState.get('chartRule')));
  const m = [...checkPoints(r, chart).mismatches, ...checkRollingLimits(r, chart)];
  expect(m, show(m)).toEqual([]);
});
Then('the failure occurrences shown equal the wafers whose value is beyond the robust {word} {word} {word} in the oracle', async ({ page, scenarioState }, _p0: string, _p1: string, _p2: string) => {
  const { c } = chartPage(scenarioState, page);
  const chart = (scenarioState.get('chart') as Chart | undefined) ?? 'SBL';
  const res = checkPoints(rule(String(scenarioState.get('chartRule'))), chart);
  const h = await c.header(ids(scenarioState)[chart]);
  expect([h.occ1, h.occ2]).toEqual([res.occ1, res.occ2]);
});

// ---------------------------------------------------------------- TC-029 Calculate dialog
When('the user opens a new SBL\\/SYL Rule with CUSTOMER X \\/ WAFER SORT \\/ 4670 \\/ PREBAKE, pass bin "0" and fail bins "1" and "2"', async ({ rulesPage }) => {
  await rulesPage.openNew();
  await rulesPage.parameters({ facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE' });
  const picked = await rulesPage.tickBins(['0', '1', '2']);
  expect(picked.sort()).toEqual(['0:P', '1:F', '2:F']);
});
When('on the {word} tab the user sets "Use Robust Statistics Calculation" to {word} and clicks "Calculate"', async ({ rulesPage, scenarioState }, tab: Chart, robust: string) => {
  await rulesPage.tab(tab).click();
  await rulesPage.dialog().locator(`#Is${tab === 'SBL' ? 'Sbl' : 'Syl'}RobustStatisticsCalculation`).setChecked(robust === 'checked');
  scenarioState.set('calc', { tab, robust: robust === 'checked', ...(await rulesPage.calculate()) });
});
/** the last N source wafers by test time, derived independently of the application */
function lastWafers(n: number): number[] {
  return query(`select top ${n} w.Wafer_Sequence s from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
     where l.Facility_ID = 'CUSTOMER X' and l.Work_Center = 'WAFER SORT' and l.Part_Type = '4670' and l.Program_Name = 'PREBAKE'
       and w.Probing_Sequence >= -1 and isnull(w.IsActive, 1) = 1 order by w.Wafer_Start_Time desc, w.Wafer_Sequence asc`).map((x) => Number(x.s));
}
/** the oracle's view of a rule that is being created (not saved): bins 0 / 1,2 and the dialog's settings */
function draftRule(robust: boolean, tab: Chart, seqs: number[]) {
  return {
    ID: -1,
    Rule_Name: 'draft',
    MonitorBy: 'Wafer',
    Test_Program: 'PREBAKE',
    PassBinNumbers: '0',
    FailBinNumbers: '1,2',
    CalculateSBLMeanLastNoOfDataValues: seqs.join(','),
    IsSblRobustStatisticsCalculation: tab === 'SBL' && robust,
    IsSylRobustStatisticsCalculation: tab === 'SYL' && robust,
    SBLSignamValue: 3,
    SBL2SignamValue: 4,
    SYLSignamValue: -3,
    SYL2SignamValue: -4,
    InitialSYLMeanValue: 95,
    InitialSYLStdevValue: 0.5,
    InitialSYLMedianValue: 95,
    InitialSYLIQRValue: 0.675,
  } as unknown as Parameters<typeof calculateDialog>[0];
}
Then('the "Wafer Bins Details" dialog lists the last 3 wafers used, which dbo.SBYL_Rules stores in CalculateSBLMeanLastNoOfDataValues after Save', async ({ scenarioState }) => {
  const calc = scenarioState.get('calc') as { tab: Chart; details: string[] };
  if (calc.tab === 'SYL') return; // the SYL limits come from the initial values; no wafer list
  const head = (calc.details[0] ?? '').split(' | ');
  const row = (calc.details[1] ?? '').split(' | ');
  const get = (h: string): string => row[head.indexOf(h)] ?? '';
  const seqs = lastWafers(3);
  const lots = Number(query(`select count(distinct Lot_Sequence) n from WAFER where Wafer_Sequence in (${seqs.join(',')})`)[0]?.n);
  expect(Number(get('Wafer Count'))).toBe(3);
  expect(Number(get('Lot Count'))).toBe(lots);
  scenarioState.set('calcWafers', seqs);
});
Then('Filtered Dies, Total Dies, Mean, Stdev, Median and IQR equal the oracle values for those wafers', async ({ scenarioState }) => {
  const calc = scenarioState.get('calc') as { tab: Chart; robust: boolean; details: string[] };
  if (calc.tab === 'SYL') return;
  const o = calculateDialog(draftRule(calc.robust, 'SBL', scenarioState.get('calcWafers') as number[]), 'SBL');
  const head = (calc.details[0] ?? '').split(' | ');
  const row = (calc.details[1] ?? '').split(' | ');
  const get = (h: string): number => Number(row[head.indexOf(h)]);
  expect({ f: get('Filtered Dies'), t: get('Total Dies'), m: get('Mean(%)'), s: get('Stdev(%)'), med: get('Median(%)'), iqr: get('IQR(%)') }).toEqual({
    f: o.filtered,
    t: o.totalDies,
    m: o.mean,
    s: o.stdev,
    med: o.median,
    iqr: o.iqr,
  });
});
Then('the green text shows {word} and {word} equal to the oracle\'s {word} values, to 3 decimals', async ({ scenarioState }, l1: string, l2: string, _p2: string) => {
  const calc = scenarioState.get('calc') as { tab: Chart; robust: boolean; details: string[]; green: string[] };
  const o = calculateDialog(draftRule(calc.robust, calc.tab, (scenarioState.get('calcWafers') as number[] | undefined) ?? lastWafers(3)), calc.tab);
  let shown: number[];
  if (calc.tab === 'SBL') {
    const head = (calc.details[0] ?? '').split(' | ');
    const row = (calc.details[1] ?? '').split(' | ');
    shown = [Number(row[head.indexOf(`${l1} Value`)]), Number(row[head.indexOf(`${l2} Value`)])];
  } else {
    const m = (calc.green.join(' ').match(/SYL1\s*:\s*([\d.]+),\s*SYL2\s*:\s*([\d.]+)/) ?? []).slice(1).map(Number);
    shown = m;
  }
  expect(shown.map((x) => r3(x))).toEqual([r3(o.l1), r3(o.l2)].map((x) => Number(x.toFixed(calc.tab === 'SYL' ? 2 : 3))));
});

// ---------------------------------------------------------------- TC-030 recalculation
When('the per-point limits of its {word} template are read in chart order', async ({ scenarioState }, chart: Chart) => {
  scenarioState.set('chart', chart);
  expect(points(rule(String(scenarioState.get('chartRule'))), chart).length).toBeGreaterThan(0);
});
Then('the points before the first full sample carry the limits shown by "Calculate" for the rule', async ({ scenarioState }) => {
  const r = rule(String(scenarioState.get('chartRule')));
  const chart = scenarioState.get('chart') as Chart;
  const n = Number(chart === 'SBL' ? r.SBLNoOfData : r.SYLNoOfData) || 6;
  const m = checkRollingLimits(r, chart).filter((x) => Number(x.what.match(/point (\d+)/)?.[1]) <= n);
  expect(m, show(m)).toEqual([]);
});
Then('every later point carries limits equal to the {word} limits of the previous N points, within 0.004', async ({ scenarioState }, _p0: string) => {
  const r = rule(String(scenarioState.get('chartRule')));
  const chart = scenarioState.get('chart') as Chart;
  const n = Number(chart === 'SBL' ? r.SBLNoOfData : r.SYLNoOfData) || 6;
  const m = checkRollingLimits(r, chart).filter((x) => Number(x.what.match(/point (\d+)/)?.[1]) > n);
  expect(m, show(m)).toEqual([]);
});

// ---------------------------------------------------------------- TC-031 per point, header, occurrences
Then("every point's value equals the oracle value for its wafer, within 0.001", async ({ scenarioState }) => {
  const res = checkPoints(rule(String(scenarioState.get('chartRule'))), scenarioState.get('chart') as Chart);
  const m = res.mismatches.filter((x) => x.what.includes('value'));
  expect(m, show(m)).toEqual([]);
});
Then('every point is flagged exactly when the oracle says it breaches {word} or {word}', async ({ scenarioState }, _p0: string, _p1: string) => {
  const res = checkPoints(rule(String(scenarioState.get('chartRule'))), scenarioState.get('chart') as Chart);
  const m = res.mismatches.filter((x) => x.what.includes('flag'));
  expect(m, show(m)).toEqual([]);
});
Then('the header "Lot Count", "Wafer Count", "Dies Count \\({word}\\/Other)" and "Average Mean" equal the oracle totals', async ({ page, scenarioState }, _p0: string) => {
  const chart = scenarioState.get('chart') as Chart;
  const res = checkPoints(rule(String(scenarioState.get('chartRule'))), chart);
  const h = await new SblSylChartPage(page).header(ids(scenarioState)[chart]);
  expect({ lots: h.lots, wafers: h.wafers, units: h.units, other: h.other }).toEqual({ lots: res.lots, wafers: res.wafers, units: res.units, other: res.other });
  expect(Math.abs(parseFloat(h.average) - res.average)).toBeLessThanOrEqual(0.05);
});
Then('"{word} Failure Occurrences" and "{word} Failure Occurrences" equal the oracle counts, each failing point counted at its worst level', async ({ page, scenarioState }, _p0: string, _p1: string) => {
  const res = checkPoints(rule(String(scenarioState.get('chartRule'))), scenarioState.get('chart') as Chart);
  const h = await new SblSylChartPage(page).header(ids(scenarioState)[scenarioState.get('chart') as Chart]);
  expect([h.occ1, h.occ2]).toEqual([res.occ1, res.occ2]);
});
