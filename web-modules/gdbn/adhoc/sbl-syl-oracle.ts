/**
 * Independent SBL/SYL oracle (QA, 2026-11-26). Recomputes, from the die table only, the per-wafer bin percentage
 * that V_BI_SBLSYL stores as ACTUAL_YIELD, the "last N wafers" mean/stdev/median/IQR of the Calculate popup,
 * the SBL1/SBL2 limits and each alarm's flag. Usage: npx tsx adhoc/sbl-syl-oracle.ts <RuleName>
 */
import { query, lit } from '@core/db';

const RULE = process.argv[2] ?? 'SBLSYL-REG-CX-RULE';
const rule = query(`select * from SBYL_Rules where Rule_Name=${lit(RULE)}`)[0];
if (!rule) throw new Error(`rule ${RULE} not found`);
const fail = String(rule.FailBinNumbers).split(',').map(Number);
const pass = String(rule.PassBinNumbers).split(',').map(Number);
const table = `${String(query(`select top 1 l.Program_Name p from LOT l where l.Program_Name=${lit(String(rule.Test_Program ?? 'PREBAKE'))}`)[0]?.p ?? 'PREBAKE').toLowerCase()}_001`;

/** unique X/Y dies included in yield, last reading per die (highest row order) */
const cache = new Map<number, ReturnType<typeof waferRead>>();
function wafer(seq: number) {
  if (!cache.has(seq)) cache.set(seq, waferRead(seq));
  return cache.get(seq)!;
}
function waferRead(seq: number) {
  const dies = query(`select X, Y, HBin_Number hb from ${table} where Wafer_Sequence=${seq} and IsIncludeInYield=1`);
  const byXY = new Map<string, number | null>();
  for (const d of dies) byXY.set(`${d.X},${d.Y}`, d.hb === null ? null : Number(d.hb)); // NULL bin = untested device-map die
  const bins = [...byXY.values()];
  const total = bins.length;
  const tested = bins.filter((b) => b !== null).length;
  const f = bins.filter((b) => b !== null && fail.includes(b)).length;
  const p = bins.filter((b) => b !== null && pass.includes(b)).length;
  return { seq, total, tested, f, p, sblPct: (100 * f) / total, sylPct: (100 * p) / total, sblTestedPct: (100 * f) / tested };
}
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const stdev = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)); };
const quant = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); const pos = (s.length - 1) * q; const lo = Math.floor(pos); return s[lo]! + (s[Math.ceil(pos)]! - s[lo]!) * (pos - lo); };

// 1. Calculate popup inputs: the last-N wafer sequences the app stored
const lastN = String(rule.CalculateSBLMeanLastNoOfDataValues).split(',').map(Number);
const ws = lastN.map(wafer);
// The app's Calculate popup divides by TESTED dies (untested device-map dies excluded) and uses the population stdev
const popSd = (xs: number[]) => stdev(xs) * Math.sqrt((xs.length - 1) / xs.length);
const F = ws.reduce((a, w) => a + w.f, 0), T = ws.reduce((a, w) => a + w.tested, 0), TU = ws.reduce((a, w) => a + w.total, 0);
const pcts = ws.map((w) => w.sblTestedPct);
const mean = (100 * F) / T, sd = popSd(pcts);
console.log(`(alt: over all unique dies incl. untested: total ${TU}, mean ${r3((100 * F) / TU)}, sample stdev ${r3(stdev(ws.map((w) => w.sblPct)))})`);
console.log('last-N wafers', JSON.stringify(ws.map((w) => ({ ...w, sblPct: r3(w.sblPct) }))));
console.log(`ORACLE popup: filtered ${F} / total ${T}; mean ${r3(mean)}; stdev ${r3(sd)}; median ${r3(quant(pcts, 0.5))}; IQR ${r3(quant(pcts, 0.75) - quant(pcts, 0.25))}`);
const s1 = Number(rule.SBLSignamValue), s2 = Number(rule.SBL2SignamValue);
console.log(`ORACLE SBL1 = ${r3(mean)} + ${s1}*${r3(sd)} = ${r3(mean + s1 * sd)}; SBL2 = ${r3(mean + s2 * sd)}`);
const m0 = Number(rule.InitialSYLMeanValue), sd0 = Number(rule.InitialSYLStdevValue);
console.log(`ORACLE SYL1 = ${m0} - |${rule.SYLSignamValue}|*${sd0} = ${r3(m0 - Math.abs(Number(rule.SYLSignamValue)) * sd0)}; SYL2 = ${r3(m0 - Math.abs(Number(rule.SYL2SignamValue)) * sd0)}`);

