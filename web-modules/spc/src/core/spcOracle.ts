/**
 * Independent oracle for SPC Yield templates, computed from the die table (never from the SPC tables or the chart).
 *
 *   Total Units of a wafer = dies with IsIncludeInYield = 1      (YWPD-TC-7035 / 7037)
 *   Passed Units           = those dies with PF_Flag = 'P'        ("Yield Calculation On: All Passed Bins")
 *   Yield                  = Passed Units / Total Units x 100     (YWPD-TC-7033 / 7036)
 *   lot point              = sum of its wafers' Passed / sum of its wafers' Total
 *   Rule9 "Yield drops from <v>%": a point fails when its yield < v; the chart draws LCL = v
 *
 * Wafer set of a template = its Facility / Work Center / Device / Test Program, active wafers, one per (lot, Wafer_ID):
 * the merged copy (Probing_Sequence -1, label "M") when one exists, else the first pass (1). Verified 2026-11-28 on
 * template 127: wafer 1 of lot 73631 = 680 / 741 = 91.768 (SpcTemplateResult 1074), wafer 5 uses its merged copy 1080.
 */
import { lit, query, type Row } from './db';

export interface TemplateRow extends Row {
  Id: number;
  Type: string;
  Facility: string;
  WorkCenter: string;
  Devices: string;
  TestPrograms: string;
  GroupBy: string;
  SpcRuleValues: string | null;
  RequestStatus: string;
}
export function template(id: number): TemplateRow {
  const r = query<TemplateRow>(`select Id, Type, Facility, WorkCenter, Devices, TestPrograms, GroupBy, SpcRuleValues, RequestStatus from SpcTemplate where Id = ${Number(id)}`)[0];
  if (!r) throw new Error(`SpcTemplate ${id} not found`);
  return r;
}
/** die table of a test program: non-alphanumerics become "_" + "_001" */
export function dieTable(testProgram: string): string {
  const t = `${testProgram.replace(/[^A-Za-z0-9]/g, '_')}_001`;
  if (!/^[A-Za-z0-9_]+$/.test(t)) throw new Error(`unexpected die table ${t}`);
  return `[${t}]`;
}
export interface WaferPoint {
  seq: number;
  lot: string;
  lotSeq: number;
  waferId: string;
  probe: number;
  total: number;
  passed: number;
  yield: number;
}
const round3 = (v: number): number => Math.round(v * 1000) / 1000;

export function waferPoints(t: TemplateRow): WaferPoint[] {
  const ws = query(
    `select w.Wafer_Sequence s, l.Lot_ID lot, l.Lot_Sequence ls, w.Wafer_ID wid, w.Probing_Sequence ps, w.Wafer_Start_Time st
       from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where upper(l.Facility_ID) = upper(${lit(t.Facility)}) and l.Work_Center = ${lit(t.WorkCenter)} and l.Part_Type = ${lit(t.Devices)}
        and l.Program_Name = ${lit(t.TestPrograms)} and isnull(w.IsActive, 1) = 1 and w.Probing_Sequence in (1, -1)
      order by l.Lot_ID, w.Wafer_Start_Time`,
  );
  const pick = new Map<string, (typeof ws)[number]>();
  for (const w of ws) {
    const k = `${String(w.ls)}|${String(w.wid)}`;
    const cur = pick.get(k);
    if (!cur || Number(w.ps) === -1) pick.set(k, w);
  }
  const table = dieTable(t.TestPrograms);
  return [...pick.values()].map((w) => {
    const c = query(`select count(*) total, sum(case when PF_Flag = 'P' then 1 else 0 end) passed from ${table} where Wafer_Sequence = ${Number(w.s)} and IsIncludeInYield = 1`)[0]!;
    const total = Number(c.total);
    const passed = Number(c.passed);
    return { seq: Number(w.s), lot: String(w.lot), lotSeq: Number(w.ls), waferId: String(w.wid), probe: Number(w.ps), total, passed, yield: round3((100 * passed) / total) };
  });
}
export interface LotPoint {
  lot: string;
  total: number;
  passed: number;
  yield: number;
  wafers: number;
}
export function lotPoints(t: TemplateRow): LotPoint[] {
  const by = new Map<string, LotPoint>();
  for (const w of waferPoints(t)) {
    const l = by.get(w.lot) ?? { lot: w.lot, total: 0, passed: 0, yield: 0, wafers: 0 };
    l.total += w.total;
    l.passed += w.passed;
    l.wafers += 1;
    by.set(w.lot, l);
  }
  return [...by.values()].map((l) => ({ ...l, yield: round3((100 * l.passed) / l.total) }));
}
export interface Totals {
  lots: number;
  wafers: number;
  passed: number;
  failed: number;
  total: number;
  averageYield: number;
  threshold: number;
  failures: number;
}
/** chart header / Data Summary totals and the Rule9 failure count, from the die table */
export function totals(t: TemplateRow): Totals {
  const ws = waferPoints(t);
  const passed = ws.reduce((a, w) => a + w.passed, 0);
  const total = ws.reduce((a, w) => a + w.total, 0);
  const threshold = Number(t.SpcRuleValues ?? NaN);
  const points = /Lot/i.test(t.GroupBy) ? lotPoints(t).map((l) => l.yield) : ws.map((w) => w.yield);
  return {
    lots: new Set(ws.map((w) => w.lot)).size,
    wafers: ws.length,
    passed,
    failed: total - passed,
    total,
    averageYield: (100 * passed) / total,
    threshold,
    failures: points.filter((y) => y < threshold).length,
  };
}
export interface StoredResult extends Row {
  WaferSequence: number | null;
  LotId: string;
  WaferId: string | null;
  TotalUnits: number;
  GoodUnits: number;
  Yield: number;
  IsFailed: boolean;
}
export function storedResults(id: number): StoredResult[] {
  return query<StoredResult>(
    `select r.WaferSequence, r.LotId, r.WaferId, r.TotalUnits, r.GoodUnits, r.Yield, r.IsFailed
       from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId
      where c.SpcTemplateId = ${Number(id)} order by r.Id`,
  );
}
