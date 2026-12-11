/**
 * SBL/SYL Dashboard steps (feature 06): Level of Monitoring column and Lot Hold / Release in the
 * "Wafer Processed List Per Device" section. The device search step itself is in templates.steps.ts.
 */
import { SblSylGrid } from '@pages/SblSylExtraPages';
import { ruleRows } from '@core/sblSylData';
import { lit, query } from '@core/db';
import { expect, Then, When } from './fixtures';

Then('the "SBL\\/SYL Status by Device" table shows the column {string} immediately after {string}', async ({ page }, col: string, after: string) => {
  const headers = await new SblSylGrid(page).headers();
  const i = headers.indexOf(after);
  expect(i, `"${after}" header in ${headers.join(' | ')}`).toBeGreaterThanOrEqual(0);
  expect(headers[i + 1]).toBe(col);
});
Then(/^the row of the rule "([^"]+)" shows "Level of Monitoring" "([^"]+)", the Monitor By stored for it in dbo.SBYL_Rules$/, async ({ page, dashboardPage }, rule: string, level: string) => {
  expect(String(ruleRows(rule)[0]?.MonitorBy)).toBe(level);
  const row = dashboardPage.row(rule);
  await expect(row).toBeVisible();
  expect(await new SblSylGrid(page).cell(row, 'Level of Monitoring')).toBe(level);
});


// ---------- TC-027 Hold / Release, following the QA owner's video "Hold Release.mp4" (2026-11-27)
// Harvested 2026-11-27: processed list #RulesDataGrid, buttons #btn-hold / #btn-release, dialog #comment-dialoge-mv
// (title "Lot Hold Disposition" / "Lot Release Disposition"), comment #Comments, #btnConfirm / #btnCancel.
const processedRow = (page: import('@playwright/test').Page, lot: string) =>
  page.locator('#RulesDataGrid tr.jqgrow').filter({ has: page.locator('td', { hasText: new RegExp(`^\s*${lot}\s*$`) }) }).first();
const lotStatus = async (page: import('@playwright/test').Page, lot: string): Promise<string> =>
  (await new SblSylGrid(page).cell(processedRow(page, lot), 'Lot Status')).trim();

When('the user selects Devices {string}, a From Date before the wafers\' test date and clicks "Search"', async ({ dashboardPage }, device: string) => {
  await dashboardPage.open();
  const first = query(`select convert(varchar(10), min(w.Wafer_Start_Time), 101) d from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Part_Type = ${lit(device)}`)[0]?.d;
  await dashboardPage.criteria([device], String(first ?? '01/01/2022'));
  await dashboardPage.search();
});
When('the user clicks the row of the rule {string} in the "SBL\\/SYL Status by Device" table', async ({ page, dashboardPage }, rule: string) => {
  await dashboardPage.row(rule).click();
  await page.locator('#RulesDataGrid tr.jqgrow').first().waitFor({ state: 'attached', timeout: 120_000 });
  await page.locator('#RulesDataGrid').scrollIntoViewIfNeeded();
});
Then('the "Wafer Processed List Per Device" table lists lot {string} with Lot Status {string}', async ({ page }, lot: string, status: string) => {
  await expect(processedRow(page, lot)).toBeVisible();
  expect(await lotStatus(page, lot)).toBe(status);
});
When(/^the user checks the row of lot "([^"]+)" and clicks "(Hold|Release)"$/, async ({ page }, lot: string, button: string) => {
  const cb = processedRow(page, lot).locator('input[type=checkbox]').first();
  if (!(await cb.isChecked())) await cb.check();
  await page.locator(button === 'Hold' ? '#btn-hold' : '#btn-release').click();
  await page.locator('#comment-dialoge-mv').waitFor({ state: 'visible', timeout: 30_000 });
});
Then(/^the "(Lot Hold Disposition|Lot Release Disposition)" dialog is displayed with the logged-in user name$/, async ({ page, config }, title: string) => {
  const d = page.locator('#comment-dialoge-mv');
  await expect(d).toContainText(title);
  const user = (config as unknown as { credentials?: Record<string, { username?: string }> }).credentials?.qa?.username;
  if (user) await expect(d).toContainText(user);
  else await expect(d).toContainText('User Name');
});
When('the user enters the comment {string} and clicks "Confirm"', async ({ page }, comment: string) => {
  await page.locator('#comment-dialoge-mv #Comments').fill(comment);
  await page.locator('#comment-dialoge-mv #btnConfirm').click();
  await page.locator('#comment-dialoge-mv').waitFor({ state: 'hidden', timeout: 60_000 });
  await page.waitForTimeout(3000);
});
Then('the "Lot Status" of lot {string} shows {string}', async ({ page }, lot: string, status: string) => {
  await expect.poll(() => lotStatus(page, lot), { timeout: 60_000, intervals: [3000] }).toBe(status);
});
Then(/^dbo\.SBYL_Rules_HoldData stores the (Hold|Release) of lot "([^"]+)" with the comment "([^"]+)"$/, async ({}, action: string, lot: string, comment: string) => {
  const rows = query(`select top 5 h.MoveAction, h.Comments from SBYL_Rules_HoldData h join LOT l on l.Lot_Sequence = h.Lot_Sequence where l.Lot_ID = ${lit(lot)} order by h.ID desc`);
  expect(rows.some((r) => String(r.Comments) === comment && new RegExp(action, 'i').test(String(r.MoveAction))), `HoldData rows: ${JSON.stringify(rows)}`).toBe(true);
});
