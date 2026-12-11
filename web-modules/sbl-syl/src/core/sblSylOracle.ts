/**
 * Independent SBL/SYL oracle. It reads only the die table, WAFER/LOT and the rule's own settings (SBYL_Rules), and
 * recomputes what the application shows and stores (SpcTemplate, V_BI_SBLSYL). The application's formulas
 * (QA owner decision 2026-11-26: "use formulas from application") were read from its Calculate dialog and pinned
 * against its stored values on build 4.2.27.22023:
 *
 *  Calculate dialog (initial limits), last N wafers listed in SBYL_Rules.CalculateSBLMeanLastNoOfDataValues:
 *    per-wafer %  = fail-bin dies / TESTED dies (untested device-map dies, NULL bin, excluded)
 *    Mean         = sum(fail-bin dies) / sum(tested dies);  Stdev = population stdev of the per-wafer %
 *    Median / IQR = quartiles at position (n+1)p
 *    classic SBLk = Mean + sigma_k * Stdev;      robust SBLk = Median + sigma_k * IQR / 1.35
 *    classic SYLk = InitialSYLMean - |sigma_k| * InitialSYLStdev
 *    robust  SYLk = InitialSYLMedian - |sigma_k| * InitialSYLIQR / 1.35
 *  Stored per point (V_BI_SBLSYL.ACTUAL_YIELD): bin % over ALL unique dies (untested device-map dies included).
 *  Recalculation: after every SBLNoOfData / SYLNoOfData points ("Data Summary of Sample (N Points)") the limits
 *    become centre +/- sigma_k * spread of the previous N stored points (classic: mean / population stdev;
 *    robust: median / IQR / 1.35).
 *  Flag: SBL_SYL_FLAG = 1 when the point is beyond limit 1 or limit 2; Failure Occurrences count each failing point
 *    once, at its worst level.
 */
import { lit, query, type Row } from './db';

export interface RuleRow extends Row {
  ID: number;
  Rule_Name: string;
  MonitorBy: string;
  Test_Program: string;
  PassBinNumbers: string;
  FailBinNumbers: string;
}
export interface Mismatch {
  what: string;
  app: string;
  oracle: string;
}

export const r3 = (x: number): number => Math.round(x * 1000) / 1000;
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
export const popSd = (xs: number[]): number => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};
/** quartile at position (n+1)p, linear between neighbours, clamped to the ends */
export const qNp1 = (xs: number[], p: number): number => {
  const a = [...xs].sort((x, y) => x - y);
  const pos = (a.length + 1) * p;
  if (pos <= 1) return a[0]!;
  if (pos >= a.length) return a.at(-1)!;
  const lo = Math.floor(pos);
  return a[lo - 1]! + (a[lo]! - a[lo - 1]!) * (pos - lo);
};
const iqr = (xs: number[]): number => qNp1(xs, 0.75) - qNp1(xs, 0.25);
const truthy = (v: unknown): boolean => v === true || v === 1 || v === '1' || v === 'True';

export function rule(name: string): RuleRow {
  const r = query<RuleRow>(`select * from SBYL_Rules where Rule_Name = ${lit(name)}`)[0];
  if (!r) throw new Error(`SBL/SYL rule ${name} not found in SBYL_Rules`);
  return r;
}
const bins = (s: unknown): number[] => String(s ?? '').split(',').filter(Boolean).map(Number);
const dieTable = (r: RuleRow, seq?: number): string => {
  // a device-level rule (Test Program "ALL") mixes test programs: use the wafer's own program when known
  const own = seq === undefined ? undefined : query(`select l.Program_Name p from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Wafer_Sequence = ${seq}`)[0]?.p;
  const tp = String(own ?? r.Test_Program);
  // die tables are named <test program>_001 with every non-alphanumeric character replaced by "_"
  // (prebake_001; MP6908GJ_R12_ACCO_QUAD_PKC_FT_pgs_001); SQL Server names are case-insensitive here
  const t = `${tp.replace(/[^A-Za-z0-9]/g, '_')}_001`;
  if (!/^[A-Za-z0-9_]+$/.test(t)) throw new Error(`unexpected die table name ${t}`);
  return `[${t}]`;
};

