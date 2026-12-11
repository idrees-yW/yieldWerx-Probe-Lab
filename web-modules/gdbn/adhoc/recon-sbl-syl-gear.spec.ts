import { test } from '@playwright/test';
test('gear + settings save', async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto('/sbyl/RealTimeSpc?isSpc=False'); await page.waitForTimeout(15000);
  const heading = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => (e.textContent ?? '').trim().startsWith('SBL Template') && e.children.length < 4).slice(0, 2).map((e) => e.parentElement?.outerHTML.slice(0, 1500)));
  console.log('HEADING', JSON.stringify(heading));
  await page.goto('/Spc/Index?rs=local&p2=8&RequestType=UpdateSettings&isSpc=False'); await page.waitForTimeout(12000);
  console.log('SETTINGS', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('button, input[type=button], input[type=submit], a.btn')].filter((e) => (e as HTMLElement).getBoundingClientRect().width > 0).map((e) => `${e.tagName}#${e.id}|${(e.textContent || (e as HTMLInputElement).value || '').trim()}`))));
  await page.screenshot({ path: 'reports/sbl-syl-recon/functions/19-update-settings.png', fullPage: true });
});
