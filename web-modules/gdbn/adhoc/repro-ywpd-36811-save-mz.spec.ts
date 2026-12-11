/**
 * One-off (QA owner, 2026-11-25): create the MZ (Manual GDBN-Z, Probing_Sequence -7) wafer for the YWPD-36811
 * reproduction. Manual GDBN on lot 73631 wafer 2 with YWPD-36811-Repro-Policy, ALL GDBN-Z WAFERS, SAVE TO YIELDWERX.
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/repro-ywpd-36811-save-mz.spec.ts
 */
import { expect, test } from '@playwright/test';
import { query, lit } from '@core/db';
import { ManualGdbnPage } from '@pages/index';

const POLICY = 'YWPD-36811-Repro-Policy';

test('Manual GDBN-Z lot 73631 wafer 2 with the YWPD-36811 repro policy, saved from All GDBN-Z Wafers', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const maxBefore = Number(query('select max(Wafer_Sequence) m from WAFER')[0]?.m ?? 0);
  const mg = new ManualGdbnPage(page);
  await mg.goto();
  await mg.selectHeader('CUSTOMER X', 'WAFER SORT', '4670', 'PREBAKE');
  await mg.selectLots(['73631']);
  await mg.selectWafers(['2']);
  await mg.selectPolicy(POLICY);
  await mg.calculate();
  await mg.waitForResult();
  await mg.openPanel('gdbn-z'); // ALL GDBN-Z WAFERS sits inside the GDBN-Z panel
  await page.getByTestId('all-gdbnz-wafer').click();
  const d = mg.panelDialog;
  await expect(d.getByTestId('btn-save-gdbnz-to-yieldwerx')).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => /Wafer ID:/.test(await d.innerText()), { timeout: 90_000, message: 'All GDBN-Z Wafers content' }).toBe(true);
  await page.screenshot({ path: 'reports/adhoc-output/ywpd-36811-all-gdbnz-wafers.png', fullPage: true });
  await mg.saveGdbnzToYieldwerx();
  const saved = (): { seq: number; good: number; yld: number }[] =>
    query(
      `select w.Wafer_Sequence seq, w.Good_Count good, w.Yield yld from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
        where l.Lot_ID = '73631' and l.Program_Name = 'PREBAKE' and l.Facility_ID = 'CUSTOMER X' and w.Wafer_ID = '2'
          and w.Probing_Sequence = -7 and w.Policy_Name = ${lit(POLICY)} and w.Wafer_Sequence > ${maxBefore}`,
    ).map((r) => ({ seq: Number(r.seq), good: Number(r.good), yld: Number(r.yld) }));
  await expect.poll(() => saved().length, { timeout: 180_000, intervals: [3_000], message: 'MZ wafer saved' }).toBeGreaterThan(0);
  const w = saved()[0]!;
  const bins = query(`select HBin_Number hb, count(*) n from prebake_001 where Wafer_Sequence = ${w.seq} and HBin_Number in (111, 113) group by HBin_Number`)
    .map((r) => `${r.hb}: ${r.n}`)
    .join(', ');
  console.log(`MZ ${w.seq}: Good_Count ${w.good}, Yield ${w.yld}, GDBN/GDBN-Z dies ${bins || 'none'}`);
});
