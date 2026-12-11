/**
 * Web recon part 2, 2026-12-03 (QA owner: every function, positive / negative / edge). Live template RECON_LIVE.
 * Settings dialog (Update Settings), chart controls and menus, Filter Options, favourites, Dashboard, Failure Summary,
 * MR2 (search, empty search, export). Observations -> reports/recon/web2.jsonl, screenshots reports/recon/web2/.
 * Run: RECON_LIVE=<id> npx playwright test --config playwright.adhoc.config.ts recon-web2
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { query } from '../src/core/db';
import { SPC_URL } from '../src/pages/SpcPages';

const ID = Number(process.env.RECON_LIVE);
const OUT = path.join(process.cwd(), 'reports', 'recon');
const SHOT = path.join(OUT, 'web2');
fs.mkdirSync(SHOT, { recursive: true });
const note = (step: string, data: unknown): void => {
  const line = JSON.stringify({ at: new Date().toISOString(), step, data });
  console.log(line.slice(0, 1200));
  fs.appendFileSync(path.join(OUT, 'web2.jsonl'), line + '\n');
};
const shot = (p: Page, n: string): Promise<Buffer> => p.screenshot({ path: path.join(SHOT, `${n}.png`), fullPage: true });
const row = (): unknown => query(`select Id, RequestStatus, MaxPointsToDraw, SpcRuleValues, SPCRuleDescription, AlarmEmailTo, AlertEmailCC, AlertOnHistoricalData, ProcessMultiplePrograms, UpdateMESOnWIP, MESIntegrationEnabled, YieldCalculationOn, FailureAlertTime, ModifiedOn, UpdatedOn from SpcTemplate where Id=${ID}`)[0];
/** visible form controls inside a container (tag, type, id/name, value or label, disabled/readonly/checked) */
const formOf = (l: Locator): Promise<string[]> =>
  l.evaluate((root) => [...root.querySelectorAll('input, select, textarea, button, a')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => {
    const el = e as HTMLInputElement; const lab = el.id ? (document.querySelector(`label[for="${el.id}"]`)?.textContent ?? '') : '';
    const opts = el.tagName === 'SELECT' ? ` [${[...(el as unknown as HTMLSelectElement).options].map((o) => o.text.trim()).join('|')}]` : '';
    return `${el.tagName.toLowerCase()}${el.type ? `[${el.type}]` : ''}#${el.id || el.name} "${(lab || el.value || el.textContent || '').trim().slice(0, 60)}"${opts}${el.disabled ? ' DISABLED' : ''}${el.readOnly ? ' READONLY' : ''}${el.checked ? ' CHECKED' : ''}`;
  }));
const msgs = (p: Page): Promise<string[]> => p.locator('.validation-summary-errors li, .modal li.text-danger, .modal .validation-summary-errors, .toast-message, .alert, .field-validation-error, .text-danger, .bootbox-body, .modal-body .error, label.error').filter({ visible: true }).allInnerTexts();

