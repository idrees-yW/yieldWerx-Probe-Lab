/**
 * One-off (QA owner, 2026-11-25): recreate the YWPD-36811 evidence wafer. Manual GDBN on CUSTOMER X / WAFER SORT /
 * 4670 / PREBAKE lot 73631 wafer 2 with YWPD-36811-Repro-Policy, SAVE TO YIELDWERX; prints the saved MG wafer.
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/repro-ywpd-36811-save-mg.spec.ts
 */
import { expect, test } from '@playwright/test';
import { query, lit } from '@core/db';
import { ManualGdbnPage } from '@pages/index';

const POLICY = 'YWPD-36811-Repro-Policy';

test('Manual GDBN lot 73631 wafer 2 with the YWPD-36811 repro policy, saved', async ({ page }) => {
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
  await page.screenshot({ path: 'reports/adhoc-output/ywpd-36811-result-page.png', fullPage: true });
  await mg.saveToYieldwerx();
  const saved = (): { seq: number; good: number; yld: number }[] =>
    query(
      `select w.Wafer_Sequence seq, w.Good_Count good, w.Yield yld from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
        where l.Lot_ID = '73631' and l.Program_Name = 'PREBAKE' and l.Facility_ID = 'CUSTOMER X' and w.Wafer_ID = '2'
          and w.Probing_Sequence = -6 and w.Policy_Name = ${lit(POLICY)} and w.Wafer_Sequence > ${maxBefore}`,
    ).map((r) => ({ seq: Number(r.seq), good: Number(r.good), yld: Number(r.yld) }));
  await expect.poll(() => saved().length, { timeout: 180_000, intervals: [3_000], message: 'MG wafer saved' }).toBeGreaterThan(0);
  const w = saved()[0]!;
  const d = (x: number, y: number): string => {
    const r = query(`select PF_Flag pf, HBin_Number hb, SBin_Number sb from prebake_001 where Wafer_Sequence = ${w.seq} and X = ${x} and Y = ${y}`)[0];
    return r ? `${r.pf}/HB${r.hb}/SB${r.sb}` : 'absent';
  };
  const n111 = Number(query(`select count(*) n from prebake_001 where Wafer_Sequence = ${w.seq} and HBin_Number = 111`)[0]?.n ?? 0);
  console.log(`MG ${w.seq}: Good_Count ${w.good}, Yield ${w.yld}, dies at 111: ${n111}, die 4,14 = ${d(4, 14)}, die 30,21 = ${d(30, 21)}`);
});
