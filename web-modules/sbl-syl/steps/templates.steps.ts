/**
 * SBL/SYL Template window steps (feature 03) and the two template steps shared with features 02, 04 and 05:
 *   the user selects Devices {string} and clicks "Search"      (Template page and Dashboard; Dashboard From Date
 *                                                                01/01/2022 because its counts filter on the wafers'
 *                                                                TEST date, 2022 for the CUSTOMER X files)
 *   the user clicks "View Chart" in the "Actions" column of {string}
 *     -> scenarioState 'chartPage' (Page showing the chart), 'chartTemplateIds' {SBL, SYL}, 'chartRule'
 */
import type { Page } from '@playwright/test';

import { SblSylChartPage } from '@pages/SblSylPages';
import { SblSylGrid, SblSylTemplateExtras } from '@pages/SblSylExtraPages';
import { query, lit } from '@core/db';
import { quoted, ruleRows, templateIdsForDevice, templatesOf, today, webLogSince, webLogSize } from '@core/sblSylData';
import { expect, Then, When } from './fixtures';

async function searchDevices(page: Page, devices: string[], deps: { templatePage: import('@pages/SblSylPages').SblSylTemplatePage; dashboardPage: import('@pages/SblSylPages').SblSylDashboardPage }, scenarioState: Map<string, unknown>): Promise<void> {
  scenarioState.set('webLogOffset', webLogSize());
  scenarioState.set('devices', devices);
  if (page.url().includes('IndexSbyl')) {
    await deps.dashboardPage.criteria(devices, '01/01/2022');
    await deps.dashboardPage.search();
  } else {
    const chosen = await deps.templatePage.selectDevices(devices);
    expect(chosen.sort()).toEqual([...devices].sort());
    await deps.templatePage.search();
  }
}

When(/^the user selects Devices ((?:"[^"]+"(?: and )?)+) and clicks "Search"$/, async ({ page, templatePage, dashboardPage, scenarioState }, list: string) => {
  await searchDevices(page, quoted(list), { templatePage, dashboardPage }, scenarioState);
});

/** opens the chart of the rule's SBL template from the grid; falls back to the link's URL in the same tab */
async function openRuleChart(page: Page, rule: string, scenarioState: Map<string, unknown>): Promise<{ target: Page; popup: boolean }> {
  const t = templatesOf(rule);
  const sbl = t.find((x) => x.Type.startsWith('SBL'));
  const syl = t.find((x) => x.Type.startsWith('SYL'));
  expect(sbl, `the SBL template of ${rule} in SpcTemplate`).toBeTruthy();
  const grid = new SblSylGrid(page);
  const row = grid.rowsWithIds([sbl!.Id]).first();
  let res: { target: Page; popup: boolean };
  if (await row.isVisible().catch(() => false)) res = await new SblSylTemplateExtras(page).viewChart(row);
  else {
    await new SblSylChartPage(page).viewChart(sbl!.Id);
    res = { target: page, popup: false };
  }
  scenarioState.set('chartPage', res.target);
  scenarioState.set('chartPopup', res.popup);
  scenarioState.set('chartTemplateIds', { SBL: sbl!.Id, SYL: syl?.Id });
  scenarioState.set('chartRule', rule);
  return res;
}
When('the user clicks "View Chart" in the "Actions" column of {string}', async ({ page, scenarioState }, rule: string) => {
  await openRuleChart(page, rule, scenarioState);
});
When('the user clicks the "View Chart" hyperlink in the "Actions" column of the rule {string}', async ({ page, scenarioState }, rule: string) => {
  await openRuleChart(page, rule, scenarioState);
});

