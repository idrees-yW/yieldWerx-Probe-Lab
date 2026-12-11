/**
 * Web recon 2026-12-03 (QA owner: cover every function; YWPD-38352 is known - detect it once, then skip it).
 * Needs suite templates created from the desktop: RECON_LIVE=<id> (will be viewed -> Live) and RECON_REJECT=<id>
 * (will be rejected). Every observation goes to reports/recon/web.jsonl and a screenshot under reports/recon/web/.
 * Run: npx playwright test --config playwright.adhoc.config.ts recon-web
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { query } from '../src/core/db';
import { SPC_URL } from '../src/pages/SpcPages';

const LIVE = Number(process.env.RECON_LIVE);
const REJ = Number(process.env.RECON_REJECT);
const OUT = path.join(process.cwd(), 'reports', 'recon');
const SHOT = path.join(OUT, 'web');
fs.mkdirSync(SHOT, { recursive: true });
const note = (step: string, data: unknown): void => {
  const line = JSON.stringify({ at: new Date().toISOString(), step, data });
  console.log(line.slice(0, 1500));
  fs.appendFileSync(path.join(OUT, 'web.jsonl'), line + '\n');
};
const status = (id: number): unknown => query(`select Id, RequestStatus, cast(IsActive as int) act, ModifiedOn, UpdatedOn from SpcTemplate where Id=${id}`)[0];
let coverSeen = false;
/** YWPD-38352: after a Search that lists a template the cover never clears. Detect once, record, hide it, go on. */
async function skipKnownCover(page: Page, label: string): Promise<void> {
  await page.waitForTimeout(2500);
  const shown = await page.locator('#dim-cover').isVisible().catch(() => false);
  if (shown) {
    if (!coverSeen) note('known-defect YWPD-38352', { label, cover: true });
    coverSeen = true;
    await page.evaluate(() => { const c = document.getElementById('dim-cover'); if (c) c.style.display = 'none'; });
  }
}
async function devices(page: Page, want: string[]): Promise<string[]> {
  return page.evaluate((w) => {
    const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
    if (!s) return [];
    for (const o of [...s.options]) o.selected = w.includes(o.text.trim());
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return [...s.selectedOptions].map((o) => o.text.trim());
  }, want);
}
const search = async (page: Page, label: string): Promise<void> => {
  await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).first().click();
  await skipKnownCover(page, label);
};
const rows = (page: Page): Promise<string[]> => page.locator('tr.jqgrow').filter({ visible: true }).allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, ' ').trim()));
const shot = (page: Page, n: string): Promise<Buffer> => page.screenshot({ path: path.join(SHOT, `${n}.png`), fullPage: true });
const actionsOf = (page: Page, id: number): Promise<string[]> =>
  page.locator('tr.jqgrow').filter({ visible: true }).filter({ has: page.locator(`td[aria-describedby$="_Id"]`, { hasText: new RegExp(`^\\s*${id}\\s*$`) }) }).first()
    .evaluate((tr) => [...tr.querySelectorAll('input[type=submit], a, button')].map((e) => ((e as HTMLInputElement).value || e.textContent || '').trim()).filter(Boolean)).catch(() => ['<row not visible>']);
/** every visible control of the page (role + name), for the inventory */
const controls = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll('button, input, select, a, textarea')].filter((e) => (e as HTMLElement).offsetParent !== null)
    .map((e) => { const el = e as HTMLInputElement; return `${e.tagName.toLowerCase()}${el.type ? `[${el.type}]` : ''}#${e.id} "${(el.value || e.textContent || el.placeholder || '').trim().slice(0, 50)}"${el.disabled ? ' DISABLED' : ''}`; }));

