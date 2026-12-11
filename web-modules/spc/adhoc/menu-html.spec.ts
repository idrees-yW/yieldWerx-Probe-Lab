import { test } from '@playwright/test';
test('chart header html', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/Spc/index?isSpc=True');
  await page.locator('#ChartPanel_219').first().waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(8000);
  const h = await page.evaluate(() => { const o = [...document.querySelectorAll('a, i')].find((e) => e.textContent?.trim() === 'Options'); let p = o?.parentElement; for (let i = 0; i < 6 && p && !/heading|header|title/.test(p.className); i++) p = p.parentElement; return p?.outerHTML.replace(/\s+/g, ' ') ?? 'none'; });
  console.log('HEADER', h.slice(0, 4000));
  console.log('FAV', await page.evaluate(() => [...document.querySelectorAll('[onclick*="avo"], [href*="avo"], [id*="avo"], [title*="avo"]')].map((e) => e.outerHTML.slice(0, 300)).join(' || ')));
});
