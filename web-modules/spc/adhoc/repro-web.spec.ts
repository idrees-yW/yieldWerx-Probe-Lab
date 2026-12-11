// Visible proof in the web for a reproduced template (REPRO_ID): templates grid row, then View Chart (new tab) header
import { test } from '@playwright/test';
const ID = Number(process.env.REPRO_ID);
test('repro web view', async ({ page, context }) => {
  test.setTimeout(400_000);
  await page.goto('/');
  await page.getByText('Realtime SPC Templates').first().waitFor();
  await page.waitForTimeout(6000);
  const row = page.locator('tr.jqgrow').filter({ visible: true }).filter({ has: page.locator('td[aria-describedby$="_Id"]', { hasText: new RegExp(`^\s*${ID}\s*$`) }) }).first();
  console.log('GRID ROW', (await row.innerText()).replace(/\s+/g, ' '));
  await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(6000);
  await page.screenshot({ path: `reports/recon/repro-${ID}-grid.png`, fullPage: true });
  const [chart] = await Promise.all([context.waitForEvent('page'), row.getByText('View Chart').filter({ visible: true }).first().click()]);
  await chart.locator(`#ChartPanel_${ID}`).first().waitFor({ state: 'attached', timeout: 180_000 });
  await chart.waitForTimeout(15_000);
  console.log('CHART', JSON.stringify((await chart.locator(`#ChartPanel_${ID}`).first().innerText()).match(/SPC Rule: [^\n]*|Failure Occurrences: [^\n]*|SPC Lower Limit = [^\n]*|Wafer Count: \d+|Average Yield: [\d.%]+/g)));
  await chart.screenshot({ path: `reports/recon/repro-${ID}-chart.png`, fullPage: true });
  await chart.waitForTimeout(10_000);
});
test('repro web alarm tab', async ({ page }) => {
  test.skip(!process.env.REPRO_ALARM);
  test.setTimeout(400_000);
  await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`);
  await page.locator(`#ChartPanel_${ID}`).first().waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(8000);
  await page.locator(`#EditSettingsLink_ChartPanel_${ID}`).evaluate((a) => (a.closest('li.toolbar-link')?.querySelector('a[data-toggle="dropdown"]') as HTMLElement | null)?.click());
  await page.waitForTimeout(1500);
  await page.locator(`#EditSettingsLink_ChartPanel_${ID}`).click();
  const m = page.locator('.modal').filter({ visible: true }).first();
  await m.getByText('SPC Alarm Settings', { exact: true }).first().click();
  await page.waitForTimeout(2000);
  console.log('ALARM TAB', await m.locator('#SpcTemplate_AlarmEmailTo').inputValue(), '|', await m.locator('#SpcTemplate_AlertEmailCC').inputValue());
  await page.screenshot({ path: `reports/recon/repro-${ID}-alarm.png`, fullPage: true });
  await page.waitForTimeout(10_000);
  await m.getByRole('button', { name: 'Close' }).click();
});
