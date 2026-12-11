/**
 * Independent GDBN oracle — every expected value is recomputed from the
 * database (WAFER, <test program>_001 die rows, BIN_SUMMARY, GDBN_Dashboard),
 * never read from the screen under test. Logic follows the proven recon
 * verifier gd-verify.mjs (build 4.2.27.22021):
 *   - Total_Unique_Dies counts the IsIncludeInYield dies,
 *   - Good_Count counts IsIncludeInYield dies with PF_Flag 'P',
 *   - Yield = Good_Count / Total_Unique_Dies x 100,
 *   - BIN_SUMMARY rows are BinRecordType 'h', HeadNumber 255.
 *
 * Functions here return facts or violation lists; they never assert (steps do).
 */
import { GDBN_BIN, GDBN_SOFT_BIN, GDBNZ_BIN, GDBNZ_SOFT_BIN, DATA } from './gdbnFixtures';
import fs from 'node:fs';
import path from 'node:path';

import { lit, num, one, query, type Row } from './db';
import { PROJECT_ROOT } from './paths';

/**
 * Real-time wafer aliases (QA owner: nothing is hardcoded). The features name an uploaded wafer "RT1", "RT2", ...; the
 * upload takes the lot's next free wafer id at run time (upload-service.mjs --new-wafer auto) and records alias -> id
 * here. A fixed id ("51") broke the next run once that wafer existed (run 2026-12-08).
 */
const RT_IDS = path.join(PROJECT_ROOT, 'reports', 'realtime-ids.json');
const rtMap = (): Record<string, string> => (fs.existsSync(RT_IDS) ? (JSON.parse(fs.readFileSync(RT_IDS, 'utf8')) as Record<string, string>) : {});
export const isRtAlias = (id: string): boolean => /^RT[0-9]+$/.test(id);
export function rtWaferId(id: string): string {
  if (!isRtAlias(id)) return id;
  const v = rtMap()[id];
  if (!v) throw new Error(`real-time wafer "${id}" has not been uploaded in this run`);
  return v;
}
/** wafer ids this run uploaded in real time (the values of the alias map) */
export const rtWaferIds = (): string[] => Object.values(rtMap());
export function setRtWaferId(alias: string, id: string): void {
  fs.mkdirSync(path.dirname(RT_IDS), { recursive: true });
  fs.writeFileSync(RT_IDS, JSON.stringify({ ...rtMap(), [alias]: id }, null, 1));
}

export interface WaferRow {
  seq: number;
  lotSeq: number;
  lotId: string;
  waferId: string;
  ps: number;
  active: boolean;
  total: number;
  good: number;
  yield: number;
  policy: string | null;
  program: string;
  source: number | null;
}

const WAFER_SELECT = `select w.Wafer_Sequence seq, w.Lot_Sequence lotSeq, l.Lot_ID lotId, w.Wafer_ID waferId, w.Probing_Sequence ps,
  cast(w.IsActive as int) active, w.Total_Unique_Dies total, w.Good_Count good, w.Yield yield, w.Policy_Name policy,
  l.Program_Name program, w.SourceWaferSequence source from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence`;

function toWafer(r: Row): WaferRow {
  return {
    seq: num(r.seq),
    lotSeq: num(r.lotSeq),
    lotId: String(r.lotId),
    waferId: String(r.waferId),
    ps: num(r.ps),
    active: num(r.active) === 1,
    total: num(r.total),
    good: num(r.good),
    yield: num(r.yield),
    policy: r.policy === null ? null : String(r.policy),
    program: String(r.program),
    source: r.source === null ? null : num(r.source),
  };
}

export function wafer(seq: number): WaferRow {
  const r = one(`${WAFER_SELECT} where w.Wafer_Sequence = ${seq}`);
  if (!r) throw new Error(`WAFER ${seq} not found`);
  return toWafer(r);
}

export function lotSequence(lotId: string, testProgram: string = DATA.prebake): number {
  const rows = query(
    `select Lot_Sequence s from LOT where Lot_ID = ${lit(lotId)} and Program_Name = ${lit(testProgram)} and Facility_ID = ${lit(DATA.facility)} and Part_Type = ${lit(DATA.device)}`,
  );
  if (rows.length !== 1) throw new Error(`LOT ${lotId}/${testProgram}: expected 1 row, found ${rows.length}`);
  return num(rows[0]?.s);
}

