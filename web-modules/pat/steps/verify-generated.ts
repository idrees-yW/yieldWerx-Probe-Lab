/**
 * DB verification of a generated wafer (Manual PAT MP wafer, -5; automation P
 * wafer, -2) against the independent oracle of its source wafer. Shared by the
 * Manual PAT and Automate Business Rules steps. No step definitions here.
 */
import { query } from '@core/db';
import { binSummaryHard, columnFor, round2, type WaferOracle, type WaferRow } from '@core/oracle';
import { expect } from './fixtures';

export function expectCounts(gen: WaferRow, o: WaferOracle, label: string): void {
  expect.soft(Number(gen.Total_Unique_Dies), `${label}: Total_Unique_Dies = source`).toBe(Number(o.source.Total_Unique_Dies));
  expect.soft(Number(gen.Good_Count), `${label}: Good_Count = oracle`).toBe(o.good);
  expect.soft(round2(Number(gen.Yield)), `${label}: Yield = oracle`).toBe(round2(o.yield));
}

/** BIN_SUMMARY (hard bins, all sites): PAT bins = oracle fails; every other bin = source minus the fails taken from it. */
export function expectBinSummary(gen: WaferRow, o: WaferOracle, label: string): void {
  const src = binSummaryHard(o.source.Wafer_Sequence);
  const got = binSummaryHard(gen.Wafer_Sequence);
  const srcBinOfDie = new Map<string, number | null>();
  const column = o.rules[0]?.column;
  if (column) {
    const table = `${o.source.Program_Name.toLowerCase()}_001`;
    for (const d of query<{ X: number; Y: number; hb: number | null }>(`select X, Y, HBin_Number hb from ${table} where Wafer_Sequence=${o.source.Wafer_Sequence}`)) {
      srcBinOfDie.set(`${d.X},${d.Y}`, d.hb === null ? null : Number(d.hb));
    }
  }
  const expected = new Map(src);
  for (const f of o.fails) {
    const from = srcBinOfDie.get(`${f.X},${f.Y}`);
    if (from !== undefined && from !== null) expected.set(from, (expected.get(from) ?? 0) - 1);
    if (f.hb !== null) expected.set(f.hb, (expected.get(f.hb) ?? 0) + 1);
  }
  for (const [bin, n] of expected) if (n !== 0 || got.has(bin)) expect.soft(got.get(bin) ?? 0, `${label}: BIN_SUMMARY hard bin ${bin}`).toBe(n);
  for (const [bin, n] of got) if (!expected.has(bin)) expect.soft(n, `${label}: unexpected BIN_SUMMARY hard bin ${bin}`).toBe(0);
}

/** Die rows: PAT bins exactly where the oracle flags a die; the source bin everywhere else. */
export function expectDieBins(gen: WaferRow, o: WaferOracle, label: string): void {
  const table = `${gen.Program_Name.toLowerCase()}_001`;
  const rows = (seq: number): Map<string, { hb: number | null; sb: number | null }> =>
    new Map(
      query<{ X: number; Y: number; hb: number | null; sb: number | null }>(
        `select X, Y, HBin_Number hb, SBin_Number sb from ${table} where Wafer_Sequence=${seq}`,
      ).map((d) => [`${d.X},${d.Y}`, { hb: d.hb === null ? null : Number(d.hb), sb: d.sb === null ? null : Number(d.sb) }]),
    );
  const genDies = rows(gen.Wafer_Sequence);
  const srcDies = rows(o.source.Wafer_Sequence);
  const flagged = new Map(o.fails.map((f) => [`${f.X},${f.Y}`, f]));
  const diffs: string[] = [];
  for (const [xy, s] of srcDies) {
    const g = genDies.get(xy);
    if (!g) {
      diffs.push(`${xy} missing`);
      continue;
    }
    const f = flagged.get(xy);
    const exp = f ? { hb: f.hb, sb: f.sb } : s;
    if (g.hb !== exp.hb || g.sb !== exp.sb) diffs.push(`${xy}: expected HB${exp.hb}/SB${exp.sb} got HB${g.hb}/SB${g.sb}`);
  }
  expect.soft(diffs.slice(0, 20), `${label}: die bins vs oracle (${diffs.length} difference(s))`).toEqual([]);
  void columnFor;
}
