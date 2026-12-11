/**
 * Web recon part 3, 2026-12-03: chart menus of a Live template (RECON_LIVE) - Add to Favourite -> SPC Dashboard ->
 * remove; Options > Test Chart; Edit Settings saved with [Cancel] on "regenerate chart?" (apply to new data only);
 * Deactivate Chart (LAST: changes the template's state) -> where is it still shown. -> reports/recon/web3.jsonl
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { query } from '../src/core/db';
import { SPC_URL } from '../src/pages/SpcPages';

const ID = Number(process.env.RECON_LIVE);
const OUT = path.join(process.cwd(), 'reports', 'recon');
const SHOT = path.join(OUT, 'web3');
fs.mkdirSync(SHOT, { recursive: true });
const note = (step: string, data: unknown): void => { const l = JSON.stringify({ at: new Date().toISOString(), step, data }); console.log(l.slice(0, 1200)); fs.appendFileSync(path.join(OUT, 'web3.jsonl'), l + '\n'); };
const shot = (p: Page, n: string): Promise<Buffer> => p.screenshot({ path: path.join(SHOT, `${n}.png`), fullPage: true });
const db = (): unknown => query(`select Id, RequestStatus, cast(IsActive as int) act, MaxPointsToDraw, IsSpcRuleChanged, ModifiedOn from SpcTemplate where Id=${ID}`)[0];
const msgs = (p: Page): Promise<string[]> => p.locator('.validation-summary-errors li, .toast-message, .alert, .bootbox-body').filter({ visible: true }).allInnerTexts();

test('SPC web recon part 3', async ({ page, context }) => {
  test.setTimeout(45 * 60_000);
  expect(ID > 0).toBe(true);
  let answer: 'accept' | 'dismiss' = 'accept';
  page.on('dialog', async (d) => { note('browser dialog', { type: d.type(), message: d.message(), answer }); await (answer === 'accept' ? d.accept() : d.dismiss()); });
  const open = async (): Promise<void> => {
    await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`);
    await page.locator(`#ChartPanel_${ID}`).first().waitFor({ state: 'attached', timeout: 180_000 });
    await page.waitForTimeout(10_000);
  };
  // the gear of the chart's own header (the header that holds 'Options'; recon part 2)
  const cog = () => page.getByText('Options', { exact: true }).filter({ visible: true }).first().locator('xpath=ancestor::*[contains(@class,"heading") or contains(@class,"header") or contains(@class,"title")][1]').locator('a').filter({ has: page.locator('.icon-cog') }).filter({ visible: true }).first();
  const gear = async (item: string): Promise<void> => {
    await cog().click();
    await page.waitForTimeout(800);
    await page.locator('.dropdown-menu').filter({ visible: true }).getByText(item, { exact: true }).first().click();
    await page.waitForTimeout(4000);
  };
  // favourites
  await open();
  await gear('Add to Favourite');
  note('Add to Favourite', { messages: await msgs(page), menuNow: await (async () => { await cog().click(); await page.waitForTimeout(600); const m = await page.locator('.dropdown-menu').filter({ visible: true }).allInnerTexts(); await page.keyboard.press('Escape'); return m; })() });
  await shot(page, 'fav-added');
  await page.goto(SPC_URL.dashboard); await page.waitForTimeout(15_000);
  note('Dashboard with favourite', { panel: await page.locator(`#ChartPanel_${ID}`).count(), text: (await page.locator(`#ChartPanel_${ID}`).first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400), menus: await page.locator('a, button').filter({ hasText: /Favou?rite/ }).allInnerTexts() });
  await shot(page, 'dashboard-fav');
  const rm = page.getByText(/Remove From Favou?rite/).first();
  if (await cog().count()) { await cog().click(); await page.waitForTimeout(800); note('Dashboard gear menu', await page.locator('.dropdown-menu').filter({ visible: true }).allInnerTexts()); }
  if (await rm.isVisible().catch(() => false)) { await rm.click(); await page.waitForTimeout(5000); }
  await page.reload(); await page.waitForTimeout(12_000);
  note('Dashboard after remove', { panel: await page.locator(`#ChartPanel_${ID}`).count() });
  // Options > Test Chart
  await open();
  await page.getByText('Options', { exact: true }).filter({ visible: true }).first().click(); await page.waitForTimeout(800);
  await page.getByText('Test Chart', { exact: true }).filter({ visible: true }).first().click(); await page.waitForTimeout(3000);
  const modal = page.locator('.modal').filter({ visible: true }).first();
  note('Test Chart dialog', { text: (await modal.innerText().catch(() => '')).slice(0, 800), inputs: await modal.locator('input, select, button').evaluateAll((es) => es.map((e) => `${e.tagName}#${e.id} ${(e as HTMLInputElement).type ?? ''} "${((e as HTMLInputElement).value || e.textContent || '').trim().slice(0, 40)}"`)).catch(() => []) });
  await shot(page, 'test-chart');
  await page.keyboard.press('Escape');
  // Edit Settings: Max Points 20, Save, answer CANCEL ("apply this setting to new uploaded data") then restore 25 with OK
  await open();
  await gear('Edit Settings');
  const m = page.locator('.modal').filter({ visible: true }).first();
  await m.locator('#SpcTemplate_MaxPointsToDraw').fill('20');
  answer = 'dismiss';
  await m.getByRole('button', { name: /Save changes/i }).click(); await page.waitForTimeout(6000);
  note('Edit Settings + Cancel on regenerate', { messages: await msgs(page), db: db() });
  await shot(page, 'edit-cancel');
  answer = 'accept';
  await open(); await gear('Edit Settings');
  await page.locator('.modal').filter({ visible: true }).first().locator('#SpcTemplate_MaxPointsToDraw').fill('25');
  await page.locator('.modal').filter({ visible: true }).first().getByRole('button', { name: /Save changes/i }).click(); await page.waitForTimeout(6000);
  note('Edit Settings restore 25 + OK', { messages: await msgs(page), db: db() });
  // Refresh Chart (gear)
  await open(); await gear('Refresh Chart');
  note('gear Refresh Chart', { messages: await msgs(page), header: (await page.locator(`#ChartPanel_${ID}`).first().innerText()).match(/Wafer Count: \d+|Average Yield: [\d.%]+/g) });
  // Deactivate Chart: first DISMISS any confirmation, then accept
  await open();
  answer = 'dismiss';
  await gear('Deactivate Chart');
  note('Deactivate (confirm dismissed)', { messages: await msgs(page), modal: await page.locator('.modal').filter({ visible: true }).allInnerTexts(), db: db() });
  await shot(page, 'deactivate-dismissed');
  answer = 'accept';
  const before = db() as { act: number };
  if (before.act === 1) {
    const yes = page.locator('.modal').filter({ visible: true }).getByRole('button', { name: /yes|ok|deactivate|confirm/i }).first();
    if (await yes.count()) await yes.click(); else await gear('Deactivate Chart');
    await page.waitForTimeout(6000);
  }
  note('Deactivate (accepted)', { messages: await msgs(page), db: db() });
  await shot(page, 'deactivated');
  for (const [k, u] of [['templates', SPC_URL.templates], ['realtime', SPC_URL.realtime], ['dashboard', SPC_URL.dashboard]] as const) {
    await page.goto(u); await page.waitForTimeout(12_000);
    note(`after Deactivate: ${k}`, { panel: await page.locator(`#ChartPanel_${ID}`).count(), rowActions: await page.locator('tr.jqgrow').filter({ visible: true }).filter({ hasText: '1:17:49 PM' }).allInnerTexts() });
    await shot(page, `deactivated-${k}`);
  }
  const [tab] = await Promise.all([context.waitForEvent('page', { timeout: 5000 }).catch(() => null), page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`)]);
  void tab; await page.waitForTimeout(15_000);
  note('after Deactivate: direct chart URL', { panel: await page.locator(`#ChartPanel_${ID}`).count(), db: db(), text: (await page.locator('.page-content, #content').first().innerText().catch(() => '')).slice(0, 300) });
});