/** Wafers of a lot (by Lot_ID and test program) with a given Probing_Sequence, newest first. */
export function wafersOf(lotId: string, waferId: string | null, ps: number, testProgram: string = DATA.prebake): WaferRow[] {
  const ls = lotSequence(lotId, testProgram);
  const wid = waferId === null ? '' : ` and w.Wafer_ID = ${lit(rtWaferId(waferId))}`;
  return query(`${WAFER_SELECT} where w.Lot_Sequence = ${ls} and w.Probing_Sequence = ${ps}${wid} order by w.Wafer_Sequence desc`).map(toWafer);
}

/**
 * Source (original) wafers a rule's GDBN runs on: one per Lot / Wafer_ID, active, Probing_Sequence >= 1 or merged (-1),
 * for the rule's Facility and Device and, unless it is a Device level rule, its Test Program.
 */
export function sourceWaferCount(spec: { facility: string; device: string; testProgram: string; deviceLevel: boolean }): number {
  // Per LOT: the app counts "Minimum Wafer to Run GDBN-Z" within a lot. With the scope total (20 for lots 73631 + 73632)
  // automation created 20 G and 0 Z wafers in 45 min (run 2026-11-24e), so the minimum is the source wafers of one lot
  // (QA owner, 2026-11-24: "otherwise we will add value of lot").
  const tp = spec.deviceLevel ? '' : ` and l.Program_Name = ${lit(spec.testProgram)}`;
  const perLot = query(
    `select x.Lot_Sequence ls, count(*) n from (select distinct w.Lot_Sequence, w.Wafer_ID from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where l.Facility_ID = ${lit(spec.facility)} and l.Part_Type = ${lit(spec.device)}${tp}
        and w.IsActive = 1 and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1)) x group by x.Lot_Sequence`,
  ).map((r) => num(r.n));
  // Lots may differ (lot 73631 gained the owner's wafer 33 on 2026-12-03: 11 vs 10). The smallest lot's count is the
  // largest minimum every lot still reaches, so GDBN-Z runs for each lot.
  return perLot.length ? Math.min(...perLot) : 0;
}

/**
 * "Minimum Wafer to Run GDBN-Z: source wafers" becomes the number of source wafers in one lot of the rule's scope
 * (QA owner, 2026-11-24). Other triggers pass through unchanged.
 */
export function resolveTrigger(spec: { gdbnzTrigger: string; facility: string; device: string; testProgram: string; deviceLevel: boolean }): string {
  if (!/:\s*source wafers\s*$/i.test(spec.gdbnzTrigger)) return spec.gdbnzTrigger;
  const n = sourceWaferCount(spec);
  if (n < 1) throw new Error(`no source wafers for ${spec.facility}/${spec.device}/${spec.deviceLevel ? 'Device level' : spec.testProgram}`);
  return `Minimum Wafer to Run GDBN-Z: ${n}`;
}

export const maxWaferSequence = (): number => num(one('select max(Wafer_Sequence) m from WAFER')?.m ?? 0);

/** Original (probe) wafers of a lot: Probing_Sequence >= 1 or merged (-1); one per Wafer_ID, merged preferred. */
export function originalWafers(lotId: string, testProgram: string = DATA.prebake): WaferRow[] {
  const ls = lotSequence(lotId, testProgram);
  const rows = query(`${WAFER_SELECT} where w.Lot_Sequence = ${ls} and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1) and w.IsActive = 1`).map(toWafer);
  const byId = new Map<string, WaferRow>();
  for (const r of rows) {
    const cur = byId.get(r.waferId);
    if (!cur || r.ps === -1 || (cur.ps !== -1 && r.ps > cur.ps)) byId.set(r.waferId, r);
  }
  return [...byId.values()];
}

/**
 * Every source wafer the Manual GDBN / GDBN-Z selection criteria offer for the suite's Facility / Device and the
 * given Test Program: one per Lot / Wafer_ID (originalWafers), every lot (or only `lotIds`), ordered by Lot_ID then
 * numeric Wafer_ID. Derived from the database at run time, never hard-coded (QA owner, 2026-11-24).
 */
