/** One-off (2026-11-26): does Manual PAT list the copy policy's rules for lot 73631 wafer 3 (TC-PAT-REG-027) vs wafer 6 (TC-029)? */
import { test } from '@playwright/test';
import { ManualPatPage, ManualPatResultPage } from '@pages/index';

for (const wafer of ['3', '6']) {
  test(`copy policy on 73631 wafer ${wafer}`, async ({ page }) => {
    test.setTimeout(6 * 60_000);
    const calls: string[] = [];
    page.on('response', async (r) => {
      if (/PAT\/(Get|Load|Bind).*Rule/i.test(r.url())) calls.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${(await r.text().catch(() => '')).slice(0, 300)}`);
    });
    const manual = new ManualPatPage(page);
    const result = new ManualPatResultPage(page);
    await manual.ensureOpen();
    await manual.selectFacility('CUSTOMER X');
    await manual.selectTestProgram('PREBAKE');
    await manual.selectLot('73631');
    await manual.selectOnlyWafer(wafer);
    await manual.selectPolicy('PAT-REG-CX-POL-STATIC-COPY');
    await manual.runPat();
    await page.waitForTimeout(20_000);
    console.log(`wafer ${wafer}: rules listed = ${JSON.stringify(await result.ruleNames())}`);
    for (const c of calls) console.log(`  ${c}`);
    await page.screenshot({ path: `reports/adhoc-output/probe-tc027-w${wafer}.png`, fullPage: true });
  });
}