// ---------- TC-015 filters
When('the user clicks the "Devices:" field and selects {string}', async ({ templatePage, scenarioState }, device: string) => {
  const chosen = await templatePage.selectDevices([device]);
  expect(chosen).toEqual([device]);
  scenarioState.set('devices', [device]);
});
When('the user sets "From Date:" to a date in {string} and "To Date:" to today', async ({ page }, year: string) => {
  const ex = new SblSylTemplateExtras(page);
  expect(await ex.setDate('FromDate', `01/01/${year}`)).toBe(`01/01/${year}`);
  expect(await ex.setDate('ToDate', today())).toBe(today());
});
Then('the templates listed in the "SBL\\/SYL Templates" table are exactly the executed rules for Device {string} in dbo.SBYL_Rules, including {string} and {string}', async ({ page, scenarioState }, device: string, r1: string, r2: string) => {
  const want = templateIdsForDevice(device).sort((a, b) => a - b);
  // the grid fills asynchronously after Search (run 7: read empty once): wait until it lists rows
  await expect.poll(async () => (await new SblSylGrid(page).ids()).length, { timeout: 120_000, intervals: [3000] }).toBeGreaterThan(0);
  const shown = (await new SblSylGrid(page).ids()).sort((a, b) => a - b);
  expect(shown).toEqual(want);
  for (const r of [r1, r2]) for (const t of templatesOf(r)) expect(shown, `template ${t.Id} of ${r}`).toContain(t.Id);
  scenarioState.set('listedIds', shown);
});
Then('no template of another device is listed', async ({ page, scenarioState }) => {
  const devices = scenarioState.get('devices') as string[];
  const grid = new SblSylGrid(page);
  const rows = page.locator('tr.jqgrow');
  const k = await rows.count();
  for (let i = 0; i < k; i++) expect(devices).toContain(await grid.cell(rows.nth(i), 'Device'));
});
Then('no error message is shown and the web app log written during the search contains no exception', async ({ page, scenarioState }) => {
  expect(await new SblSylTemplateExtras(page).errorMessages()).toEqual([]);
  const offset = Number(scenarioState.get('webLogOffset') ?? -1);
  expect(offset, 'yw_web.log exists (C:\\YieldWerxLogs)').toBeGreaterThanOrEqual(0);
  const written = webLogSince(offset);
  expect(written.split(/\r?\n/).filter((l) => /exception/i.test(l))).toEqual([]);
});
When('the user types {string} into the "Devices:" field instead of selecting it and clicks "Search"', async ({ page, templatePage }, device: string) => {
  await templatePage.selectDevices([]);
  await new SblSylTemplateExtras(page).typeDevice(device);
  await templatePage.search();
});
Then('the same templates are listed', async ({ page, scenarioState }) => {
  expect((await new SblSylGrid(page).ids()).sort((a, b) => a - b)).toEqual(scenarioState.get('listedIds'));
});
Then('the "Devices:", "From Date:" and "To Date:" fields are empty', async ({ page }) => {
  const v = await new SblSylTemplateExtras(page).filterValues();
  expect(v.devices).toEqual([]);
  expect(v.chips).toEqual([]);
  expect(v.from).toBe('');
  expect(v.to).toBe('');
});