export function sourceWafersOf(testProgram: string = DATA.prebake, lotIds?: string[]): WaferRow[] {
  const lots =
    lotIds ??
    query(
      `select distinct Lot_ID l from LOT where Facility_ID = ${lit(DATA.facility)} and Part_Type = ${lit(DATA.device)} and Program_Name = ${lit(testProgram)} order by Lot_ID`,
    ).map((r) => String(r.l));
  const out: WaferRow[] = [];
  for (const lot of lots) out.push(...originalWafers(lot, testProgram).sort((a, b) => Number(a.waferId) - Number(b.waferId)));
  if (!out.length) throw new Error(`no source wafers for ${DATA.facility}/${DATA.device}/${testProgram}${lotIds ? ` lots ${lotIds.join(', ')}` : ''}`);
  return out;
}

export const dieTable = (testProgram: string): string => {
  if (!/^[A-Za-z0-9_]+$/.test(testProgram)) throw new Error(`Unexpected test program name "${testProgram}"`);
  return `${testProgram.toLowerCase()}_001`;
};

export interface Die {
  x: number;
  y: number;
  pf: string | null;
  hb: number | null;
  sb: number | null;
  iy: number;
}

export function dies(seq: number, testProgram: string): Map<string, Die> {
  const m = new Map<string, Die>();
  for (const r of query(
    `select X x, Y y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy from ${dieTable(testProgram)} where Wafer_Sequence = ${seq}`,
  )) {
    const d: Die = {
      x: num(r.x),
      y: num(r.y),
      pf: r.pf === null ? null : String(r.pf),
      hb: r.hb === null ? null : num(r.hb),
      sb: r.sb === null ? null : num(r.sb),
      iy: num(r.iy),
    };
    m.set(`${d.x},${d.y}`, d);
  }
  return m;
}

export function binSummary(seq: number): Map<number, number> {
  const m = new Map<number, number>();
  for (const r of query(
    `select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence = ${seq} and BinRecordType = 'h' and HeadNumber = 255 group by BinNumber`,
  ))
    m.set(num(r.b), num(r.n));
  return m;
}

export interface InvariantResult {
  violations: string[];
  /** Pass dies re-binned to the GDBN / GDBN-Z bin. */
  changed: string[];
  /** Fail dies of the rule's Specific Bin/s re-binned to the GDBN / GDBN-Z bin (they do not change Good_Count). */
  changedSpecificBin: string[];
}

const close = (a: number, b: number, tol = 1e-6): boolean => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

export interface InvariantOptions {
  /** Policy the wafer was generated by: checks WAFER.Policy_Name / Policy_ID and reads the rule's bins from GDBN_Rules. */
  policy?: string;
  /** Which rule bins a changed die must carry: GDBN (G, MG) or GDBN-Z (Z, MZ). */
  kind?: 'GDBN' | 'GDBNZ';
  /**
   * Die positions ("x,y") a Down Grade / Scrap Die applied with APPLY OTHER LOTS/WAFERS: such a position may be
   * re-binned to the GDBN bin even when it is a fail die (QA owner, 2026-11-24). It does not change Good_Count.
   */
  allowFailRebin?: string[];
}

/** The GDBN / GDBN-Z hard + soft bin numbers of the rule linked to an active policy (GDBN_Rules, read independently). */
/** "2, 4 to 6" -> {2, 4, 5, 6}; empty / null -> empty set (All Pass Bins). */
export function parseBinList(text: string | null | undefined): Set<number> {
  const out = new Set<number>();
  for (const part of String(text ?? '').split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*to\s*(\d+))?$/i);
    if (!m) continue;
    const lo = Number(m[1]);
    const hi = m[2] === undefined ? lo : Number(m[2]);
    for (let b = lo; b <= hi; b++) out.add(b);
  }
  return out;
}

