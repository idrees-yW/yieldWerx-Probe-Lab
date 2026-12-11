import { test } from '@playwright/test';
test('dom probe', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto('/Spc/Index?rs=local&p2=8&RequestType=ViewChart&isSpc=False');
  await page.waitForTimeout(15000);
  console.log(JSON.stringify(await page.evaluate(() => ({
    svgs: document.querySelectorAll('svg').length, canvases: document.querySelectorAll('canvas').length,
    hc: typeof (window as unknown as { Highcharts?: unknown }).Highcharts,
    xLabels: [...document.querySelectorAll('svg text')].map((t) => t.textContent).filter((s) => /\[\d+\]/.test(s ?? '')).slice(0, 30),
    gear: [...document.querySelectorAll('.panel-heading *, .portlet-title *, [class*=heading] *')].filter((e) => /cog|gear|setting/i.test(e.className + (e.getAttribute('title') ?? ''))).map((e) => e.outerHTML.slice(0, 300)),
  }))));
  await page.goto('/Spc/SBLSYLTemplateReport'); await page.waitForTimeout(5000);
  console.log(JSON.stringify(await page.locator('tr.jqgrow').first().evaluate((r) => [...r.querySelectorAll('a,form,input,button')].map((e) => e.outerHTML.slice(0, 260)))));
});
