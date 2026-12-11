/**
 * Database reads and independent calculations used by the SBL/SYL steps of features 01, 02, 03, 06 and 07.
 * Expected values come from the die table, WAFER/LOT and the rule's stored settings, never from what the page shows.
 * Formulas: the application's own (QA owner decision 2026-11-26), as pinned in sblSylOracle.ts.
 */
import { execFileSync } from 'node:child_process';
import { currentUser } from './currentUser';
import fs from 'node:fs';

import { lit, query, type Row } from './db';
import { popSd, qNp1, r3 } from './sblSylOracle';

export const SUITE_LIKE = `'SBLSYL-REG-%'`;
/** the current user's e-mail, read at run time (QA owner rule 2026-12-07) */
export const EMAIL = currentUser().email;

// scoped to this suite's rules: the table is shared, and other users' rules come and go during a run (2026-11-27)
export const ruleCount = (): number => Number(query(`select count(*) n from SBYL_Rules where Rule_Name like ${SUITE_LIKE}`)[0]?.n ?? 0);
export const ruleRows = (name: string): Row[] => query(`select * from SBYL_Rules where Rule_Name = ${lit(name)} order by ID`);
export const activeSuiteRules = (): Row[] => query(`select ID, Rule_Name, Device from SBYL_Rules where Rule_Name like ${SUITE_LIKE} and isnull(IsActive, 1) = 1`);
export const templatesOf = (rule: string): { Id: number; Type: string; MaxPointsToDraw: number }[] =>
  query<{ Id: number; Type: string; MaxPointsToDraw: number } & Row>(
    `select t.Id, t.Type, t.MaxPointsToDraw from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = ${lit(rule)} order by t.Id`,
  ).map((t) => ({ Id: Number(t.Id), Type: String(t.Type), MaxPointsToDraw: Number(t.MaxPointsToDraw) }));
/** templates of the executed (active) rules of a device, any owner */
export const templateIdsForDevice = (device: string): number[] =>
  query(`select t.Id from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Device = ${lit(device)} and isnull(r.IsActive, 1) = 1`).map((r) => Number(r.Id));
export const suiteTemplateIds = (): number[] => query(`select t.Id from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name like ${SUITE_LIKE}`).map((r) => Number(r.Id));

/** die table of a test program: non-alphanumerics become "_" (MP6908GJ-R12-...-FT.PGS -> MP6908GJ_R12_..._FT_PGS_001) */
export function dieTable(testProgram: string): string {
  const t = `${testProgram.replace(/[^A-Za-z0-9]/g, '_')}_001`;
  if (!/^[A-Za-z0-9_]+$/.test(t)) throw new Error(`unexpected die table name ${t}`);
  return `[${t}]`;
}

export interface DieCounts {
  total: number;
  tested: number;
  fail: number;
  pass: number;
}
/** unique X/Y dies included in yield of one wafer (NULL bin = untested device-map die) */
export function dieCounts(testProgram: string, waferSeq: number, failBins: number[], passBins: number[]): DieCounts {
  // a device-level rule (Test Program "ALL") mixes test programs: read each wafer from ITS OWN program's die table
  const own = query(`select l.Program_Name p from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Wafer_Sequence = ${waferSeq}`)[0]?.p;
  const dies = query(`select X, Y, HBin_Number hb from ${dieTable(String(own ?? testProgram))} where Wafer_Sequence = ${waferSeq} and IsIncludeInYield = 1`);
  // Final Test units have no X/Y: each row is one unit (do not collapse them on a NULL coordinate key)
  const noXY = dies.length > 0 && dies.every((d) => d.X === null && d.Y === null);
  const byXY = new Map<string, number | null>();
  dies.forEach((d, i) => byXY.set(noXY ? `u${i}` : `${String(d.X)},${String(d.Y)}`, d.hb === null ? null : Number(d.hb)));
  const all = [...byXY.values()];
  // Final Test (QA owner 2026-11-27: use the FINAL TEST facility data): the application divides by the screen's
  // Part_Count (e.g. 153 bin-4 units / 20176 = 0.758% for screen 1249), not by the unit rows stored in the die table
  const sum = noXY ? query(`select Part_Count n, Good_Count g from WAFER where Wafer_Sequence = ${waferSeq}`)[0] : undefined;
  const partCount = sum ? Number(sum.n) : NaN;
  // Final Test SYL = the screen's Good_Count / Part_Count (99.098 = 19994 / 20176 for screen 1249, 2026-11-27)
  const goodCount = sum ? Number(sum.g) : NaN;
  return {
    total: Number.isFinite(partCount) && partCount > 0 ? partCount : all.length,
    tested: all.filter((b) => b !== null).length,
    fail: all.filter((b) => b !== null && failBins.includes(b)).length,
    pass: Number.isFinite(goodCount) ? goodCount : all.filter((b) => b !== null && passBins.includes(b)).length,
  };
}