export function ruleBinsForPolicy(
  policy: string,
): { gdbn: { hb: number; sb: number }; gdbnz: { hb: number; sb: number }; policyId: number; passBins: Set<number> } | null {
  const r = one(
    `select p.ID pid, r.GdbnFailedBinNumber ghb, r.GdbnSoftFailedBinNumber gsb, r.GdbnzFailedBinNumber zhb, r.GdbnzSoftFailedBinNumber zsb, r.PassBins pb
       from GDBN_Policies p join GDBN_PolicyWithRules pr on pr.PolicyID = p.ID join GDBN_Rules r on r.ID = pr.RuleID
      where p.PolicyName = ${lit(policy)} and p.IsActive = 1`,
  );
  if (!r) return null;
  return { policyId: num(r.pid), gdbn: { hb: num(r.ghb), sb: num(r.gsb) }, gdbnz: { hb: num(r.zhb), sb: num(r.zsb) }, passBins: parseBinList(r.pb === null ? '' : String(r.pb)) };
}

const binCounts = (d: Map<string, Die>, key: 'hb' | 'sb'): Map<number, number> => {
  const m = new Map<number, number>();
  for (const x of d.values()) if (x.iy === 1 && (x.pf === 'P' || x.pf === 'F') && x[key] !== null) m.set(x[key] as number, (m.get(x[key] as number) ?? 0) + 1);
  return m;
};

function binSummaryOf(seq: number, type: 'h' | 's'): Map<number, number> {
  const m = new Map<number, number>();
  for (const r of query(
    `select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence = ${seq} and BinRecordType = '${type}' and HeadNumber = 255 group by BinNumber`,
  ))
    m.set(num(r.b), num(r.n));
  return m;
}

/**
 * Full verification of one generated wafer (G, Z, MG, MZ) against its source,
 * all from the database:
 *  1. WAFER: Probing_Sequence, Total_Unique_Dies (= source), Good_Count,
 *     Part_Count (tested dies) and the bad-die count (Part_Count - Good_Count
 *     = IncludeInYield F dies), Yield, Policy_Name / Policy_ID, SourceWaferSequence;
 *  2. die-level diff of every die: unchanged, or source pass die -> PF 'F' with
 *     exactly the rule's GDBN (or GDBN-Z) hard and soft bin;
 *  3. Good_Count = source Good_Count - changed dies;
 *  4. BIN_SUMMARY hard ('h') and soft ('s') counts per bin = the die table;
 *  5. Yield = Good_Count / Total_Unique_Dies x 100.
 * Which pass dies GDBN should flag is NOT predicted here: no independent,
 * domain-reviewed model of the iterative SFM filter exists (gd-oracle's
 * single-pass kernel does not reproduce the app's counts) — see README.
 */
