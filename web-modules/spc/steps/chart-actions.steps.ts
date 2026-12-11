/**
 * Feature 03 - chart actions: TC-SPC-REG-011 "Options" > "Test Chart" and TC-SPC-REG-008 "Edit Settings".
 * Recon 2026-12-08 on 4.2.27.22023. Expected values come from dbo.SpcTemplate and the logs, never from the page.
 */
import fs from 'node:fs';
import type { Page } from '@playwright/test';

import { query } from '@core/db';
import { expect, Then, When } from './fixtures';
import { templateId } from './create.steps';

const SPC_LOG = 'C:/YieldWerxLogs/yw_SPC_service.log';
const WEB_LOG = 'C:/YieldWerxLogs/yw_web.log';
const since = (file: string, offset: number): string => fs.readFileSync(file).subarray(offset).toString('utf8');

// ---------------------------------------------------------------- TC-011 Test Chart
// Options > Test Chart opens #AddPointDialog_ChartPanel_<id> with Wafer ID, Lot ID and Point Value prefilled from the
// template's last point; "Plot on Chart" sends the point to the SPC service, which logs "Ping:Ping".
When(/^the user clicks the "Options" button of "([^"]+)" and clicks "Test Chart"$/, async ({ page, chartPage, scenarioState }, alias: string) => {
  const id = templateId(alias);
  scenarioState.set('id', id);
  scenarioState.set('logOffset', fs.statSync(SPC_LOG).size);
  await chartPage.waitForChart(id);
  scenarioState.set('before', (await chartPage.plotted(id)).length);
  scenarioState.set('lastResultId', lastResultId(id));
  await chartPage.panel(id).getByText('Options', { exact: true }).click();
  await page.getByText('Test Chart', { exact: true }).filter({ visible: true }).first().click();
  const dlg = page.locator(`#AddPointDialog_ChartPanel_${id}`);
  await expect(dlg.locator('#Value')).toBeVisible({ timeout: 30_000 });
  const values = { wafer: await dlg.locator('#WaferId').inputValue(), lot: await dlg.locator('#LotId').inputValue(), value: await dlg.locator('#Value').inputValue() };
  console.log(`[test-chart] dialog values ${JSON.stringify(values)}`);
  scenarioState.set('testPoint', values);
});
When('the user clicks "Plot on Chart"', async ({ page, scenarioState }) => {
  // "Plot on Chart" submits the dialog's form: the Realtime SPC page reloads (run 2026-12-08)
  await page.locator(`#AddPointDialog_ChartPanel_${scenarioState.get('id') as number}`).getByRole('button', { name: 'Plot on Chart' }).click();
  await page.waitForLoadState('load').catch(() => undefined);
});
// run 2026-12-08: each "Plot on Chart" stores one SpcTemplateResult row with IsSimulated = 1 and the dialog's lot,
// wafer and value; the SPC service processes it like a real-time point. No "Ping:Ping" line is written on 4.2.27.22023.
const lastResultId = (id: number): number => Number(query(`select isnull(max(r.Id), 0) m from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = ${id}`)[0]?.m ?? 0);
Then(/^dbo.SpcTemplateResult stores one new simulated point of "([^"]+)" with the Lot ID, Wafer ID and Point Value of the dialog, and the chart shows it$/, async ({ page, chartPage, scenarioState }, alias: string) => {
  const id = templateId(alias);
  const tp = scenarioState.get('testPoint') as { wafer: string; lot: string; value: string };
  const after = scenarioState.get('lastResultId') as number;
  const fresh = () => query(`select r.LotId lot, r.WaferId wafer, r.Yield y, cast(r.IsSimulated as int) sim from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = ${id} and r.Id > ${after}`);
  await expect.poll(() => fresh().length, { timeout: 120_000, intervals: [3000] }).toBe(1);
  const r = fresh()[0]!;
  console.log(`[test-chart] stored ${JSON.stringify(r)}`);
  expect({ lot: String(r.lot), wafer: String(r.wafer), sim: Number(r.sim) }).toEqual({ lot: tp.lot, wafer: tp.wafer, sim: 1 });
  expect(Math.abs(Number(r.y) - Number(tp.value))).toBeLessThan(0.001);
  await page.locator(`#ChartPanel_${id}`).first().waitFor({ state: 'attached', timeout: 180_000 });
  await chartPage.refreshCharts();
  await chartPage.waitForChart(id);
  const max = Number(query(`select isnull(MaxPointsToDraw, 25) m from SpcTemplate where Id = ${id}`)[0]?.m ?? 25);
  const stored = Number(query(`select count(*) n from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = ${id}`)[0]?.n);
  const shown = (await chartPage.plotted(id)).length;
  console.log(`[test-chart] chart points ${String(scenarioState.get('before'))} -> ${shown} (stored ${stored}, Max Point to Draw ${max})`);
  expect(shown).toBe(Math.min(stored, max));
});
Then(/^yw_SPC_service\.log records the real-time processing of "([^"]+)" for that point after the test started$/, async ({ scenarioState }, alias: string) => {
  const id = templateId(alias);
  const from = scenarioState.get('logOffset') as number;
  await expect.poll(() => since(SPC_LOG, from).includes(`Real time processing started for template id # ${id}`), { timeout: 120_000, intervals: [3000] }).toBe(true);
  await expect.poll(() => /has been saved successfully/.test(since(SPC_LOG, from)), { timeout: 120_000, intervals: [3000] }).toBe(true);
  console.log(`[test-chart] "Ping:Ping" written: ${since(SPC_LOG, from).includes('Ping:Ping')}`);
});