/**
 * The "last N wafers" the Calculate dialog uses for a Wafer Sort device / test program: the N most recently TESTED
 * first-pass wafers (Wafer_Start_Time), as the application stored them for the rules of 2026-11-26
 * (CalculateSBLMeanLastNoOfDataValues 1085,1151,1084 = wafer 10 of both lots and wafer 9 of lot 73631).
 */
export function lastTestedWafers(device: string, testProgram: string, n: number, facility = 'CUSTOMER X', workCenter = 'WAFER SORT'): number[] {
  // facility + work center too: CUSTOMER X NDM has the same device / test program (it supplied wafer 1173, 2026-11-27)
  return query(
    `select top ${n} w.Wafer_Sequence s from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where l.Facility_ID = ${lit(facility)} and l.Work_Center = ${lit(workCenter)} and l.Part_Type = ${lit(device)} and l.Program_Name = ${lit(testProgram)}
        and isnull(w.IsActive, 1) = 1 and w.Probing_Sequence = 1
      order by w.Wafer_Start_Time desc, w.Wafer_Sequence asc -- tie on test time: lower sequence first, as the app stores 1085,1151,1084`,
  ).map((r) => Number(r.s));
}

export interface DialogExpect {
  filtered: number;
  total: number;
  mean: number;
  stdev: number;
  median: number;
  iqr: number;
  l1: number;
  l2: number;
}
/** the Calculate dialog of the SBL tab for given wafers and fail bins (classic or robust) */
export function sblDialog(testProgram: string, wafers: number[], failBins: number[], k1: number, k2: number, robust: boolean): DialogExpect {
  const ws = wafers.map((s) => dieCounts(testProgram, s, failBins, []));
  const F = ws.reduce((a, w) => a + w.fail, 0);
  const T = ws.reduce((a, w) => a + w.tested, 0);
  const pcts = ws.map((w) => (100 * w.fail) / w.tested);
  const mean = r3((100 * F) / T);
  const stdev = r3(popSd(pcts));
  const median = r3(qNp1(pcts, 0.5));
  const iqr = r3(qNp1(pcts, 0.75) - qNp1(pcts, 0.25));
  const [c, sp] = robust ? [median, iqr / 1.35] : [mean, stdev];
  return { filtered: F, total: T, mean, stdev, median, iqr, l1: r3(c + k1 * sp), l2: r3(c + k2 * sp) };
}
/** robust limits from a Median and IQR: centre +/- sigma x IQR / 1.35 (the application's robust spread) */
export const robustLimits = (median: number, iqr: number, k1: number, k2: number): { l1: number; l2: number } => ({ l1: r3(median + k1 * (iqr / 1.35)), l2: r3(median + k2 * (iqr / 1.35)) });