export function gdbnInvariants(newSeq: number, srcSeq: number, expectedPs: number, opts: InvariantOptions = {}): InvariantResult {
  const v: string[] = [];
  const nw = wafer(newSeq);
  const src = wafer(srcSeq);
  if (nw.ps !== expectedPs) v.push(`1. Probing_Sequence ${nw.ps}, expected ${expectedPs}`);
  if (nw.total !== src.total) v.push(`1. Total_Unique_Dies ${nw.total}, source ${src.total}`);
  const rule = opts.policy ? ruleBinsForPolicy(opts.policy) : null;
  if (opts.policy) {
    if (nw.policy !== opts.policy) v.push(`1. Policy_Name ${nw.policy}, expected ${opts.policy}`);
    if (!rule) v.push(`1. no active GDBN_Policies / GDBN_Rules link for ${opts.policy}`);
    else {
      const pid = num(one(`select Policy_ID p from WAFER where Wafer_Sequence = ${newSeq}`)?.p);
      if (pid !== rule.policyId) v.push(`1. Policy_ID ${pid}, expected GDBN_Policies.ID ${rule.policyId}`);
    }
  }
  const bins = rule ? (opts.kind === 'GDBNZ' ? rule.gdbnz : rule.gdbn) : opts.kind === 'GDBNZ' ? { hb: GDBNZ_BIN, sb: GDBNZ_SOFT_BIN } : { hb: GDBN_BIN, sb: GDBN_SOFT_BIN };
  const S = dies(srcSeq, src.program);
  const N = dies(newSeq, nw.program);
  const changed: string[] = [];
  // "Bin(s) to Pass: Specific Bin/s" makes those (fail) bins good dies for GDBN, so they may be re-binned too
  // (QA owner, 2026-11-24). Only re-binned PASS dies reduce Good_Count; any other change is a violation.
  const specificGood = rule?.passBins ?? new Set<number>();
  const changedFail: string[] = [];
  for (const [k, a] of S) {
    const b = N.get(k);
    if (!b) {
      v.push(`2. die ${k} missing on the new wafer`);
      continue;
    }
    const same = a.pf === b.pf && a.hb === b.hb && a.sb === b.sb && a.iy === b.iy;
    if (same) continue;
    const sbOk = Number.isNaN(bins.sb) || b.sb === bins.sb;
    const rebinned = a.iy === 1 && b.iy === 1 && b.pf === 'F' && b.hb === bins.hb && sbOk;
    if (rebinned && a.pf === 'P') changed.push(k);
    else if (rebinned && a.pf === 'F' && a.hb !== null && (specificGood.has(a.hb) || (opts.allowFailRebin ?? []).includes(k))) changedFail.push(k);
    else
      v.push(`2. die ${k} changed ${a.pf}/HB${a.hb}/SB${a.sb}/IY${a.iy} -> ${b.pf}/HB${b.hb}/SB${b.sb}/IY${b.iy} (only a pass die${specificGood.size ? ` or a Specific Bin/s (${[...specificGood].join(',')}) die` : ''} -> F with HB ${bins.hb}${Number.isNaN(bins.sb) ? '' : ` / SB ${bins.sb}`} is allowed)`);
  }
  for (const k of N.keys()) if (!S.has(k)) v.push(`2. die ${k} exists only on the new wafer`);
  const iy = [...N.values()].filter((x) => x.iy === 1);
  const goodDies = iy.filter((x) => x.pf === 'P').length;
  const badDies = iy.filter((x) => x.pf === 'F').length;
  const row = one(`select Part_Count pc from WAFER where Wafer_Sequence = ${newSeq}`);
  const partCount = num(row?.pc);
  if (nw.good !== src.good - changed.length) v.push(`3. Good_Count ${nw.good}, expected source ${src.good} - ${changed.length} changed = ${src.good - changed.length}`);
  if (nw.good !== goodDies) v.push(`3. Good_Count ${nw.good}, die table has ${goodDies} IncludeInYield pass dies`);
  if (nw.total !== iy.length) v.push(`1. Total_Unique_Dies ${nw.total}, die table has ${iy.length} IncludeInYield dies`);
  if (partCount !== goodDies + badDies) v.push(`1. Part_Count ${partCount}, die table has ${goodDies + badDies} tested (P + F) dies`);
  if (partCount - nw.good !== badDies) v.push(`1. bad dies (Part_Count - Good_Count) ${partCount - nw.good}, die table has ${badDies} F dies`);
  for (const t of ['h', 's'] as const) {
    const fromDies = binCounts(N, t === 'h' ? 'hb' : 'sb');
    const bs = binSummaryOf(newSeq, t);
    for (const b of new Set([...fromDies.keys(), ...bs.keys()]))
      if ((fromDies.get(b) ?? 0) !== (bs.get(b) ?? 0)) v.push(`4. BIN_SUMMARY ${t} bin ${b} = ${bs.get(b) ?? 0}, die table ${fromDies.get(b) ?? 0}`);
  }
  const expYield = nw.total > 0 ? (nw.good / nw.total) * 100 : NaN;
  if (!close(nw.yield, expYield)) v.push(`5. Yield ${nw.yield}, expected Good_Count/Total_Unique_Dies x 100 = ${expYield}`);
  return { violations: v, changed, changedSpecificBin: changedFail };
}

// ---------- source snapshot / diff ----------

export interface WaferSnapshot {
  seq: number;
  waferRow: string;
  dieCount: number;
  dieChecksum: number;
  binSummaryChecksum: number;
}

/**
 * Fingerprints of source wafers: full WAFER row (JSON), die row count + checksum, BIN_SUMMARY
 * checksum — batched (one query for the programs, then one per test program) so a scenario's
 * 20-wafer snapshot costs a few database round trips, not 80. Holds no rule / filter / policy rows,
 * so deactivating GDBN-REG-* records can never register as a source change.
 */
