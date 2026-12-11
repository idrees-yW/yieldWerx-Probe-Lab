/** Recon (no state change): dashboard row -> Wafer Processed List Per Device -> Hold dialog -> Cancel. */
import { test } from '@playwright/test';
import { SblSylDashboardPage } from '../src/pages/SblSylPages';

test('hold/release recon', async ({ page }) => {
  test.setTimeout(240_000);
  const d = new SblSylDashboardPage(page);
  await d.open();
  await d.criteria(['4670'], '01/01/2022');
  await d.search();
  await d.row('SBLSYL-REG-CX-WAFER').click();
  await page.waitForTimeout(15_000);
  const dump = await page.evaluate(() => {
    const vis = (e: Element): boolean => (e as HTMLElement).getBoundingClientRect().width > 0;
    const heading = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /Wafer Processed List Per Device/.test(e.textContent ?? ''));
    const box = heading?.closest('.box, .portlet, .panel, .ui-jqgrid')?.parentElement ?? null;
    const grids = [...document.querySelectorAll('table.ui-jqgrid-btable')].filter(vis).map((t) => ({ id: t.id, rows: [...t.querySelectorAll('tr.jqgrow')].map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)) }));
    const buttons = [...document.querySelectorAll('button, input[type=button], input[type=submit], a.btn')].filter((b) => /^(Hold|Release)$/i.test(((b as HTMLInputElement).value || b.textContent || '').trim())).map((b) => `${b.tagName}#${b.id}|${((b as HTMLInputElement).value || b.textContent || '').trim()}|disabled=${(b as HTMLButtonElement).disabled}`);
    return { headingFound: !!heading, box: box?.className ?? null, grids, buttons };
  });
  console.log('DUMP', JSON.stringify(dump));
  // tick lot 73631 in the processed-list grid and open Hold, then Cancel
  const row = page.locator('table.ui-jqgrid-btable tr.jqgrow').filter({ has: page.locator('td', { hasText: /^\s*73631\s*$/ }) }).filter({ visible: true }).last();
  await row.locator('input[type=checkbox]').first().check();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: /^Hold$/ }).or(page.locator('input[value="Hold"]')).filter({ visible: true }).first().click();
  await page.waitForTimeout(3000);
  const modal = await page.evaluate(() => {
    const m = [...document.querySelectorAll('.modal')].find((e) => (e as HTMLElement).getBoundingClientRect().width > 0 && /Disposition/.test(e.textContent ?? ''));
    if (!m) return null;
    return { id: m.id, title: (m.querySelector('.modal-title, h4, h3')?.textContent ?? '').trim(), text: (m.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200), controls: [...m.querySelectorAll('textarea, input, button')].map((c) => `${c.tagName}#${c.id}|${((c as HTMLInputElement).value || c.textContent || '').trim().slice(0, 20)}`) };
  });
  console.log('MODAL', JSON.stringify(modal));
  await page.screenshot({ path: 'reports/hold-dialog.png' });
  await page.getByRole('button', { name: /^Cancel$/ }).filter({ visible: true }).last().click().catch(() => undefined);
});