// 2. every alarm row: ACTUAL_YIELD and flag vs the oracle
const alarms = query(`select ALARM_TYPE t, YW_WAFER_SEQ s, LOT_ID lot, WAFER_ID w, ACTUAL_YIELD y, SBL_SYL_FLAG flag, YW_SBL1_LIMIT_VALUE b1, YW_SBL2_LIMIT_VALUE b2, YW_SYL1_LIMIT_VALUE y1, YW_SYL2_LIMIT_VALUE y2 from V_BI_SBLSYL where ALARM_INFO=${lit(RULE)} order by ALARM_TYPE, YW_WAFER_SEQ`);
let bad = 0;
const occ: Record<string, { l1: number; l2: number }> = {};
const sums: Record<string, { n: number; num: number; den: number }> = {};
for (const a of alarms) {
  const w = wafer(Number(a.s));
  const isSbl = String(a.t).startsWith('SBL');
  const exp = r3(isSbl ? w.sblPct : w.sylPct);
  const lim1 = Number(isSbl ? a.b1 : a.y1), lim2 = Number(isSbl ? a.b2 : a.y2);
  // SBL_SYL_FLAG is a 0/1 "limit violated" marker; the level split is reported on the chart as Failure Occurrences
  const l1 = isSbl ? exp > lim1 : exp < lim1, l2 = isSbl ? exp > lim2 : exp < lim2;
  const expFlag = l1 || l2 ? 1 : 0;
  occ[String(a.t)] ??= { l1: 0, l2: 0 }; if (l1) occ[String(a.t)]!.l1++; if (l2) occ[String(a.t)]!.l2++;
  const ok = Math.abs(exp - Number(a.y)) <= 0.001 && expFlag === Number(a.flag);
  if (!ok) bad++;
  const k = String(a.t); sums[k] ??= { n: 0, num: 0, den: 0 }; sums[k].n++; sums[k].num += isSbl ? w.f : w.p; sums[k].den += w.total;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${a.t} lot ${a.lot} w${a.w} seq ${a.s}: app ${a.y} flag ${a.flag} | oracle ${exp} flag ${expFlag} (limits ${lim1}/${lim2})`);
}
for (const [k, v] of Object.entries(sums)) console.log(`ORACLE chart ${k}: wafers ${v.n}, dies ${v.num}/${v.den - v.num}, average ${r3((100 * v.num) / v.den)}%`);
console.log(`ORACLE failure occurrences ${JSON.stringify(occ)}`);
console.log(`alarms ${alarms.length}, mismatches ${bad}`);

// 3. rolling limits (derived 2026-11-26 and matched to 0.001 on every block): after each SAMPLE of 6 points
//    ("Data Summary of Sample (6 Points)" on the chart) the limits become mean(previous 6 per-wafer %) +/- |sigma| x
//    population stdev, per-wafer % over ALL unique dies (untested device-map dies included, as ACTUAL_YIELD).
//    Points before the first full sample keep the Calculate-popup limits.
/** quartile at position (n+1)p, linear between neighbours, clamped to the ends (reproduces the popup's IQR) */
const qNp1 = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); const pos = (a.length + 1) * p; if (pos <= 1) return a[0]!; if (pos >= a.length) return a.at(-1)!; const lo = Math.floor(pos); return a[lo - 1]! + (a[lo]! - a[lo - 1]!) * (pos - lo); };
const robust = { SBL: rule.IsSblRobustStatisticsCalculation === true || rule.IsSblRobustStatisticsCalculation === 1, SYL: rule.IsSylRobustStatisticsCalculation === true || rule.IsSylRobustStatisticsCalculation === 1 };
console.log(`robust ${JSON.stringify(robust)}; popup robust check: median ${r3(qNp1(pcts, 0.5))} IQR ${r3(qNp1(pcts, 0.75) - qNp1(pcts, 0.25))} -> SBL1 ${r3(qNp1(pcts, 0.5) + s1 * (qNp1(pcts, 0.75) - qNp1(pcts, 0.25)) / 1.35)} SBL2 ${r3(qNp1(pcts, 0.5) + s2 * (qNp1(pcts, 0.75) - qNp1(pcts, 0.25)) / 1.35)}`);
const SAMPLE = Number(rule.SBLNoOfData ?? 6);
let rollBad = 0;
for (const typ of ['SBL By Wafer', 'SYL By Wafer']) {
  const isSbl = typ.startsWith('SBL');
  const R = query(`select YW_WAFER_SEQ s, YW_SBL1_LIMIT_VALUE b1, YW_SBL2_LIMIT_VALUE b2, YW_SYL1_LIMIT_VALUE y1, YW_SYL2_LIMIT_VALUE y2 from V_BI_SBLSYL where ALARM_INFO=${lit(RULE)} and ALARM_TYPE=${lit(typ)} order by DataOrder`);
  const pct = R.map((r) => { const w = wafer(Number(r.s)); return isSbl ? w.sblPct : w.sylPct; });
  const [k1, k2] = isSbl ? [s1, s2] : [-Math.abs(Number(rule.SYLSignamValue)), -Math.abs(Number(rule.SYL2SignamValue))];
  // initial limits = what the Calculate popup shows for this rule (robust: median + k x IQR/1.35 over the last-N wafers)
  let e1: number, e2: number;
  if (isSbl) {
    const rob = robust.SBL;
    const c = rob ? qNp1(pcts, 0.5) : mean, sp = rob ? (qNp1(pcts, 0.75) - qNp1(pcts, 0.25)) / 1.35 : sd;
    e1 = Number(r3(c)) + k1 * Number(r3(sp)); e2 = Number(r3(c)) + k2 * Number(r3(sp));
  } else {
    const rob = robust.SYL;
    const c = Number(rob ? rule.InitialSYLMedianValue : rule.InitialSYLMeanValue), sp = rob ? Number(rule.InitialSYLIQRValue) / 1.35 : Number(rule.InitialSYLStdevValue);
    e1 = c + k1 * sp; e2 = c + k2 * sp;
  }
  for (let i = 0; i < R.length; i++) {
    if (i > 0 && i % SAMPLE === 0) {
      const win = pct.slice(i - SAMPLE, i);
      const rob = isSbl ? robust.SBL : robust.SYL;
      const m = rob ? qNp1(win, 0.5) : win.reduce((a, b) => a + b, 0) / SAMPLE;
      const sdv = rob ? (qNp1(win, 0.75) - qNp1(win, 0.25)) / 1.35 : popSd(win);
      e1 = m + k1 * sdv; e2 = m + k2 * sdv;
    }
    const g1 = Number(isSbl ? R[i]!.b1 : R[i]!.y1), g2 = Number(isSbl ? R[i]!.b2 : R[i]!.y2);
    const ok = Math.abs(g1 - e1) <= 0.004 && Math.abs(g2 - e2) <= 0.004;
    if (!ok) rollBad++;
    if (!ok || i % SAMPLE === 0) console.log(`${ok ? 'PASS' : 'FAIL'} ${typ} point ${i + 1} seq ${R[i]!.s}: stored ${g1}/${g2} | oracle ${r3(e1)}/${r3(e2)}`);
  }
}
console.log(`rolling-limit mismatches ${rollBad}`);