export function snapshotWafers(seqs: number[]): WaferSnapshot[] {
  if (!seqs.length) return [];
  const ids = [...new Set(seqs.map((q) => Math.trunc(q)))].join(', ');
  const programs = query(
    `select distinct l.Program_Name p from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Wafer_Sequence in (${ids})`,
  ).map((r) => String(r.p));
  const bySeq = new Map<number, WaferSnapshot>();
  for (const program of programs) {
    const dt = dieTable(program);
    for (const r of query(
      `select w.Wafer_Sequence seq,
        (select x.* from WAFER x where x.Wafer_Sequence = w.Wafer_Sequence for json path, without_array_wrapper) waferRow,
        (select count(*) from [${dt}] d where d.Wafer_Sequence = w.Wafer_Sequence) n,
        (select checksum_agg(binary_checksum(*)) from [${dt}] d where d.Wafer_Sequence = w.Wafer_Sequence) dc,
        (select checksum_agg(binary_checksum(*)) from BIN_SUMMARY b where b.Wafer_Sequence = w.Wafer_Sequence) bc
      from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where w.Wafer_Sequence in (${ids}) and l.Program_Name = ${lit(program)}`,
    ))
      bySeq.set(num(r.seq), { seq: num(r.seq), waferRow: String(r.waferRow), dieCount: num(r.n), dieChecksum: num(r.dc), binSummaryChecksum: num(r.bc) });
  }
  return seqs.map((q) => bySeq.get(q) ?? { seq: q, waferRow: 'missing', dieCount: 0, dieChecksum: 0, binSummaryChecksum: 0 });
}

export const snapshotWafer = (seq: number): WaferSnapshot => snapshotWafers([seq])[0] as WaferSnapshot;

/** Violations for every fingerprint that no longer matches (batched re-read). */
export function snapshotsDiff(before: WaferSnapshot[]): string[] {
  const now = new Map(snapshotWafers(before.map((b) => b.seq)).map((s) => [s.seq, s]));
  const v: string[] = [];
  for (const b of before) {
    const n = now.get(b.seq);
    if (!n || n.waferRow !== b.waferRow) v.push(`source ${b.seq}: WAFER row changed`);
    if (!n || n.dieCount !== b.dieCount || n.dieChecksum !== b.dieChecksum) v.push(`source ${b.seq}: die rows changed`);
    if (!n || n.binSummaryChecksum !== b.binSummaryChecksum) v.push(`source ${b.seq}: BIN_SUMMARY changed`);
  }
  return v;
}

export const snapshotDiff = (before: WaferSnapshot): string[] => snapshotsDiff([before]);

// ---------- table footprint of a generated wafer ----------

/** Every base table with a wafer key column (schema query, 2026-11-17: 63 tables). */
export function waferKeyedTables(): { table: string; column: string }[] {
  return query(
    `select c.TABLE_NAME t, c.COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS c join INFORMATION_SCHEMA.TABLES tb on tb.TABLE_NAME = c.TABLE_NAME and tb.TABLE_TYPE = 'BASE TABLE'
      where c.COLUMN_NAME in ('Wafer_Sequence', 'New_Wafer_Sequence', 'SourceWaferSequence', 'WaferSequence', 'Source_Wafer_Sequence') order by 1`,
  ).map((r) => ({ table: String(r.t), column: String(r.c) }));
}

const VERIFIED_BY: Record<string, string> = {
  WAFER: 'gdbnInvariants 1, 3, 5 (counts, yield, policy fields)',
  BIN_SUMMARY: 'gdbnInvariants 4 (h and s bins vs die table)',
  GDBN_Dashboard: 'dashboard yield checks (Bin_Yield, GdbnYield / GdbnzYield, status)',
};

export interface FootprintRow {
  table: string;
  column: string;
  newRows: number;
  sourceRows: number;
  verification: string;
}

/**
 * Rows a generated wafer has in every wafer-keyed table, against the source
 * wafer's rows in the same table. Tables without a dedicated oracle are
 * checked as copies (same row count as the source) or listed as not verified.
 */
