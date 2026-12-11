/**
 * One-off (QA owner, 2026-11-25): reproduce YWPD-36829 (after Down Grade + APPLY OTHER LOTS/WAFERS, SAVE ALL drops
 * every GDBN-re-binned die) and YWPD-36830 (Good_Count / BIN_SUMMARY when an applied position is a fail die).
 * 1. baseline: Manual GDBN, all source wafers of lots 73631 + 73632 (PREBAKE), YWPD-36811-Repro-Policy, SAVE ALL;
 * 2. bug flow: same selection, Down Grade / Scrap Die of 26,0 and 27,0 on lot 73631 wafer 1, APPLY, SAVE ALL.
 * Writes reports/adhoc-output/ywpd-36829-compare.json and prints a per-wafer comparison.
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/repro-ywpd-36829.spec.ts
 */
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { query, lit } from '@core/db';
import { originalWafers } from '@core/oracle';
import { ManualGdbnPage } from '@pages/index';

const POLICY = 'YWPD-36811-Repro-Policy';
const LOTS = ['73631', '73632'];
const DIES = [
  { x: 26, y: 0 },
  { x: 27, y: 0 },
];

type Mg = { seq: number; lot: string; wid: string; good: number };

const newMg = (after: number): Mg[] =>
  query(
    `select w.Wafer_Sequence seq, l.Lot_ID lot, w.Wafer_ID wid, w.Good_Count good from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where l.Program_Name = 'PREBAKE' and l.Facility_ID = 'CUSTOMER X' and w.Probing_Sequence = -6
        and w.Policy_Name = ${lit(POLICY)} and w.Wafer_Sequence > ${after} order by w.Wafer_Sequence`,
  ).map((r) => ({ seq: Number(r.seq), lot: String(r.lot), wid: String(r.wid), good: Number(r.good) }));

async function select(mg: ManualGdbnPage, seqs: number[]): Promise<void> {
  await mg.goto();
  await mg.selectHeader('CUSTOMER X', 'WAFER SORT', '4670', 'PREBAKE');
  await mg.selectLots(LOTS);
  await mg.selectWaferSequences(seqs);
  await mg.selectPolicy(POLICY);
  await mg.calculate();
  await mg.waitForResult();
}

test('reproduce YWPD-36829 / YWPD-36830', async ({ page }) => {
  test.setTimeout(40 * 60_000);
  const sources = LOTS.flatMap((lot) => originalWafers(lot).map((w) => ({ lot, wid: w.waferId, seq: w.seq })));
  const seqs = sources.map((s) => s.seq);
  const mg = new ManualGdbnPage(page);

  // 1. baseline
  const m0 = Number(query('select max(Wafer_Sequence) m from WAFER')[0]?.m ?? 0);
  await select(mg, seqs);
  await mg.saveAllToYieldwerx();
  await expect.poll(() => newMg(m0).length, { timeout: 300_000, intervals: [5_000], message: 'baseline MG wafers' }).toBe(sources.length);
  const baseline = newMg(m0);

  // 2. Down Grade + APPLY + SAVE ALL
  const m1 = Number(query('select max(Wafer_Sequence) m from WAFER')[0]?.m ?? 0);
  await select(mg, seqs);
  await mg.openDowngrade();
  expect(await mg.selectDowngradeDies(DIES), 'dies selected on the Down Grade chart').toBe(DIES.length);
  await page.screenshot({ path: 'reports/adhoc-output/ywpd-36829-downgrade-selected.png', fullPage: true });
  await mg.confirmDowngrade();
  const applied = await mg.clickApplyOtherLotsWafers();
  await page.screenshot({ path: 'reports/adhoc-output/ywpd-36829-after-apply.png', fullPage: true });
  console.log(`APPLY message: ${applied}`);
  await mg.saveAllToYieldwerx();
  await expect.poll(() => newMg(m1).length, { timeout: 300_000, intervals: [5_000], message: 'MG wafers after APPLY' }).toBe(sources.length);
  const after = newMg(m1);

  const die = (seq: number, x: number, y: number): { pf: string; hb: number } => {
    const r = query(`select PF_Flag pf, HBin_Number hb from prebake_001 where Wafer_Sequence = ${seq} and X = ${x} and Y = ${y}`)[0];
    return { pf: String(r?.pf), hb: Number(r?.hb) };
  };
  const gdbnDies = (mgSeq: number, srcSeq: number): string[] =>
    query(
      `select n.X x, n.Y y from prebake_001 n join prebake_001 s on s.X = n.X and s.Y = n.Y and s.Wafer_Sequence = ${srcSeq}
        where n.Wafer_Sequence = ${mgSeq} and n.HBin_Number = 111 and s.PF_Flag = 'P'`,
    ).map((r) => `${r.x},${r.y}`);
  const passCount = (seq: number): number => Number(query(`select count(*) n from prebake_001 where Wafer_Sequence = ${seq} and PF_Flag = 'P' and IsIncludeInYield = 1`)[0]?.n ?? 0);

  const rows = sources.map((s) => {
    const b = baseline.find((m) => m.lot === s.lot && m.wid === s.wid)!;
    const a = after.find((m) => m.lot === s.lot && m.wid === s.wid)!;
    const applied = DIES.map((d) => `${d.x},${d.y}: ${die(s.seq, d.x, d.y).pf}${die(s.seq, d.x, d.y).hb} -> ${die(a.seq, d.x, d.y).pf}${die(a.seq, d.x, d.y).hb}`);
    const bG = gdbnDies(b.seq, s.seq).filter((k) => !DIES.some((d) => `${d.x},${d.y}` === k));
    const aG = gdbnDies(a.seq, s.seq).filter((k) => !DIES.some((d) => `${d.x},${d.y}` === k));
    return { lot: s.lot, wafer: s.wid, source: s.seq, baselineMg: b.seq, applyMg: a.seq, baselineGdbnDies: bG, applyGdbnDies: aG, applied, applyGoodCount: a.good, applyDieTablePass: passCount(a.seq) };
  });
  fs.writeFileSync('reports/adhoc-output/ywpd-36829-compare.json', JSON.stringify(rows, null, 1));
  for (const r of rows)
    console.log(
      `${r.lot} w${r.wafer}: baseline MG ${r.baselineMg} GDBN [${r.baselineGdbnDies.join(' ')}] | after APPLY MG ${r.applyMg} GDBN [${r.applyGdbnDies.join(' ')}] | ${r.applied.join('; ')} | Good_Count ${r.applyGoodCount} vs die-table pass ${r.applyDieTablePass}`,
    );
});
