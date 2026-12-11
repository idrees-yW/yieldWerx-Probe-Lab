import { test } from '@playwright/test';
test('hc probe', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto('/Spc/Index?rs=local&p2=8&RequestType=ViewChart&isSpc=False');
  await page.waitForTimeout(15000);
  const dump = () => page.evaluate(() => {
    const hc = (window as unknown as { Highcharts: { charts: ({ series: { name: string; visible: boolean; data: { y: number | null; category?: string }[]; xData?: number[]; yData?: (number | null)[] }[]; xAxis: { categories?: string[] }[] } | undefined)[] } }).Highcharts;
    return hc.charts.map((c) => c ? { cats: c.xAxis[0]?.categories?.length, catsSample: c.xAxis[0]?.categories?.slice(0, 5), series: c.series.map((s) => ({ n: s.name, v: s.visible, data: s.data.length, y: (s.yData ?? []).filter((v) => v !== null).length })) } : null);
  });
  console.log('ALL', JSON.stringify(await dump()));
  await page.locator('input[name="rdFilterPassFail_8"][value="limit1"], #rdFilterPassFail_8[value="limit1"]').first().check();
  await page.locator('#btnRefreshFilter_8').click();
  await page.waitForTimeout(8000);
  console.log('LIMIT1', JSON.stringify(await dump()));
});