export interface WaferStats {
  seq: number;
  total: number;
  tested: number;
  fail: number;
  pass: number;
}
const cache = new Map<string, WaferStats>();
/** unique X/Y dies included in yield (last reading per die); NULL bin = untested device-map die */
export function waferStats(r: RuleRow, seq: number): WaferStats {
  const key = `${r.ID}:${seq}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const dies = query(`select X, Y, HBin_Number hb from ${dieTable(r, seq)} where Wafer_Sequence = ${seq} and IsIncludeInYield = 1`);
  // Final Test units have no X/Y: each row is one unit; the application divides by the screen's Part_Count
  const noXY = dies.length > 0 && dies.every((d) => d.X === null && d.Y === null);
  const byXY = new Map<string, number | null>();
  dies.forEach((d, i) => byXY.set(noXY ? `u${i}` : `${String(d.X)},${String(d.Y)}`, d.hb === null ? null : Number(d.hb)));
  const sum = noXY ? query(`select Part_Count n, Good_Count g from WAFER where Wafer_Sequence = ${seq}`)[0] : undefined;
  const partCount = sum ? Number(sum.n) : NaN;
  const goodCount = sum ? Number(sum.g) : NaN; // Final Test SYL = Good_Count / Part_Count
  const all = [...byXY.values()];
  const f = bins(r.FailBinNumbers);
  const p = bins(r.PassBinNumbers);
  const s: WaferStats = {
    seq,
    total: Number.isFinite(partCount) && partCount > 0 ? partCount : all.length,
    tested: all.filter((b) => b !== null).length,
    fail: all.filter((b) => b !== null && f.includes(b)).length,
    pass: Number.isFinite(goodCount) ? goodCount : all.filter((b) => b !== null && p.includes(b)).length,
  };
  cache.set(key, s);
  return s;
}

export interface Limits {
  l1: number;
  l2: number;
  filtered?: number;
  totalDies?: number;
  mean?: number;
  stdev?: number;
  median?: number;
  iqr?: number;
}
/** what the Calculate dialog shows for the rule (initial limits) */
export function calculateDialog(r: RuleRow, chart: 'SBL' | 'SYL'): Limits {
  if (chart === 'SYL') {
    const robust = truthy(r.IsSylRobustStatisticsCalculation);
    const c = Number(robust ? r.InitialSYLMedianValue : r.InitialSYLMeanValue);
    const sp = robust ? Number(r.InitialSYLIQRValue) / 1.35 : Number(r.InitialSYLStdevValue);
    return { l1: r3(c - Math.abs(Number(r.SYLSignamValue)) * sp), l2: r3(c - Math.abs(Number(r.SYL2SignamValue)) * sp) };
  }
  const seqs = bins(r.CalculateSBLMeanLastNoOfDataValues);
  const ws = seqs.map((s) => waferStats(r, s));
  const F = ws.reduce((a, w) => a + w.fail, 0);
  const T = ws.reduce((a, w) => a + w.tested, 0);
  const pcts = ws.map((w) => (100 * w.fail) / w.tested);
  const m = r3((100 * F) / T);
  const sd = r3(popSd(pcts));
  const med = r3(qNp1(pcts, 0.5));
  const q = r3(iqr(pcts));
  const robust = truthy(r.IsSblRobustStatisticsCalculation);
  const [c, sp] = robust ? [med, q / 1.35] : [m, sd];
  return { l1: r3(c + Number(r.SBLSignamValue) * sp), l2: r3(c + Number(r.SBL2SignamValue) * sp), filtered: F, totalDies: T, mean: m, stdev: sd, median: med, iqr: q };
}

export interface Point extends Row {
  t: string;
  s: number;
  ls: number;
  lot: string;
  w: string;
  y: number;
  flag: number;
  b1: number | null;
  b2: number | null;
  y1: number | null;
  y2: number | null;
}
export const points = (r: RuleRow, chart: 'SBL' | 'SYL'): Point[] =>
  query<Point>(
    `select ALARM_TYPE t, YW_WAFER_SEQ s, YW_LOT_SEQ ls, LOT_ID lot, WAFER_ID w, ACTUAL_YIELD y, SBL_SYL_FLAG flag, YW_SBL1_LIMIT_VALUE b1, YW_SBL2_LIMIT_VALUE b2, YW_SYL1_LIMIT_VALUE y1, YW_SYL2_LIMIT_VALUE y2
       from V_BI_SBLSYL where ALARM_INFO = ${lit(r.Rule_Name)} and ALARM_TYPE like '${chart}%' order by DataOrder`,
  );

/** source (non-generated, active) wafers of a lot: the "Pre PAT Final Probe (Probe Pass 1 or M)" data */
export function lotWafers(lotSeq: number): number[] {
  // one wafer per Wafer_ID: its merged copy (Probing_Sequence -1, "M") when one exists, else the first pass (1)
  const ws = query(`select Wafer_ID id, Wafer_Sequence s, Probing_Sequence ps from WAFER where Lot_Sequence = ${lotSeq} and isnull(IsActive, 1) = 1 and Probing_Sequence in (1, -1)`);
  const byId = new Map<string, { s: number; ps: number }>();
  for (const w of ws) {
    const cur = byId.get(String(w.id));
    if (!cur || Number(w.ps) === -1) byId.set(String(w.id), { s: Number(w.s), ps: Number(w.ps) });
  }
  return [...byId.values()].map((v) => v.s);
}
/** dies behind one point: one wafer (Monitor By Wafer) or every source wafer of the lot (Monitor By Lot) */
export function pointStats(r: RuleRow, p: Pick<Point, 's' | 'ls'>): { units: (chart: 'SBL' | 'SYL') => number; total: number } {
  const ws = p.s ? [waferStats(r, Number(p.s))] : lotWafers(Number(p.ls)).map((s) => waferStats(r, s));
  return { units: (c) => ws.reduce((a, w) => a + (c === 'SBL' ? w.fail : w.pass), 0), total: ws.reduce((a, w) => a + w.total, 0) };
}
/** per-point value: bin % over ALL unique dies of the wafer (or of the lot) */
export function pointValue(r: RuleRow, chart: 'SBL' | 'SYL', p: Pick<Point, 's' | 'ls'>): number {
  const st = pointStats(r, p);
  return (100 * st.units(chart)) / st.total;
}

/** TC-031: every point's value and flag; header totals and failure occurrences */
export function checkPoints(r: RuleRow, chart: 'SBL' | 'SYL'): { mismatches: Mismatch[]; wafers: number; lots: number; units: number; other: number; average: number; occ1: number; occ2: number } {
  const ps = points(r, chart);
  const mismatches: Mismatch[] = [];
  let units = 0;
  let total = 0;
  let occ1 = 0;
  let occ2 = 0;
  for (const p of ps) {
    const st = pointStats(r, p);
    const v = r3(pointValue(r, chart, p));
    const raw = chart === 'SBL' ? [p.b1, p.b2] : [p.y1, p.y2];
    // Lot / Screen points store NULL limits (2026-11-27): their limits come from the rule itself
    const lot = raw[0] === null || raw[0] === undefined || String(raw[0]) === '' ? lotInitialLimits(r, chart) : undefined;
    const [l1, l2] = lot ? [lot.l1, lot.l2] : [Number(raw[0]), Number(raw[1])];
    const beyond1 = chart === 'SBL' ? v > l1 : v < l1;
    const beyond2 = chart === 'SBL' ? v > l2 : v < l2;
    if (beyond2) occ2++;
    else if (beyond1) occ1++;
    if (Math.abs(v - Number(p.y)) > 0.001) mismatches.push({ what: `${chart} value lot ${p.lot} wafer ${p.w}`, app: String(p.y), oracle: String(v) });
    if ((beyond1 || beyond2 ? 1 : 0) !== Number(p.flag)) mismatches.push({ what: `${chart} flag lot ${p.lot} wafer ${p.w} (limits ${l1}/${l2})`, app: String(p.flag), oracle: String(beyond1 || beyond2 ? 1 : 0) });
    units += st.units(chart);
    total += st.total;
  }
  // the header's "Wafer Count" counts wafers; a Lot rule has one point per lot, so count the wafers of those lots
  const wafers = ps.reduce((a, p) => a + (p.s ? 1 : lotWafers(Number(p.ls)).length), 0);
  return { mismatches, wafers, lots: new Set(ps.map((p) => p.lot)).size, units, other: total - units, average: r3((100 * units) / total), occ1, occ2 };
}

/** TC-030: limits per point, first sample from Calculate, later samples from the previous N points */
export function checkRollingLimits(r: RuleRow, chart: 'SBL' | 'SYL'): Mismatch[] {
  const ps = points(r, chart);
  const n = Number(chart === 'SBL' ? r.SBLNoOfData : r.SYLNoOfData) || 6;
  const robust = truthy(chart === 'SBL' ? r.IsSblRobustStatisticsCalculation : r.IsSylRobustStatisticsCalculation);
  const k1 = chart === 'SBL' ? Number(r.SBLSignamValue) : -Math.abs(Number(r.SYLSignamValue));
  const k2 = chart === 'SBL' ? Number(r.SBL2SignamValue) : -Math.abs(Number(r.SYL2SignamValue));
  const vals = ps.map((p) => pointValue(r, chart, p));
  const init = calculateDialog(r, chart);
  let e1 = init.l1;
  let e2 = init.l2;
  const out: Mismatch[] = [];
  ps.forEach((p, i) => {
    if (i > 0 && i % n === 0) {
      const win = vals.slice(i - n, i);
      const c = robust ? qNp1(win, 0.5) : mean(win);
      const sp = robust ? iqr(win) / 1.35 : popSd(win);
      e1 = c + k1 * sp;
      e2 = c + k2 * sp;
    }
    const g1 = Number(chart === 'SBL' ? p.b1 : p.y1);
    const g2 = Number(chart === 'SBL' ? p.b2 : p.y2);
    if (Math.abs(g1 - e1) > 0.004 || Math.abs(g2 - e2) > 0.004) out.push({ what: `${chart} limits point ${i + 1} (lot ${p.lot} wafer ${p.w})`, app: `${g1}/${g2}`, oracle: `${r3(e1)}/${r3(e2)}` });
  });
  return out;
}

/** SBL/SYL Dashboard row: lots, wafers, failed lots, failed wafers (distinct, from the stored points) */
export function dashboardCounts(r: RuleRow): { lots: number; wafers: number; failedLots: number; failedWafers: number } {
  const x = query(`select count(distinct LOT_ID) lots, count(distinct cast(YW_WAFER_SEQ as varchar)) wafers,
      count(distinct case when SBL_SYL_FLAG = 1 then LOT_ID end) failedLots,
      count(distinct case when SBL_SYL_FLAG = 1 then cast(YW_WAFER_SEQ as varchar) end) failedWafers
    from V_BI_SBLSYL where ALARM_INFO = ${lit(r.Rule_Name)}`)[0]!;
  return { lots: Number(x.lots), wafers: Number(x.wafers), failedLots: Number(x.failedLots), failedWafers: Number(x.failedWafers) };
}

/**
 * Initial limits of a Lot / Screen rule (V_BI_SBLSYL stores NULL limits for those points, 2026-11-27).
 * SYL: from the rule's initial values (the Calculate dialog formula). SBL: QA reading, not yet confirmed by the
 * product: the groups in CalculateSBLMeanLastNoOfDataValues are lot sequences for a Lot rule; each lot's % is its
 * fail-bin dies over tested dies of its source wafers; centre/spread as for a Wafer rule.
 */
export function lotInitialLimits(r: RuleRow, chart: 'SBL' | 'SYL'): { l1: number; l2: number } {
  if (chart === 'SYL') return calculateDialog(r, 'SYL');
  const groups = bins(r.CalculateSBLMeanLastNoOfDataValues);
  const per = groups.map((ls) => lotWafers(ls).map((s) => waferStats(r, s)));
  const F = per.reduce((a, ws) => a + ws.reduce((b, w) => b + w.fail, 0), 0);
  const T = per.reduce((a, ws) => a + ws.reduce((b, w) => b + w.tested, 0), 0);
  const pcts = per.map((ws) => (100 * ws.reduce((b, w) => b + w.fail, 0)) / ws.reduce((b, w) => b + w.tested, 0));
  const robust = truthy(r.IsSblRobustStatisticsCalculation);
  const c = robust ? qNp1(pcts, 0.5) : (100 * F) / T;
  const sp = robust ? (qNp1(pcts, 0.75) - qNp1(pcts, 0.25)) / 1.35 : popSd(pcts);
  return { l1: r3(c + Number(r.SBLSignamValue) * sp), l2: r3(c + Number(r.SBL2SignamValue) * sp) };
}
