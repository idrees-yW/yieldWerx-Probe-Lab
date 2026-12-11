// Visible, paced reproduction (candidate 4): chart Filter Options "Show Points Between Selected Time" changes
// "Failure Occurrences" but not "Wafer Count". Template REPRO_ID (Yield By Wafer, Live after View Chart).
import { test } from '@playwright/test';
import { query } from '../src/core/db';
const ID = Number(process.env.REPRO_ID);
test('wafer count vs date filter', async ({ page }) => {
  test.setTimeout(600_000);
  const head = async (): Promise<string[]> => (await page.locator(`#ChartPanel_${ID}`).first().innerText()).match(/Wafer Count: \d+|Lot Count: \d+|Failure Occurrences: [^\n]*|Average Yield: [\d.%]+|No. of Wafers: \d+/g) ?? [];
  await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`);
  await page.locator(`#ChartPanel_${ID}`).first().waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(12_000);
  console.log('STEP 1 no filter:', JSON.stringify(await head()));
  await page.waitForTimeout(5000);
  if (!(await page.locator(`#tbFilterStartDate_${ID}`).isVisible())) await page.locator(`#collapseButton_${ID}`).click();
  await page.waitForTimeout(1500);
  // the dates are picked with the date picker (read-only inputs), then "Refresh Chart"
  await page.evaluate((id) => { const jq = (window as unknown as { jQuery: (s: string) => { datepicker: (m: string, d: Date) => void; trigger: (e: string) => void } }).jQuery; jq('#tbFilterStartDate_' + id).datepicker('setDate', new Date('02/14/2022')); jq('#tbFilterEndDate_' + id).datepicker('setDate', new Date('02/15/2022')); }, String(ID));
  console.log('STEP 2 Show Points Between Selected Time: 02/14/2022 - 02/15/2022');
  await page.waitForTimeout(5000);
  await page.locator('input[value="Refresh Chart"], [id^="btnRefreshChart"]').filter({ visible: true }).first().click();
  await page.waitForTimeout(10_000);
  console.log('STEP 3 after Refresh Chart:', JSON.stringify(await head()));
  const oracle = query(`select count(*) n from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id=r.SpcTemplateControlLimitId where c.SpcTemplateId=${ID} and r.FinishTime >= '2022-02-14' and r.FinishTime < '2022-02-16'`)[0];
  console.log('ORACLE wafers whose FinishTime is in 02/14-02/15/2022:', JSON.stringify(oracle));
  await page.locator(`#ChartPanel_${ID}`).first().screenshot({ path: `reports/recon/repro-${ID}-filter.png` });
  await page.waitForTimeout(12_000);
});