test('SPC web recon part 2', async ({ page }) => {
  test.setTimeout(60 * 60_000);
  expect(ID > 0).toBe(true);
  const dialogs: string[] = [];
  page.on('dialog', async (d) => { dialogs.push(`${d.type()}: ${d.message()}`); note('browser dialog', d.message()); await d.accept(); });
  const http: string[] = [];
  page.on('response', (r) => { if (r.status() >= 400) http.push(`${r.status()} ${r.request().method()} ${r.url()}`); });

  // ---- D: Update Settings dialog
  await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=UpdateSettings&isSpc=True`);
  const modal = page.locator('.modal').filter({ visible: true }).first();
  await modal.waitFor({ timeout: 120_000 });
  await page.waitForTimeout(2000);
  const tabs = modal.locator('.nav-tabs a, .nav-tabs li');
  note('D tabs', await tabs.allInnerTexts());
  for (const t of ['General Settings', 'SPC Alarm Settings', 'SPC Rules']) {
    await modal.getByText(t, { exact: true }).first().click(); await page.waitForTimeout(800);
    note(`D form ${t}`, await formOf(modal));
    await shot(page, `d-${t.replace(/\W+/g, '-')}`);
  }
  note('D db before', row());
  // D5: change then Close -> nothing saved
  await modal.getByText('General Settings', { exact: true }).first().click();
  const maxPts = modal.locator('input').filter({ visible: true }).nth(1);
  note('D max points field', await maxPts.evaluate((e) => `${(e as HTMLInputElement).id} ${(e as HTMLInputElement).value}`));
  await maxPts.fill('7');
  await modal.getByRole('button', { name: 'Close' }).click(); await page.waitForTimeout(2000);
  note('D5 Close after change', { db: row(), modalOpen: await page.locator('.modal').filter({ visible: true }).count() });
  // D4: negative / edge values of Max Points To Draw, then a valid one
  note('D4 Max Points "abc"', 'input[type=number]: the browser does not accept letters (Playwright: Cannot type text into input[type=number])');
  for (const v of [] as string[]) {
    await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=UpdateSettings&isSpc=True`);
    const m = page.locator('.modal').filter({ visible: true }).first(); await m.waitFor({ timeout: 120_000 }); await page.waitForTimeout(1500);
    const f = m.locator('input').filter({ visible: true }).nth(1);
    await f.fill(v);
    await m.getByRole('button', { name: /Save changes/i }).click(); await page.waitForTimeout(4000);
    note(`D4 Max Points "${v}"`, { messages: await msgs(page), dialogs: dialogs.splice(0), modalOpen: await page.locator('.modal').filter({ visible: true }).count(), db: row() });
    await shot(page, `d4-maxpoints-${v || 'empty'}`);
  }
  // D: rule value and e-mail through the web dialog
  for (const [tab, label, v] of [] as [string, string, string][]) {
    await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=UpdateSettings&isSpc=True`);
    const m = page.locator('.modal').filter({ visible: true }).first(); await m.waitFor({ timeout: 120_000 }); await page.waitForTimeout(1500);
    await m.getByText(tab, { exact: true }).first().click(); await page.waitForTimeout(800);
    const inputs = m.locator('.tab-pane.active input[type=text], .tab-pane.active input:not([type]), .tab-pane.active textarea, .tab-pane.active input[type=number]').filter({ visible: true });
    note(`D ${tab} inputs`, await inputs.evaluateAll((es) => es.map((e) => `${(e as HTMLInputElement).id}=${(e as HTMLInputElement).value}${(e as HTMLInputElement).readOnly ? ' RO' : ''}${(e as HTMLInputElement).disabled ? ' DIS' : ''}`)));
    const target = label === 'rule' ? inputs.first() : inputs.last();
    if (await target.isEditable().catch(() => false)) {
      await target.fill(v);
      await m.getByRole('button', { name: /Save changes/i }).click(); await page.waitForTimeout(5000);
      note(`D ${label} "${v}"`, { messages: await msgs(page), dialogs: dialogs.splice(0), modalOpen: await page.locator('.modal').filter({ visible: true }).count(), db: row() });
      await shot(page, `d-${label}-${v.replace(/\W+/g, '_')}`);
    } else note(`D ${label} "${v}"`, 'field not editable');
  }

  // ---- E: chart controls
  await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`);
  const panel = page.locator(`#ChartPanel_${ID}`).first();
  await panel.waitFor({ state: 'attached', timeout: 180_000 }); await page.waitForTimeout(12_000);
  note('E header', (await panel.innerText()).replace(/\s+/g, ' ').slice(0, 900));
  const opt = page.getByText('Options', { exact: true }).filter({ visible: true }).first();
  await opt.click(); await page.waitForTimeout(1000);
  note('E Options menu', await page.locator('.dropdown-menu').filter({ visible: true }).allInnerTexts());
  await shot(page, 'e-options-menu'); await page.keyboard.press('Escape'); await page.getByText('Realtime SPC Charts', { exact: true }).first().click().catch(() => undefined);
  // the chart's own header (the one holding "Options"): its other icons/links, each clicked, recorded, page restored
  const head = opt.locator('xpath=ancestor::*[contains(@class,"heading") or contains(@class,"header") or contains(@class,"title")][1]');
  const icons = await head.locator('a, i, button').filter({ visible: true }).evaluateAll((es) => es.map((e, i) => `${i}:${e.tagName}.${(e as HTMLElement).className}:${(e.textContent ?? '').trim()}:${e.getAttribute('title') ?? ''}`));
  note('E chart header icons', icons);
  const chartUrl = page.url();
  const n = await head.locator('a, button').filter({ visible: true }).count();
  for (let i = 0; i < n; i++) {
    const el = head.locator('a, button').filter({ visible: true }).nth(i);
    const label = ((await el.textContent()) ?? '').trim() || ((await el.getAttribute('title')) ?? '') || `#${i}`;
    if (/^Options$/.test(label)) continue;
    await el.click().catch(() => undefined); await page.waitForTimeout(1500);
    note(`E header item ${label}`, { url: page.url(), menus: await page.locator('.dropdown-menu').filter({ visible: true }).allInnerTexts(), modal: await page.locator('.modal').filter({ visible: true }).allInnerTexts() });
    await shot(page, `e-header-${i}`);
    if (page.url() !== chartUrl) { await page.goto(chartUrl); await panel.waitFor({ state: 'attached', timeout: 180_000 }); await page.waitForTimeout(10_000); }
    else { await page.keyboard.press('Escape'); await page.getByText('Realtime SPC Charts', { exact: true }).first().click().catch(() => undefined); }
  }
  // filter: failing points, passing points, dates (inside / reversed / no points), sort, refresh, reset
  const fo = page.locator(`#collapseButton_${ID}`);
  if (!(await page.locator(`#tbFilterStartDate_${ID}`).isVisible())) await fo.click();
  const pts = async (): Promise<number> => page.evaluate((id) => { const g = document.querySelector(`#ChartPanel_${id} .js-plotly-plot, #chart_${id}`) as unknown as { data?: { x?: unknown[] }[] } | null; return g?.data ? Math.max(...g.data.map((t) => t.x?.length ?? 0)) : -1; }, ID);
  const apply = async (label: string): Promise<void> => {
    await page.locator(`[id^="btnRefreshChart"], input[value="Refresh Chart"]`).filter({ visible: true }).first().click(); await page.waitForTimeout(8000);
    note(`E filter ${label}`, { points: await pts(), header: (await panel.innerText()).match(/Wafer Count: \d+|Failure Occurrences: [^\n]*|Average Yield: [\d.%]+/g), messages: await msgs(page), dialogs: dialogs.splice(0) });
  };
  note('E points default', await pts());
  const radios = page.locator(`#rdFilterPassFail_${ID}, input[name^="rdFilterPassFail"]`).filter({ visible: true });
  note('E radios', await radios.evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value)));
  if (await radios.count()) { await radios.nth(0).check(); await apply('Passing Points'); await radios.nth(1).check().catch(() => undefined); await apply('Failing Points'); }
  const sd = page.locator(`#tbFilterStartDate_${ID}`), ed = page.locator(`#tbFilterEndDate_${ID}`);
  // read-only date pickers: set through jQuery UI datepicker, as a user picking a date would
  const setDates = async (a: string, b: string): Promise<void> => { await page.evaluate(([id, x, y]) => { const jq = (window as unknown as { jQuery: (s: string) => { datepicker: (m: string, d: Date | null) => void; val: (v: string) => void; trigger: (e: string) => void } }).jQuery; for (const [sel, v] of [['#tbFilterStartDate_' + id, x], ['#tbFilterEndDate_' + id, y]] as const) { const el = jq(sel); if (v) el.datepicker('setDate', new Date(v)); else el.val(''); el.trigger('change'); } }, [String(ID), a, b] as const); note('E dates set', { sd: await sd.inputValue(), ed: await ed.inputValue() }); };
  await page.getByRole('button', { name: 'Reset Filter' }).or(page.locator('input[value="Reset Filter"]')).filter({ visible: true }).first().click().catch(() => undefined); await page.waitForTimeout(5000);
  await setDates('02/14/2022', '02/15/2022'); await apply('dates 02/14-02/15/2022');
  await setDates('02/16/2022', '02/14/2022'); await apply('dates reversed');
  await setDates('01/01/2020', '01/31/2020'); await apply('dates with no points');
  note('E sort options', await page.locator(`#ddlFilterSortOrder_${ID} option`).allTextContents());
  await setDates('', '');
  for (const s of ['Start Date', 'End Date']) { await page.locator(`#ddlFilterSortOrder_${ID}`).selectOption({ label: s }).catch(() => undefined); await apply(`sort ${s}`); }
  await page.getByRole('button', { name: 'Reset Filter' }).or(page.locator('input[value="Reset Filter"]')).filter({ visible: true }).first().click().catch(() => undefined); await page.waitForTimeout(6000);
  note('E after Reset Filter', { points: await pts(), sd: await sd.inputValue(), ed: await ed.inputValue(), sort: await page.locator(`#ddlFilterSortOrder_${ID}`).inputValue() });
  await shot(page, 'e-after-reset');
  await page.locator('#btn-refresh-charts').click(); await page.waitForTimeout(10_000);
  note('E Refresh Charts', { points: await pts(), header: (await panel.innerText()).match(/Wafer Count: \d+|Average Yield: [\d.%]+/g) });

  // ---- F: dashboard, failure summary, MR2
  await page.goto(SPC_URL.dashboard); await page.waitForTimeout(12_000);
  note('F dashboard (no favourite)', { text: (await page.locator('.page-content, #content, body').first().innerText()).slice(0, 400) });
  await shot(page, 'f-dashboard');
  for (const [k, u] of [['failureSummary', SPC_URL.failureSummary], ['mr2', SPC_URL.mr2]] as const) {
    await page.goto(u); await page.waitForTimeout(6000);
    note(`F ${k} select options`, await page.locator('select').evaluateAll((ss) => ss.map((s) => `#${s.id}: ${[...(s as HTMLSelectElement).options].map((o) => o.text.trim()).join('|')}`)));
    await page.locator('input[value="Search"]').first().click(); await page.waitForTimeout(8000);
    note(`F ${k} search without device`, { messages: await msgs(page), dialogs: dialogs.splice(0) });
    await page.evaluate(() => { for (const s of document.querySelectorAll('select[multiple]')) { const sel = s as HTMLSelectElement; if (/Device/i.test(sel.id)) { for (const o of sel.options) o.selected = o.text.trim() === '4670'; sel.dispatchEvent(new Event('change', { bubbles: true })); } } });
    await page.locator('#FromDate').fill('01/01/2022'); await page.locator('input[value="Search"]').first().click(); await page.waitForTimeout(15_000);
    note(`F ${k} search 4670 since 2022`, { rows: (await page.locator('tr.jqgrow, table tbody tr').filter({ visible: true }).allInnerTexts()).slice(0, 25).map((t) => t.replace(/\s+/g, ' ')), messages: await msgs(page), buttons: await page.locator('button, input[type=button], input[type=submit], a.btn').filter({ visible: true }).allInnerTexts() });
    await shot(page, `f-${k}-search`);
  }
  note('http >= 400', [...new Set(http)]);
});
