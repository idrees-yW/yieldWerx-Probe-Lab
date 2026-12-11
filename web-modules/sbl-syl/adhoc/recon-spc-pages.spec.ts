/**
 * Read-only recon of the SPC web pages (Closed Loop Monitoring > SPC): menu entries, page titles, controls (id, type,
 * label, options) and grid headers, plus a screenshot each. Navigates and reads only - no Save / Delete / Execute.
 */
import fs from 'node:fs';
import { test } from '@playwright/test';

const OUT = 'reports/spc-recon';

test('spc pages recon', async ({ page }) => {
  test.setTimeout(900_000);
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  // expand Closed Loop Monitoring > SPC and read its entries
  const spc = page.locator('a').filter({ hasText: /^\s*SPC\s*$/ }).first();
  await page.locator('a').filter({ hasText: /Closed Loop Monitoring/ }).first().click().catch(() => undefined);
  await spc.click().catch(() => undefined);
  await page.waitForTimeout(1500);
  const menu = await spc.locator('xpath=ancestor::li[1]').locator('ul a').evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? '').trim(), href: (a as HTMLAnchorElement).getAttribute('href') })));
  fs.writeFileSync(`${OUT}/menu.json`, JSON.stringify(menu, null, 1));
  console.log('MENU', JSON.stringify(menu));
  let i = 0;
  for (const m of menu) {
    if (!m.href || m.href === '#') continue;
    i++;
    await page.goto(m.href);
    await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined);
    await page.waitForTimeout(4000);
    const inv = await page.evaluate(() => {
      const vis = (e: Element): boolean => (e as HTMLElement).getBoundingClientRect().width > 0;
      const lab = (e: Element): string => {
        const id = e.id;
        const l = id ? document.querySelector(`label[for="${id}"]`) : null;
        return ((l?.textContent ?? e.closest('label')?.textContent ?? e.getAttribute('placeholder') ?? e.getAttribute('title') ?? (e as HTMLInputElement).value ?? '') as string).trim().slice(0, 60);
      };
      return {
        title: document.title,
        h: [...document.querySelectorAll('h1,h2,h3,.page-header,.breadcrumb')].filter(vis).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()).slice(0, 6),
        controls: [...document.querySelectorAll('input,select,button,textarea,a.btn')].filter(vis).map((e) => ({
          tag: e.tagName.toLowerCase(),
          type: (e as HTMLInputElement).type ?? '',
          id: e.id,
          name: e.getAttribute('name') ?? '',
          label: lab(e),
          text: (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
          options: e.tagName === 'SELECT' ? [...(e as HTMLSelectElement).options].map((o) => o.text.trim()).slice(0, 25) : undefined,
        })),
        gridHeaders: [...document.querySelectorAll('.ui-jqgrid-htable th, table thead th')].filter(vis).map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean),
        text: (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1500),
      };
    });
    fs.writeFileSync(`${OUT}/${String(i).padStart(2, '0')}-${m.text.replace(/[^A-Za-z0-9]+/g, '-')}.json`, JSON.stringify({ url: page.url(), ...inv }, null, 1));
    await page.screenshot({ path: `${OUT}/${String(i).padStart(2, '0')}-${m.text.replace(/[^A-Za-z0-9]+/g, '-')}.png`, fullPage: true });
    console.log('PAGE', m.text, page.url(), inv.title, inv.controls.length, 'controls', inv.gridHeaders.length, 'headers');
  }
});