export function waferFootprint(newSeq: number, srcSeq: number, program: string): FootprintRow[] {
  const tables = waferKeyedTables();
  const sql = tables
    .map(
      (t) =>
        `select '${t.table}' t, '${t.column}' c, (select count(*) from [${t.table}] where [${t.column}] = ${newSeq}) n, (select count(*) from [${t.table}] where [${t.column}] = ${srcSeq}) s`,
    )
    .join(' union all ');
  const dieTbl = dieTable(program);
  return query(sql)
    .map((r) => ({ table: String(r.t), column: String(r.c), newRows: num(r.n), sourceRows: num(r.s), verification: '' }))
    .filter((r) => r.newRows > 0 || r.sourceRows > 0)
    .map((r) => {
      if (r.table.toLowerCase() === dieTbl) r.verification = 'gdbnInvariants 2 (die-level diff vs source)';
      else if (r.column === 'SourceWaferSequence' && r.table === 'WAFER') r.verification = 'lineage only (not asserted)';
      else if (VERIFIED_BY[r.table]) r.verification = VERIFIED_BY[r.table] as string;
      else if (r.newRows === r.sourceRows) r.verification = 'copy check: same row count as the source (content not compared)';
      else r.verification = `NOT VERIFIED: ${r.newRows} row(s) vs source ${r.sourceRows}; no oracle defined for this table`;
      return r;
    });
}

/** Pass dies on a wafer that stay pass dies — candidates for Down Grade / Scrap Die. */
export function passDies(seq: number, testProgram: string): Die[] {
  return [...dies(seq, testProgram).values()].filter((d) => d.pf === 'P' && d.iy === 1);
}

export interface DashboardRow {
  id: number;
  automatedPolicyId: number;
  lotSeq: number;
  waferId: string;
  src: number;
  nw: number | null;
  recordType: string;
  status: string;
  binYield: number;
  gdbnYield: number | null;
  gdbnzYield: number | null;
  modified: string | null;
}

export function dashboardRows(where: string): DashboardRow[] {
  return query(
    `select ID id, Automated_Policy_ID ap, Lot_Sequence ls, Wafer_ID w, Wafer_Sequence src, New_Wafer_Sequence nw, RecordType rt, Status st,
      Bin_Yield by_, GdbnYield gy, GdbnzYield zy, convert(varchar(23), Date_Modified, 126) dm from GDBN_Dashboard where ${where} order by ID`,
  ).map((r) => ({
    id: num(r.id),
    automatedPolicyId: num(r.ap),
    lotSeq: num(r.ls),
    waferId: String(r.w),
    src: num(r.src),
    nw: r.nw === null ? null : num(r.nw),
    recordType: String(r.rt),
    status: String(r.st),
    binYield: num(r.by_),
    gdbnYield: r.gy === null ? null : num(r.gy),
    gdbnzYield: r.zy === null ? null : num(r.zy),
    modified: r.dm === null ? null : String(r.dm),
  }));
}

/** IDs of GDBN_AutomateBusinessRules rows (any state) for a policy name. */
export function automationIds(policyName: string, activeOnly = false): number[] {
  return query(
    `select a.ID id from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = ${lit(policyName)}${activeOnly ? ' and a.IsActive = 1' : ''} order by a.ID`,
  ).map((r) => num(r.id));
}

export function dashboardRowsForPolicy(policyName: string, extra = ''): DashboardRow[] {
  const ids = automationIds(policyName);
  if (!ids.length) return [];
  return dashboardRows(`Automated_Policy_ID in (${ids.join(',')})${extra ? ` and ${extra}` : ''}`);
}

export const sqlNow = (): string => String(one(`select convert(varchar(23), getdate(), 126) t`)?.t);

/**
 * Full 09-automate-gdbn.feature oracle for one policy's automation output over
 * the given lots: G and active Z per source wafer, die invariants, dashboard
 * yields. Returns violations (empty = correct) plus counts.
 */
