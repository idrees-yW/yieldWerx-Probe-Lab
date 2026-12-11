// Failure Summary: is every point shown twice in the visible page? (read-only)
import { test } from '@playwright/test';
import { SpcReportPage } from '../src/pages/SpcPages';
test('failure summary duplicates', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const r = new SpcReportPage(page);
  await r.open('failureSummary');
  await r.choose('SelectedDevices', ['4670']);
  await r.setDates('01/01/2022', '12/09/2026');
  await r.search();
  const info = await page.evaluate(() => {
    const vis = (e: Element) => (e as HTMLElement).offsetParent !== null && e.getClientRects().length > 0;
    const trs = [...document.querySelectorAll('tr')].filter((tr) => !tr.querySelector('table') && /^\s*73631\s*$/.test(tr.children[0]?.textContent ?? '') && /^\s*1\s*$/.test(tr.children[1]?.textContent ?? ''));
    const prebake = [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && (e.textContent ?? '').trim() === 'PREBAKE');
    return {
      rows_73631_w1: trs.length,
      visible: trs.filter(vis).length,
      tops: trs.map((t) => Math.round(t.getBoundingClientRect().top + window.scrollY)),
      prebakeHeaders: prebake.length,
      prebakeVisible: prebake.filter(vis).length,
      tables: [...document.querySelectorAll('table')].map((t) => ({ id: t.id, rows: t.querySelectorAll(':scope > tbody > tr, :scope > tr').length, visible: vis(t) })),
    };
  });
  console.log(JSON.stringify(info));
  await page.locator('text=PREBAKE').last().scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'reports/recon/pending/fs-second-prebake.png' });
});
