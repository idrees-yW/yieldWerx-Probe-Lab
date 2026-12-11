import { test } from '@playwright/test';
import fs from 'node:fs';
test('dashboard network', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const calls: string[] = [];
  page.on('response', async (r) => {
    if (r.request().resourceType() !== 'xhr' && r.request().resourceType() !== 'fetch') return;
    const body = await r.text().catch(() => '');
    calls.push(`${r.request().method()} ${r.url()} ${r.status()} | post ${(r.request().postData() ?? '').slice(0, 300)} | ${body.slice(0, 600)}`);
  });
  await page.goto('/Dashboard/IndexSbyl?isSpc=False');
  await page.waitForTimeout(4000);
  calls.push('--- search with no device ---');
  await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).filter({ visible: true }).first().click();
  await page.waitForTimeout(8000);
  calls.push('--- click row ---');
  await page.locator('tr.jqgrow').first().locator('td').nth(2).click();
  await page.waitForTimeout(12000);
  await page.screenshot({ path: 'reports/sbl-syl-recon/dashboard/20-nodevice-rowclick.png', fullPage: true });
  calls.push('--- dblclick row ---');
  await page.locator('tr.jqgrow').first().locator('td').nth(2).dblclick();
  await page.waitForTimeout(12000);
  await page.screenshot({ path: 'reports/sbl-syl-recon/dashboard/21-dblclick.png', fullPage: true });
  fs.writeFileSync('reports/sbl-syl-recon/dashboard/net.txt', calls.join('\n'));
  console.log(calls.join('\n').slice(0, 6000));
});
