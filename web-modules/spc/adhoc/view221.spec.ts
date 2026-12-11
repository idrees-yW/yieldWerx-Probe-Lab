import { test } from '@playwright/test';
import { query } from '../src/core/db';
test('view chart 221 -> Live', async ({ page }) => {
  test.setTimeout(400_000);
  await page.goto('/Spc/Index?rs=local&p2=221&RequestType=ViewChart&isSpc=True');
  await page.locator('#ChartPanel_221').first().waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(15_000);
  console.log('HEADER', (await page.locator('#ChartPanel_221').first().innerText()).match(/Lot Count: \d+|Wafer Count: \d+|Failure Occurrences: [^\n]*|Average Yield: [\d.%]+/g));
  console.log('DB', JSON.stringify(query(`select Id, RequestStatus from SpcTemplate where Id in (219,221)`)));
});
