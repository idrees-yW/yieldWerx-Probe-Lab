// QA owner 2026-12-03: the window may have gone to sleep - open the chart, Refresh Charts, and check for the real-time points
import { test } from '@playwright/test';
import { query } from '../src/core/db';
test('refresh chart for real-time points', async ({ page }) => {
  test.setTimeout(600_000);
  const db = () => JSON.stringify(query(`select c.SpcTemplateId t, count(r.Id) n, max(r.WaferSequence) last from SpcTemplateControlLimit c left join SpcTemplateResult r on r.SpcTemplateControlLimitId=c.Id where c.SpcTemplateId in (219,221) group by c.SpcTemplateId`));
  console.log('db before', db());
  await page.goto('/Spc/index?isSpc=True');
  await page.locator('#btn-refresh-charts').waitFor({ timeout: 180_000 });
  await page.waitForTimeout(8000);
  const head = async () => (await page.locator('#ChartPanel_219').first().innerText().catch(() => '')).match(/Wafer Count: \d+|Lot Count: \d+|Failure Occurrences: [^\n]*/g);
  console.log('chart before refresh', JSON.stringify(await head()));
  await page.locator('#btn-refresh-charts').click();
  await page.waitForTimeout(15_000);
  console.log('chart after Refresh Charts', JSON.stringify(await head()));
  console.log('db after', db());
  await page.screenshot({ path: 'reports/recon/refresh-check.png', fullPage: true });
});