// ---------- TC-016 / 017 / 018 / 010 template table
Then(/^the "SBL\/SYL Templates" table lists (?:a template for the rule )?"([^"]+)"$/, async ({ page }, rule: string) => {
  const ids = templatesOf(rule).map((t) => t.Id);
  expect(ids.length, `templates of ${rule} in SpcTemplate`).toBeGreaterThan(0);
  const shown = new Set(await new SblSylGrid(page).ids());
  expect(ids.filter((i) => !shown.has(i)), `templates of ${rule} missing from the table`).toEqual([]);
});
Then(/^its "Work Center" column shows "([^"]+)", the Work Center stored for the rule in dbo.SBYL_Rules$/, async ({ page }, wc: string) => {
  const rule = 'SBLSYL-REG-FT-SCREEN';
  expect(String(ruleRows(rule)[0]?.Work_Center)).toBe(wc);
  const grid = new SblSylGrid(page);
  const rows = grid.rowsWithIds(templatesOf(rule).map((t) => t.Id));
  for (let i = 0; i < (await rows.count()); i++) expect(await grid.cell(rows.nth(i), 'Work Center')).toBe(wc);
});
Then(/^its "Monitoring Wafer \| Screen OR Lot" column shows "([^"]+)"$/, async ({ page }, v: string) => {
  const grid = new SblSylGrid(page);
  const rows = grid.rowsWithIds(templatesOf('SBLSYL-REG-FT-SCREEN').map((t) => t.Id));
  const k = await rows.count();
  expect(k).toBeGreaterThan(0);
  for (let i = 0; i < k; i++) expect(await grid.cell(rows.nth(i), 'Monitoring Wafer | Screen OR Lot')).toBe(v);
});
Then('a new window opens showing the "Realtime SBL\\/SYL Charts" of {string}', async ({ scenarioState }, rule: string) => {
  expect(scenarioState.get('chartPopup'), 'View Chart opened a new window').toBe(true);
  const target = scenarioState.get('chartPage') as Page;
  await expect(target.locator('h1, h2, h3, .page-title, .breadcrumb').filter({ hasText: 'Realtime SBL/SYL Charts' }).first()).toBeVisible();
  expect(await target.locator('body').innerText()).toContain(rule);
});
Then('the chart\'s points are grouped by Screen', async ({ scenarioState }) => {
  const target = scenarioState.get('chartPage') as Page;
  const header = await new SblSylChartPage(target).header();
  expect(header.text).toMatch(/Screen Count:/);
  const rule = String(scenarioState.get('chartRule'));
  const pts = query(`select count(*) n from V_BI_SBLSYL where ALARM_INFO = ${lit(rule)} and ALARM_TYPE = 'SBL By Screen'`)[0]?.n;
  expect((await new SblSylChartPage(target).plotted()).length).toBe(Math.min(Number(pts), Number(templatesOf(rule).find((t) => t.Type.startsWith('SBL'))?.MaxPointsToDraw ?? 25)));
});
Then('the original window still shows the "Realtime SBL\\/SYL Templates" window', async ({ page }) => {
  expect(page.url()).toContain('SBLSYLTemplateReport');
  await expect(page.locator('tr.jqgrow').first()).toBeVisible();
});
Then(/^for every listed template whose chart has been viewed \(RequestStatus "Live"\), including those of "([^"]+)" and "([^"]+)", the "Actions" column shows "View Chart" and, below it, "Update Settings"$/, async ({ page, scenarioState }, r1: string, r2: string) => {
  const grid = new SblSylGrid(page);
  const ex = new SblSylTemplateExtras(page);
  for (const r of [r1, r2]) expect(await grid.rowsWithIds(templatesOf(r).map((t) => t.Id)).count(), `templates of ${r} listed`).toBeGreaterThan(0);
  const rows = page.locator('tr.jqgrow');
  const k = await rows.count();
  const notViewed: number[] = [];
  let live = 0;
  for (let i = 0; i < k; i++) {
    const id = Number((await rows.nth(i).locator('td[aria-describedby$="_Id"]').first().textContent())?.trim());
    const status = String(query(`select RequestStatus s from SpcTemplate where Id = ${Number.isFinite(id) ? id : -1}`)[0]?.s ?? '');
    const links = await ex.actionLinks(rows.nth(i));
    if (status !== 'Live') {
      notViewed.push(i);
      continue;
    }
    live++;
    expect(links.map((l) => l.text), `template ${id} (Live)`).toEqual(['View Chart', 'Update Settings']);
    expect(links[1]!.top, '"Update Settings" sits below "View Chart"').toBeGreaterThan(links[0]!.top);
  }
  expect(live, 'Live templates listed').toBeGreaterThan(0);
  scenarioState.set('notViewedRows', notViewed);
});
Then('every listed template whose chart has not been viewed yet shows "Reject" and "View Chart" instead', async ({ page, scenarioState }) => {
  const ex = new SblSylTemplateExtras(page);
  const rows = page.locator('tr.jqgrow');
  for (const i of (scenarioState.get('notViewedRows') as number[] | undefined) ?? []) {
    const links = (await ex.actionLinks(rows.nth(i))).map((l) => l.text).sort();
    const id = Number((await rows.nth(i).locator('td[aria-describedby$="_Id"]').first().textContent())?.trim());
    const status = String(query(`select RequestStatus s from SpcTemplate where Id = ${Number.isFinite(id) ? id : -1}`)[0]?.s ?? '');
    console.log(`[actions] template ${id} RequestStatus "${status}": ${links.join(' | ')}`);
    expect(links, `template ${id} (RequestStatus "${status}")`).toEqual(['Reject', 'View Chart']);
  }
});
Then('"Update Settings" is enabled', async ({ page }) => {
  const rows = page.locator('tr.jqgrow');
  const k = await rows.count();
  expect(k).toBeGreaterThan(0);
  for (let i = 0; i < k; i++) {
    const l = (await new SblSylTemplateExtras(page).actionLinks(rows.nth(i))).find((x) => x.text === 'Update Settings');
    expect(l?.enabled).toBe(true);
    expect(l?.href).toContain('RequestType=UpdateSettings');
  }
});
