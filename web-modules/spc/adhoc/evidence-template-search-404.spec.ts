/**
 * Evidence: "Realtime SPC Templates" > Search with an SPC template present -> POST /GenerateSPCTempateGridReport answers
 * 404 and the page-wide #dim-cover stays up, so no action of the grid (View Chart, Reject) can be clicked.
 * Creates one suite template from the desktop first (recorded in reports/spc-templates.json for the cleanup).
 */
import { test } from '@playwright/test';
import { closeReports, createTemplate, runReport } from '../src/core/spcDesktop';

const EV = '../../docs/qa/spc-automation-suite/bugs/evidence/2026-11-28-template-search-404';

test('template search 404', async ({ page }) => {
  test.setTimeout(1_200_000);
  runReport('Yield By Wafer/Screen');
  const t = createTemplate('Yield By Wafer/Screen', { chartTitle: 'SPC-REG-EVID-404', years: 5, alertsOnHistorical: false, email: 'muhammad.idrees@yieldwerx.com' });
  closeReports();
  console.log('TEMPLATE', t.id);
  const net: string[] = [];
  page.on('response', (r) => { if (/GenerateSPC|SPCTemplate|SpcTemplate/i.test(r.url())) net.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  await page.goto('/');
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${EV}-1-opened.png` });
  await page.evaluate(() => {
    const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
    if (s) { for (const o of [...s.options]) o.selected = o.text.trim() === '4670'; s.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await page.locator('input[value="Search"], button:has-text("Search")').filter({ visible: true }).first().click();
  await page.waitForTimeout(60_000);
  const cover = await page.locator('#dim-cover').isVisible().catch(() => false);
  console.log(`60 s after Search: #dim-cover visible=${cover}; rows=${await page.locator('tr.jqgrow').count()}`);
  await page.screenshot({ path: `${EV}-2-60s-after-search.png` });
  const view = page.locator('tr.jqgrow a', { hasText: 'View Chart' }).filter({ visible: true }).first();
  const clickResult = await view.click({ timeout: 15_000 }).then(() => 'clicked', (e: Error) => e.message.split('\n').find((l) => /intercepts/.test(l))?.trim() ?? e.message.split('\n')[0]);
  console.log(`View Chart click: ${clickResult}`);
  console.log('NETWORK', JSON.stringify(net));
});
