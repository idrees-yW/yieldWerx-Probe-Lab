/** Does the "Realtime SPC Templates" spinner cover (#dim-cover) clear after Search, and after changing the page size? */
import { test } from '@playwright/test';

const EV = '../../docs/qa/spc-automation-suite/bugs/evidence/2026-11-28-dim-cover';

test('dim cover', async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
  const responses: string[] = [];
  page.on('response', (r) => { if (r.status() >= 400) responses.push(`${r.status()} ${r.url()}`); });
  const cover = page.locator('#dim-cover');
  const state = async (label: string): Promise<void> => {
    const v = await cover.isVisible().catch(() => false);
    console.log(`${label}: #dim-cover visible=${v}; grid rows=${await page.locator('tr.jqgrow').count()}`);
  };
  await page.goto('/');
  await page.waitForTimeout(8000);
  await state('after open');
  await page.evaluate(() => {
    const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
    if (s) { for (const o of [...s.options]) o.selected = o.text.trim() === '4670'; s.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await page.locator('input[value="Search"], button:has-text("Search")').filter({ visible: true }).first().click();
  for (const t of [5, 30, 60]) { await page.waitForTimeout(t === 5 ? 5000 : (t === 30 ? 25_000 : 30_000)); await state(`${t} s after Search`); }
  await page.screenshot({ path: `${EV}-1-after-search-60s.png` });
  await page.locator('select.ui-pg-selbox').filter({ visible: true }).first().selectOption('100').catch(() => undefined);
  for (const t of [5, 60, 120]) { await page.waitForTimeout(t === 5 ? 5000 : (t === 60 ? 55_000 : 60_000)); await state(`${t} s after page size 100`); }
  await page.screenshot({ path: `${EV}-2-after-page-size-120s.png` });
  console.log('CONSOLE ERRORS', JSON.stringify(errors.slice(0, 10)));
  console.log('HTTP >= 400', JSON.stringify(responses.slice(0, 10)));
});