export function automationOutputViolations(policyName: string, lots: string[], testProgram: string = DATA.prebake): {
  violations: string[];
  sourceWafers: number;
} {
  const v: string[] = [];
  const lotSeqs = lots.map((l) => lotSequence(l, testProgram));
  const rows = dashboardRowsForPolicy(policyName, `Lot_Sequence in (${lotSeqs.join(',')})`);
  const gRows = rows.filter((r) => r.recordType === 'GDBN');
  const zRows = rows.filter((r) => r.recordType === 'GDBNZ');
  const sources = lots.flatMap((l) => originalWafers(l, testProgram));
  for (const s of sources) {
    const g = gRows.filter((r) => r.lotSeq === s.lotSeq && r.waferId === s.waferId && r.nw !== null);
    const activeG = g.filter((r) => r.nw !== null && wafer(r.nw).active);
    if (activeG.length !== 1) {
      v.push(`lot ${s.lotId} wafer ${s.waferId}: ${activeG.length} active G wafers, expected 1`);
      continue;
    }
    const gr = activeG[0] as DashboardRow;
    const gw = wafer(gr.nw as number);
    if (gr.status !== 'WAFER_CREATED') v.push(`G row ${gr.id}: Status ${gr.status}, expected WAFER_CREATED`);
    for (const x of gdbnInvariants(gw.seq, gr.src, -3, { policy: policyName, kind: 'GDBN' }).violations) v.push(`G ${gw.seq} (lot ${s.lotId} w${s.waferId}): ${x}`);
    const srcW = wafer(gr.src);
    if (!close(gr.binYield, srcW.yield)) v.push(`G row ${gr.id}: Bin_Yield ${gr.binYield}, source Yield ${srcW.yield}`);
    if (gr.gdbnYield === null || !close(gr.gdbnYield, gw.yield)) v.push(`G row ${gr.id}: GdbnYield ${gr.gdbnYield}, G Yield ${gw.yield}`);
    const z = zRows.filter((r) => r.lotSeq === s.lotSeq && r.waferId === s.waferId && r.nw !== null && wafer(r.nw).active);
    if (z.length !== 1) {
      v.push(`lot ${s.lotId} wafer ${s.waferId}: ${z.length} active Z wafers, expected 1`);
      continue;
    }
    const zr = z[0] as DashboardRow;
    const zw = wafer(zr.nw as number);
    if (zr.status !== 'GDBNZ_WAFER_CREATED') v.push(`Z row ${zr.id}: Status ${zr.status}, expected GDBNZ_WAFER_CREATED`); // QA owner 2026-11-24: Z rows GDBNZ_WAFER_CREATED, G rows WAFER_CREATED
    for (const x of gdbnInvariants(zw.seq, gw.seq, -4, { policy: policyName, kind: 'GDBNZ' }).violations) v.push(`Z ${zw.seq} (lot ${s.lotId} w${s.waferId}) vs G ${gw.seq}: ${x}`);
    if (!close(zr.binYield, srcW.yield)) v.push(`Z row ${zr.id}: Bin_Yield ${zr.binYield}, source Yield ${srcW.yield}`);
    if (zr.gdbnzYield === null || !close(zr.gdbnzYield, zw.yield)) v.push(`Z row ${zr.id}: GdbnzYield ${zr.gdbnzYield}, Z Yield ${zw.yield}`);
  }
  return { violations: v, sourceWafers: sources.length };
}

/** Count of source wafers of the lots that have an active G and an active Z wafer from the policy. */
export function automationProgress(policyName: string, lots: string[], testProgram: string = DATA.prebake): { g: number; z: number; total: number } {
  const lotSeqs = lots.map((l) => lotSequence(l, testProgram));
  const rows = dashboardRowsForPolicy(policyName, `Lot_Sequence in (${lotSeqs.join(',')}) and New_Wafer_Sequence is not null`);
  const activeSeqs = new Set(
    rows.length
      ? query(`select Wafer_Sequence s from WAFER where IsActive = 1 and Wafer_Sequence in (${rows.map((r) => r.nw).join(',')})`).map((r) => num(r.s))
      : [],
  );
  const key = (r: DashboardRow): string => `${r.lotSeq}/${r.waferId}`;
  const g = new Set(rows.filter((r) => r.recordType === 'GDBN' && activeSeqs.has(r.nw as number)).map(key));
  const z = new Set(rows.filter((r) => r.recordType === 'GDBNZ' && activeSeqs.has(r.nw as number)).map(key));
  return { g: g.size, z: z.size, total: lots.flatMap((l) => originalWafers(l, testProgram)).length };
}