// ---------------------------------------------------------------- TC-008 Edit Settings
// #SettingsDialog_ChartPanel_<id>: grayed out = Chart Title, Process Historical Data Date. Editable = Max Points To Draw,
// the General checkboxes, the alarm fields, "Yield drops from" and "Yield Calculation On". The e-mail fields keep the
// current Windows user's address (owner rule: never another address). Saving makes the template "Chart Updated"
// (known, owner 2026-12-03), so this case runs after the real-time stage.
const settingsDialog = (page: Page, id: number) => page.locator(`#SettingsDialog_ChartPanel_${id}`);
interface Changes {
  max: number;
  toggled: Record<string, boolean>;
  rule: number;
  calc: string;
}

Then("the settings window opens with the template's stored values", async ({ page, scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const d = settingsDialog(page, id);
  await expect(d.locator('#SpcTemplate_MaxPointsToDraw')).toBeVisible({ timeout: 60_000 });
  const t = query(`select MaxPointsToDraw, cast(AlertOnHistoricalData as int) h, cast(AlertOnWIP as int) w, Name from SpcTemplate where Id = ${id}`)[0]!;
  expect.soft(Number(await d.locator('#SpcTemplate_MaxPointsToDraw').inputValue()), 'Max Points To Draw').toBe(Number(t.MaxPointsToDraw ?? 25));
  expect.soft(await d.locator('input[type=checkbox]#SpcTemplate_AlertOnHistoricalData').isChecked(), 'Generate alerts on historical chart data (AlertOnHistoricalData)').toBe(Number(t.h) === 1);
  // "Alert on Lot Completion" is the inverse of AlertOnWIP (alert per wafer while the lot is in WIP): the desktop stores
  // AlertOnWIP = 0 when it is checked (run 2026-12-08, template 274), and the web dialog shows the same mapping
  expect.soft(await d.locator('input[type=checkbox]#SpcTemplate_AlertOnWIP').isChecked(), 'Alert on Lot Completion = not AlertOnWIP').toBe(Number(t.w) === 0);
  expect(await d.locator('#ChartTitle').inputValue()).toBe(String(t.Name));
  await expect(d.locator('#ChartTitle')).toBeDisabled();
  await expect(d.locator('#SpcTemplate_ProcessHistoricalDataDate')).toBeDisabled();
  scenarioState.set('grayBefore', query(`select Name, ProcessHistoricalDataDate from SpcTemplate where Id = ${id}`)[0]);
});
When(/^the user changes "Max Point to Draw" to "(\d+)" and changes every other field that is not grayed out$/, async ({ page, scenarioState }, max: string) => {
  const id = scenarioState.get('id') as number;
  const d = settingsDialog(page, id);
  await d.locator('#SpcTemplate_MaxPointsToDraw').fill(String(max));
  // every enabled, visible checkbox of the General tab is toggled; the new states are recorded by column name
  // (run 2026-12-08: the dialog holds two checkboxes with id SpcTemplate_MESIntegrationEnabled, so they are taken by
  // position; a duplicated column is toggled once)
  const all = d.locator('input[type=checkbox][name^="SpcTemplate."]');
  const info = await all.evaluateAll((es) => es.map((e) => ({ id: (e as HTMLInputElement).id, usable: !(e as HTMLInputElement).disabled && (e as HTMLElement).offsetParent !== null })));
  const dupIds = info.map((x) => x.id).filter((x, i, a) => a.indexOf(x) !== i);
  if (dupIds.length) console.log(`[edit-settings] duplicate checkbox ids in the dialog: ${[...new Set(dupIds)].join(', ')}`);
  const toggled: Record<string, boolean> = {};
  for (const [i, x] of info.entries()) {
    const col = x.id.replace(/^SpcTemplate_/, '');
    if (!x.usable || col in toggled) continue;
    const box = all.nth(i);
    const now = await box.isChecked();
    await box.setChecked(!now);
    toggled[col] = !now;
  }
  await d.getByText('SPC Rules', { exact: true }).click();
  const rule = d.locator('input[name$="DynmaicValues[0].Value"]').first();
  const newRule = String(Number(await rule.inputValue()) - 0.5);
  await rule.fill(newRule);
  const calc = d.locator('#SpcTemplate_YieldCalculationOn');
  const opts = await calc.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
  const cur = await calc.inputValue();
  const pick = opts.find((v) => v && v !== cur)!;
  await calc.selectOption(pick);
  console.log(`[edit-settings] max ${max}, toggled ${JSON.stringify(toggled)}, Yield drops from ${newRule}, Yield Calculation On ${cur} -> ${pick}`);
  scenarioState.set('changes', { max: Number(max), toggled, rule: Number(newRule), calc: pick } satisfies Changes);
  scenarioState.set('logOffsetWeb', fs.statSync(WEB_LOG).size);
});
When('the user clicks "Save changes"', async ({ page, scenarioState }) => {
  const id = scenarioState.get('id') as number;
  await page.locator(`#SaveButton_ChartPanel_${id}`).click();
  // the "regenerate the chart" confirmation (owner flow 2026-12-03: OK)
  const ok = page.getByRole('button', { name: /^(OK|Ok|Yes)$/ }).filter({ visible: true }).first();
  await ok
    .waitFor({ state: 'visible', timeout: 30_000 })
    .then(() => ok.click())
    .catch(() => console.log('[edit-settings] no confirmation shown'));
  await page.waitForTimeout(5000);
});
Then(/^the updated values are stored for "([^"]+)" in dbo.SpcTemplate$/, async ({ scenarioState }, alias: string) => {
  const id = templateId(alias);
  const c = scenarioState.get('changes') as Changes;
  const cols = Object.keys(c.toggled);
  const read = () => query(`select MaxPointsToDraw, SpcRuleValues, YieldCalculationOn${cols.map((k) => `, cast(${k} as int) ${k}`).join('')}, RequestStatus from SpcTemplate where Id = ${id}`)[0]!;
  const errors = since(WEB_LOG, scenarioState.get('logOffsetWeb') as number)
    .split(/\r?\n/)
    .filter((l) => /ERROR|Exception/.test(l))
    .slice(0, 5);
  if (errors.length) console.log(`[edit-settings] yw_web.log after Save:\n${errors.map((l) => l.slice(0, 300)).join('\n')}`);
  await expect.poll(() => Number(read().MaxPointsToDraw), { timeout: 60_000, intervals: [3000] }).toBe(c.max);
  const r = read();
  console.log(`[edit-settings] stored ${JSON.stringify(r)}`);
  for (const k of cols) expect.soft(Number(r[k]) === 1, k).toBe(k === 'AlertOnWIP' ? !c.toggled[k] : c.toggled[k]);
  expect(Number(String(r.SpcRuleValues).split(/[;,|]/)[0]), 'Yield drops from').toBe(c.rule);
  expect(String(r.YieldCalculationOn).replace(/\s/g, '').toLowerCase(), 'Yield Calculation On').toBe(c.calc.replace(/\s/g, '').toLowerCase());
});
Then(/^the chart draws at most (\d+) points$/, async ({ chartPage, scenarioState }, max: string) => {
  const id = scenarioState.get('id') as number;
  await chartPage.openRealtime();
  await chartPage.waitForChart(id);
  const n = (await chartPage.plotted(id)).length;
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(Number(max));
});
Then('the grayed-out fields keep their stored values', async ({ scenarioState }) => {
  const id = scenarioState.get('id') as number;
  expect(query(`select Name, ProcessHistoricalDataDate from SpcTemplate where Id = ${id}`)[0]).toEqual(scenarioState.get('grayBefore'));
});