test('SPC web recon', async ({ page, context }) => {
  test.setTimeout(60 * 60_000);
  expect(LIVE > 0 && REJ > 0, 'RECON_LIVE / RECON_REJECT set').toBe(true);
  const dialogs: string[] = [];
  page.on('dialog', async (d) => { dialogs.push(`${d.type()}: ${d.message()}`); note('browser dialog', { type: d.type(), message: d.message() }); await d.dismiss(); });
  const http: string[] = [];
  page.on('response', (r) => { if (r.status() >= 400) http.push(`${r.status()} ${r.request().method()} ${r.url()}`); });

  // ---- B: templates page inventory and filters
  await page.goto(SPC_URL.templates);
  await page.getByText('Realtime SPC Templates').first().waitFor();
  await page.waitForTimeout(4000);
  note('templates page controls', await controls(page));
  note('device options', await page.locator('#SelectedDevices option').allTextContents());
  note('default dates', { from: await page.locator('#FromDate').inputValue().catch(() => '?'), to: await page.locator('#ToDate').inputValue().catch(() => '?') });
  note('grid on open (no Search)', await rows(page));
  await shot(page, 'b0-open');
  // B2: Search with no device
  await devices(page, []);
  await search(page, 'no device');
  note('B2 search no device', { rows: await rows(page), dialogs: dialogs.splice(0), validation: await page.locator('.field-validation-error, .error, .text-danger, .toast-message, .alert').filter({ visible: true }).allInnerTexts() });
  await shot(page, 'b2-no-device');
  // B5: From > To
  await page.goto(SPC_URL.templates); await page.waitForTimeout(3000);
  await devices(page, ['4670']);
  await page.locator('#FromDate').fill('12/31/2026'); await page.locator('#ToDate').fill('01/01/2026');
  await search(page, 'from>to');
  note('B5 from>to', { rows: await rows(page), dialogs: dialogs.splice(0), validation: await page.locator('.field-validation-error, .error, .text-danger, .toast-message, .alert').filter({ visible: true }).allInnerTexts() });
  await shot(page, 'b5-from-after-to');
  // B5b: a range with no template (before creation)
  await page.goto(SPC_URL.templates); await page.waitForTimeout(3000);
  await devices(page, ['4670']);
  await page.locator('#FromDate').fill('01/01/2020'); await page.locator('#ToDate').fill('01/31/2020');
  await search(page, 'empty range');
  note('B5 empty range', { rows: await rows(page), pager: await page.locator('.ui-paging-info').filter({ visible: true }).allInnerTexts() });
  await shot(page, 'b5-empty-range');
  // B3: device with no templates
  await page.goto(SPC_URL.templates); await page.waitForTimeout(3000);
  const other = (await page.locator('#SelectedDevices option').allTextContents()).map((t) => t.trim()).find((t) => t && t !== '4670');
  if (other) { await devices(page, [other]); await search(page, `device ${other}`); note('B3 other device', { device: other, rows: await rows(page) }); }
  // B1/B3: device 4670, defaults
  await page.goto(SPC_URL.templates); await page.waitForTimeout(3000);
  await devices(page, ['4670']);
  await search(page, '4670');
  note('B 4670 rows', await rows(page));
  note('C1 actions before View Chart', { live: await actionsOf(page, LIVE), reject: await actionsOf(page, REJ), db: [status(LIVE), status(REJ)] });
  await shot(page, 'c1-before');
  // B7 column filter, B8 sort, B9 paging, B10 columns
  const filters = page.locator('tr.ui-search-toolbar input').filter({ visible: true });
  note('B7 filter boxes', await filters.count());
  if (await filters.count()) {
    await filters.nth(1).fill('Customer'); await filters.nth(1).press('Enter'); await skipKnownCover(page, 'filter');
    note('B7 Facility "Customer"', await rows(page));
    await filters.nth(1).fill('zzz'); await filters.nth(1).press('Enter'); await skipKnownCover(page, 'filter');
    note('B7 Facility "zzz"', { rows: await rows(page), pager: await page.locator('.ui-paging-info').filter({ visible: true }).allInnerTexts() });
    await filters.nth(1).fill(''); await filters.nth(1).press('Enter'); await skipKnownCover(page, 'filter');
  }
  const headers = page.locator('.ui-jqgrid-htable th').filter({ visible: true });
  note('B8 headers', await headers.allInnerTexts());
  await headers.filter({ hasText: 'Created On' }).first().click(); await skipKnownCover(page, 'sort');
  note('B8 sort Created On 1', await rows(page));
  await headers.filter({ hasText: 'Created On' }).first().click(); await skipKnownCover(page, 'sort');
  note('B8 sort Created On 2', await rows(page));
  note('B9 page sizes', await page.locator('select.ui-pg-selbox').filter({ visible: true }).first().locator('option').allTextContents());
  const cols = page.getByText('Columns', { exact: true }).filter({ visible: true }).first();
  if (await cols.count()) { await cols.click(); await page.waitForTimeout(1500); await shot(page, 'b10-columns'); note('B10 columns dialog', await page.locator('.ui-dialog, .ui-jqdialog').filter({ visible: true }).allInnerTexts()); await page.locator('.ui-dialog').filter({ visible: true }).getByRole('button', { name: 'Cancel' }).first().click(); await page.waitForTimeout(800); note('B10 Cancel closes', !(await page.locator('.ui-widget-overlay').filter({ visible: true }).count())); }

  // ---- C: View Chart opens a new tab; back on the templates page Reject is gone and Update Settings appears
  const viewLink = page.locator('tr.jqgrow').filter({ visible: true }).filter({ has: page.locator('td[aria-describedby$="_Id"]', { hasText: new RegExp(`^\\s*${LIVE}\\s*$`) }) }).first().getByText('View Chart').filter({ visible: true }).first();
  const [chart] = await Promise.all([context.waitForEvent('page', { timeout: 30_000 }).catch(() => null), viewLink.click()]);
  note('C2 View Chart new tab', { newTab: !!chart, url: chart?.url(), sameTabUrl: page.url() });
  if (chart) {
    await chart.waitForLoadState('load');
    await chart.waitForTimeout(15_000);
    note('E chart controls', await controls(chart));
    note('E chart header', (await chart.locator(`#ChartPanel_${LIVE}`).first().innerText().catch(() => '')).slice(0, 1500));
    await shot(chart, 'e-chart');
  }
  note('C3 db after View Chart', status(LIVE));
  await page.bringToFront();
  await page.reload(); await page.waitForTimeout(3000);
  await devices(page, ['4670']); await search(page, '4670 after view');
  note('C3 actions after View Chart', { live: await actionsOf(page, LIVE), reject: await actionsOf(page, REJ) });
  await shot(page, 'c3-after-view');
  // D1: Update Settings
  const upd = page.locator('tr.jqgrow').filter({ visible: true }).filter({ has: page.locator('td[aria-describedby$="_Id"]', { hasText: new RegExp(`^\\s*${LIVE}\\s*$`) }) }).first().getByText('Update Settings').filter({ visible: true }).first();
  if (await upd.count()) {
    const [p2] = await Promise.all([context.waitForEvent('page', { timeout: 10_000 }).catch(() => null), upd.click()]);
    const target = p2 ?? page;
    await target.waitForTimeout(6000);
    note('D1 Update Settings', { newTab: !!p2, url: target.url(), controls: await controls(target), modal: await target.locator('.modal, .ui-dialog').filter({ visible: true }).allInnerTexts() });
    await shot(target, 'd1-update-settings');
    if (p2) await p2.close(); else { await page.keyboard.press('Escape'); }
  } else note('D1 Update Settings', 'not offered');
  // C4: View Chart a second time
  // ---- C5/C6: Reject (browser confirm is DISMISSED first, then accepted)
  await page.reload(); await page.waitForTimeout(3000);
  await devices(page, ['4670']); await search(page, 'before reject');
  const rejBtn = page.locator(`form[action*="RejectSpcTemplate?chartId=${REJ}"] input[type=submit]`).filter({ visible: true }).first();
  await rejBtn.click();
  await page.waitForTimeout(4000);
  note('C5 Reject click (confirm dismissed if any)', { dialogs: dialogs.splice(0), db: status(REJ), modal: await page.locator('.modal, .ui-dialog, .bootbox').filter({ visible: true }).allInnerTexts(), url: page.url() });
  await shot(page, 'c5-reject-click');
  if (String((status(REJ) as { RequestStatus?: string }).RequestStatus) === 'Ready For Approval') {
    // a page modal (not a browser confirm) may ask: record and accept it; or accept a browser confirm
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => { note('browser dialog (accepted)', d.message()); await d.accept(); });
    const yes = page.locator('.modal, .ui-dialog, .bootbox').filter({ visible: true }).getByRole('button', { name: /yes|ok|confirm|reject/i }).first();
    if (await yes.count()) await yes.click(); else { await rejBtn.click().catch(() => undefined); }
    await page.waitForTimeout(5000);
  }
  note('C6 after Reject', { db: status(REJ), url: page.url() });
  await shot(page, 'c6-after-reject');
  await page.goto(SPC_URL.templates); await page.waitForTimeout(3000);
  await devices(page, ['4670']); await search(page, 'after reject');
  note('C7 templates grid after Reject', { rows: await rows(page), rejected: await actionsOf(page, REJ) });
  // C7 other screens
  for (const [k, u] of Object.entries({ realtime: SPC_URL.realtime, dashboard: SPC_URL.dashboard, failureSummary: SPC_URL.failureSummary, mr2: SPC_URL.mr2 })) {
    await page.goto(u); await page.waitForTimeout(12_000); await skipKnownCover(page, k);
    const html = await page.content();
    note(`C7 ${k}`, { mentionsRejectedId: html.includes(`_${REJ}"`) || html.includes(`p2=${REJ}`) || html.includes(`ChartPanel_${REJ}`), mentionsLiveId: html.includes(`ChartPanel_${LIVE}`) || html.includes(`_${LIVE}"`), controls: (await controls(page)).slice(0, 80) });
    await shot(page, `c7-${k}`);
  }
  // C8 direct chart URL of the rejected template
  await page.goto(`/Spc/Index?rs=local&p2=${REJ}&RequestType=ViewChart&isSpc=True`); await page.waitForTimeout(15_000);
  note('C8 rejected direct URL', { db: status(REJ), chartPanel: await page.locator(`#ChartPanel_${REJ}`).count(), text: (await page.locator('body').innerText()).slice(0, 600) });
  await shot(page, 'c8-rejected-url');
  note('http >= 400 seen', [...new Set(http)]);
});
