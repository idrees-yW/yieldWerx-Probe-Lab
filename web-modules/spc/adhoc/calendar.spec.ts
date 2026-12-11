// QA owner video 2026-12-03 15:29: the date picker (calendar) opens only on MR2. Click every SPC date field and record
// whether a usable calendar (a visible picker with day cells) appears. Evidence -> docs/qa/spc-automation-suite/bugs/evidence/
import fs from 'node:fs';
import { test, type Page } from '@playwright/test';

const EV = '../../docs/qa/spc-automation-suite/bugs/evidence/2026-12-03-calendar';
fs.mkdirSync(EV, { recursive: true });
const LIVE = Number(process.env.CAL_ID ?? 224);
async function probe(page: Page, screen: string, sel: string): Promise<Record<string, unknown>> {
  const input = page.locator(sel).filter({ visible: true }).first();
  if (!(await input.count())) return { screen, field: sel, present: false };
  await input.scrollIntoViewIfNeeded();
  await input.click();
  await page.waitForTimeout(1500);
  const pickers = await page.evaluate(() => [...document.querySelectorAll('.datepicker, .ui-datepicker, .bootstrap-datetimepicker-widget, .daterangepicker')]
    .filter((e) => (e as HTMLElement).offsetParent !== null || getComputedStyle(e).display === 'block')
    .map((e) => { const r = e.getBoundingClientRect(); return { cls: e.className.toString().slice(0, 80), w: Math.round(r.width), h: Math.round(r.height), dayCells: e.querySelectorAll('td.day, td[data-handler="selectDay"], td a.ui-state-default').length, title: (e.querySelector('.datepicker-switch, .ui-datepicker-title, th.switch')?.textContent ?? '').trim() }; }));
  const usable = pickers.some((p) => p.dayCells > 0 && p.h > 100);
  const out = { screen, field: sel, value: await input.inputValue(), readonly: await input.evaluate((e) => (e as HTMLInputElement).readOnly), pickers, usable };
  await page.screenshot({ path: `${EV}/${screen.replace(/\W+/g, '-')}-${sel.replace(/\W+/g, '')}.png` });
  await page.keyboard.press('Escape');
  await page.locator('h1, .page-title, h2').first().click().catch(() => undefined);
  await page.waitForTimeout(600);
  return out;
}

test('which SPC date fields open a calendar', async ({ page }) => {
  test.setTimeout(900_000);
  const rows: Record<string, unknown>[] = [];
  const go = async (url: string, wait: string): Promise<void> => { await page.goto(url); await page.locator(wait).first().waitFor({ state: 'attached', timeout: 180_000 }); await page.waitForTimeout(8000); };
  await go('/', '#FromDate');
  rows.push(await probe(page, 'SPC Template', '#FromDate'), await probe(page, 'SPC Template', '#ToDate'));
  await go('/Reports/SPCFailuresSummaryReport', '#FromDate');
  rows.push(await probe(page, 'Failure Summary', '#FromDate'), await probe(page, 'Failure Summary', '#ToDate'));
  await go('/Reports/MR2', '#FromDate');
  rows.push(await probe(page, 'MR2', '#FromDate'), await probe(page, 'MR2', '#ToDate'));
  for (const [screen, url] of [['Realtime SPC chart filter', '/Spc/index?isSpc=True'], ['View Chart filter', `/Spc/Index?rs=local&p2=${LIVE}&RequestType=ViewChart&isSpc=True`]] as const) {
    await go(url, `#ChartPanel_${LIVE}`);
    if (!(await page.locator(`#tbFilterStartDate_${LIVE}`).isVisible())) await page.locator(`#collapseButton_${LIVE}`).click().catch(() => undefined);
    await page.waitForTimeout(1000);
    rows.push(await probe(page, screen, `#tbFilterStartDate_${LIVE}`), await probe(page, screen, `#tbFilterEndDate_${LIVE}`));
  }
  fs.writeFileSync(`${EV}/results.json`, JSON.stringify(rows, null, 1));
  for (const r of rows) console.log('CAL', JSON.stringify(r).slice(0, 400));
});