export interface StoredPoint extends Row {
  t: string;
  s: number;
  ls: number;
  lot: string;
  w: string;
  y: number;
  flag: number;
  l1: number | null;
  l2: number | null;
}
export function storedPoints(rule: string, chart: 'SBL' | 'SYL'): StoredPoint[] {
  const lim = chart === 'SBL' ? 'YW_SBL1_LIMIT_VALUE l1, YW_SBL2_LIMIT_VALUE l2' : 'YW_SYL1_LIMIT_VALUE l1, YW_SYL2_LIMIT_VALUE l2';
  return query<StoredPoint>(
    `select ALARM_TYPE t, YW_WAFER_SEQ s, YW_LOT_SEQ ls, LOT_ID lot, WAFER_ID w, ACTUAL_YIELD y, SBL_SYL_FLAG flag, ${lim}
       from V_BI_SBLSYL where ALARM_INFO = ${lit(rule)} and ALARM_TYPE like '${chart}%' order by DataOrder`,
  );
}

/**
 * Expected value of one stored point: the bin percentage over all unique dies.
 * Wafer and Screen points: the point's own Wafer_Sequence. Lot points: the lot's first-pass wafers, each replaced by
 * its merged copy (Probing_Sequence -1) when one exists ("Probe Pass 1 or M"). The lot aggregation is the QA reading
 * of "Pre PAT Final Probe (Probe Pass 1 or M)"; it was not observed on a stored Lot point before this suite.
 */
export function expectedPointValue(rule: Row, chart: 'SBL' | 'SYL', p: StoredPoint): number {
  const fail = String(rule.FailBinNumbers ?? '').split(',').filter(Boolean).map(Number);
  const pass = String(rule.PassBinNumbers ?? '').split(',').filter(Boolean).map(Number);
  const tp = String(rule.Test_Program);
  let seqs: number[] = [Number(p.s)];
  if (String(rule.MonitorBy) === 'Lot') {
    const ws = query(`select Wafer_ID id, Wafer_Sequence s, Probing_Sequence ps from WAFER where Lot_Sequence = ${Number(p.ls)} and isnull(IsActive, 1) = 1 and Probing_Sequence in (1, -1)`);
    const byId = new Map<string, { s: number; ps: number }>();
    for (const w of ws) {
      const cur = byId.get(String(w.id));
      if (!cur || Number(w.ps) === -1) byId.set(String(w.id), { s: Number(w.s), ps: Number(w.ps) });
    }
    seqs = [...byId.values()].map((v) => v.s);
  }
  const counts = seqs.map((s) => dieCounts(tp, s, fail, pass));
  const units = counts.reduce((a, c) => a + (chart === 'SBL' ? c.fail : c.pass), 0);
  const total = counts.reduce((a, c) => a + c.total, 0);
  return r3((100 * units) / total);
}

/** hold records of a lot (SBYL_Rules_HoldData), newest first */
export const holdRecords = (lotId: string, testProgram: string): Row[] =>
  query(
    `select h.ID, h.MoveAction, h.Comments, h.UpdatedDate, h.SBYL_RuleId from SBYL_Rules_HoldData h join LOT l on l.Lot_Sequence = h.Lot_Sequence
      where l.Lot_ID = ${lit(lotId)} and l.Program_Name = ${lit(testProgram)} order by h.ID desc`,
  );

/** byte size of the web app log (yw_web.log) - read later from this offset only */
const WEB_LOG = 'C:\\YieldWerxLogs\\yw_web.log';
export const webLogSize = (): number => (fs.existsSync(WEB_LOG) ? fs.statSync(WEB_LOG).size : -1);
/** lines written to yw_web.log after an offset; the log is held open by the web app, so read it shared */
export function webLogSince(offset: number): string {
  if (offset < 0 || !fs.existsSync(WEB_LOG)) return '';
  const ps = `$fs=[System.IO.File]::Open('${WEB_LOG}','Open','Read','ReadWrite'); $fs.Seek(${offset},'Begin') | Out-Null; $r=New-Object System.IO.StreamReader($fs); $r.ReadToEnd(); $r.Close()`;
  return execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8', maxBuffer: 1 << 28 });
}

export const today = (): string => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
};
/** all double-quoted values of a step argument: '"0", "1" and "2"' -> ['0','1','2'] */
export const quoted = (s: string): string[] => [...s.matchAll(/"([^"]*)"/g)].map((m) => m[1]!);
