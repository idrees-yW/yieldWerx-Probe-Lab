/**
 * Generated-wafer verifier (QA owner requirement 2026-11-17: "verify all the tables from the database;
 * pass/fail dies and yield must not be compromised in any case").
 *
 * Run by scripts/run-regression.mjs around every wafer-creating phase (never on its own data):
 *   VERIFY_MODE=snapshot  — before the phase: fingerprint every source wafer of lots 73631/73632
 *                           (WAFER row, die rows, BIN_SUMMARY, row counts in every wafer-keyed table).
 *   VERIFY_MODE=verify    — after the phase, BEFORE any wafer is cleared: every active PAT-REG generated
 *                           wafer (P -2, MP -5) is checked against the independent oracle in every
 *                           wafer-keyed table, and every source wafer is diffed against the snapshot.
 * Output: reports/verification/<VERIFY_PHASE>-<mode>.json. Any pass/fail-die, bin, count or yield mismatch,
 * or any change to a source wafer, is a BLOCKER: the test fails and the orchestrator stops before clearing,
 * so the evidence stays in the database.
 */
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

import { query, q, type Row } from '../src/core/db';
import { columnFor, finalSourceWafers, isDynamicRule, nearRel, ruleK, waferDies, type Die, policyRules, round2, waferBySeq, waferOracle, type RuleRow, type WaferRow } from '../src/core/oracle';
import { PROJECT_ROOT } from '../src/core/paths';

const PHASE = process.env.VERIFY_PHASE ?? 'adhoc';
const MODE = process.env.VERIFY_MODE ?? 'verify';
const OUT = path.join(PROJECT_ROOT, 'reports', 'verification');
const FACILITIES = ['CUSTOMER X', 'CUSTOMER X NDM'];
const LOTS = ['73631', '73632'];
const PROGRAMS = ['PREBAKE', 'POSTBAKE'];
const KEY_COLUMNS = ['Wafer_Sequence', 'PAT_Wafer_Sequence', 'WaferSequence', 'DynamicWaferSequence'];
/**
 * Combined PAT + GDBN regression (VERIFY_COMBINED=1, set by web-modules/combined/run-combined.mjs): other web modules
 * legitimately write their own tables for the same source wafers (e.g. GDBN_Dashboard rows), so those tables are left
 * out of the source-wafer diff. WAFER, the die tables, BIN_SUMMARY and every PAT_* table stay strict. Off by default.
 */
const COMBINED = process.env.VERIFY_COMBINED === '1';
const OTHER_MODULE_TABLE = /^(GDBN|AMG|SWM|MVPAT|LG|Assembly|Genealogy)[_A-Za-z]*/i;
const otherModuleChange = (change: string): boolean => COMBINED && OTHER_MODULE_TABLE.test(change.split(/[ .:]/)[0] ?? '') && !/^PAT_/i.test(change);
/**
 * PAT wafers the GDBN suite's cross-module cases (TC-GDBN-REG-039..041) built on a GDBN wafer (G, Z, MG, MZ):
 * gdbn/reports/pat-on-gdbn-sources.json. Such a wafer is verified against that GDBN source wafer, not the original.
 */
type PatOnGdbn = { patWaferSeq: number; sourceWaferSeq: number; sourceKind: string; test: string };
const PAT_ON_GDBN: PatOnGdbn[] = (() => {
  const f = path.join(PROJECT_ROOT, '..', 'gdbn', 'reports', 'pat-on-gdbn-sources.json');
  try {
    return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as PatOnGdbn[]) : [];
  } catch {
    return [];
  }
})();

type KeyedTable = { table: string; column: string };

function keyedTables(): KeyedTable[] {
  return query<{ t: string; c: string }>(
    `select c.TABLE_NAME t, c.COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS c
       join INFORMATION_SCHEMA.TABLES tb on tb.TABLE_NAME=c.TABLE_NAME and tb.TABLE_TYPE='BASE TABLE'
      where c.COLUMN_NAME in (${KEY_COLUMNS.map((k) => q(k)).join(',')}) order by c.TABLE_NAME, c.COLUMN_NAME`,
  ).map((r) => ({ table: r.t, column: r.c }));
}

/**
 * Wafer-keyed tables whose rows are RULE data that only carries a wafer key, not data of the wafer.
 * PAT_RulesWithLimits holds one row per (rule, wafer) with that rule's dynamic PAT limits for the wafer, and
 * running Manual PAT with a dynamic PAT-REG rule writes one such row for the source wafer it ran on. Proved
 * on 2026-11-17: the five rows added during build-and-manual (wafers 1075, 1077, 1082, 1146, 1234) all had
 * RuleId 73/74/76 = that run's PAT-REG-CX-DYNAMIC-TP, PAT-REG-CX-DYNAMIC-DEV and PAT-REG-CXNDM-DYNAMIC-DEV.
 * Those rows are suite rule output, not a change to the source wafer (QA coordinator decision 2026-11-18), so:
 *   - the source-wafer diff excludes rows of every rule NAMED PAT-REG-*, active or not, and keeps diffing every
 *     row of every non-suite rule. Classification is by name (QA coordinator 2026-11-18), so it is identical at
 *     snapshot and verify time: the setup reset deactivates the previous run's suite rules between the two, and
 *     an active-state rule made their rows flip from "excluded" to "counted" (run of 2026-11-18, 6 false blockers);
 *   - each row of an ACTIVE suite rule is VERIFIED instead: its stored Lower/Upper limit must equal the
 *     robust-oracle dynamic limit for that rule on that wafer (median +/- K * IQR/1.35 over the wafer's pass dies),
 *     relative 1e-9. A mismatch is a BLOCKER, like any other wrong limit.
 * Die, bin, WAFER and yield checks, and every other table, are unchanged.
 */
const SUITE_RULE_IDS = `select ID from PAT_RulesDetails where Rule_Name like 'PAT-REG-%'`;
/** Automate Business Policy Rule entries of suite policies (PAT_Dashboard.Automated_Policy_ID = PAT_AutomateBusinessRules.ID). */
const SUITE_AUTOMATION_IDS = `select a.ID from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName like 'PAT-REG-%'`;
/**
 * Wafer-keyed tables holding SUITE output keyed by a source wafer: suite rule limits (PAT_RulesWithLimits) and the
 * suite automations' own processing records (PAT_Dashboard; QA coordinator 2026-11-19). Their suite rows are
 * excluded from the source-wafer diff and verified instead; rows of non-suite rules/automations stay diffed.
 */
const SUITE_KEYED: Record<string, { col: string; ids: string }> = {
  PAT_RulesWithLimits: { col: 'RuleId', ids: SUITE_RULE_IDS },
  PAT_Dashboard: { col: 'Automated_Policy_ID', ids: SUITE_AUTOMATION_IDS },
};
const ACTIVE_SUITE_RULE_IDS = `${SUITE_RULE_IDS} and IsActive=1`;
const SUITE_RULE_ROWS = 'by-name';
const LIMIT_REL_TOL = 1e-9;

/** Dynamic limits recomputed with NEAREST-RANK quartiles (s[ceil(n*p)-1]) over the same data set as the oracle: the wafer's
 *  unique included pass dies with a value for the rule's parameter. Used only to recognise known defect YWPD-28472. */
function nearestRankLimits(wafer: WaferRow, rule: RuleRow): { lo: number; hi: number } | undefined {
  const col = columnFor(wafer.Lot_Sequence, Number(rule.Test_Number), String(rule.Test_Name));
  const uniq = new Map<string, Die>();
  for (const d of waferDies(wafer, col)) if (d.iy === 1) uniq.set(`${d.X},${d.Y}`, d);
  const v = [...uniq.values()].filter((d) => d.pf === 'P' && d.v !== null).map((d) => d.v as number).sort((a, b) => a - b);
  if (!v.length) return undefined;
  const q = (p: number): number => v[Math.min(v.length - 1, Math.max(0, Math.ceil(v.length * p) - 1))] as number;
  const sigma = (q(0.75) - q(0.25)) / 1.35;
  const k = ruleK(rule);
  return { lo: q(0.5) - k * sigma, hi: q(0.5) + k * sigma };
}

/** Rows per wafer in every wafer-keyed table: table.column -> wafer -> count. With excludeSuiteRules,
 *  rule-keyed tables (SUITE_RULE_KEYED) count only the rows of non-suite rules. */
function rowCounts(tables: KeyedTable[], wafers: number[], excludeSuiteRules = false, maxRuleRowId?: number): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (!wafers.length) return out;
  const where = (t: KeyedTable): string => {
    const k = excludeSuiteRules ? SUITE_KEYED[t.table] : undefined;
    return k ? ` and isnull(${k.col},-1) not in (${k.ids})${maxRuleRowId !== undefined && t.table === 'PAT_RulesWithLimits' ? ` and ID <= ${maxRuleRowId}` : ''}` : '';
  };
  // One round trip for every table (QA owner 2026-12-07: the DB check took too long); per-table fallback on error.
  try {
    const union = tables
      .map((t) => `select ${q(`${t.table}.${t.column}`)} k, cast(${t.column} as bigint) w, count(*) n from [${t.table}] where ${t.column} in (${wafers.join(',')})${where(t)} group by ${t.column}`)
      .join(' union all ');
    for (const r of query<{ k: string; w: number; n: number }>(union)) (out[r.k] ??= {})[String(r.w)] = Number(r.n);
    return out;
  } catch {
    /* fall through to one query per table, which reports the failing table */
  }
  for (const t of tables) {
    const k = excludeSuiteRules ? SUITE_KEYED[t.table] : undefined;
    const notSuite = k ? ` and isnull(${k.col},-1) not in (${k.ids})${maxRuleRowId !== undefined && t.table === 'PAT_RulesWithLimits' ? ` and ID <= ${maxRuleRowId}` : ''}` : '';
    try {
      const rows = query<{ w: number; n: number }>(
        `select ${t.column} w, count(*) n from [${t.table}] where ${t.column} in (${wafers.join(',')})${notSuite} group by ${t.column}`,
      );
      if (rows.length) out[`${t.table}.${t.column}`] = Object.fromEntries(rows.map((r) => [String(r.w), Number(r.n)]));
    } catch (e) {
      out[`${t.table}.${t.column}`] = { error: -1 };
      console.log(`row count failed for ${t.table}.${t.column}: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`);
    }
  }
  return out;
}

const WAFER_FIELDS = 'Wafer_Sequence, Lot_Sequence, Wafer_ID, Probing_Sequence, Good_Count, Part_Count, Total_Unique_Dies, Total_Unique_Dies_WithoutFilter, cast(Yield as float) Yield, IsActive, IncludeInYield, Policy_ID, Policy_Name, Policy_Type, SourceWaferSequence, FirstProbed_Wafer_Sequence';

function sourceFingerprint(sources: WaferRow[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const seqs = sources.map((s) => s.Wafer_Sequence);
  const wafer = query(`select ${WAFER_FIELDS} from WAFER where Wafer_Sequence in (${seqs.join(',')})`);
  for (const w of wafer) out[`${String(w.Wafer_Sequence)}:WAFER`] = w;
  for (const tp of PROGRAMS) {
    const ids = sources.filter((s) => s.Program_Name === tp).map((s) => s.Wafer_Sequence);
    if (!ids.length) continue;
    const dies = query<{ w: number; n: number; hb: number; sb: number; pf: number; c: number }>(
      `select Wafer_Sequence w, count(*) n, sum(cast(isnull(HBin_Number,-1) as bigint)) hb, sum(cast(isnull(SBin_Number,-1) as bigint)) sb,
              sum(case when PF_Flag='P' then 1 else 0 end) pf, checksum_agg(checksum(X, Y, HBin_Number, SBin_Number, PF_Flag, IsIncludeInYield)) c
         from ${tp.toLowerCase()}_001 where Wafer_Sequence in (${ids.join(',')}) group by Wafer_Sequence`,
    );
    for (const d of dies) out[`${d.w}:dies`] = { n: d.n, hb: d.hb, sb: d.sb, pf: d.pf, c: d.c };
  }
  const bs = query<{ w: number; n: number; s: number; c: number }>(
    `select Wafer_Sequence w, count(*) n, sum(cast(NumberOfParts as bigint)) s, checksum_agg(checksum(BinRecordType, BinNumber, HeadNumber, SiteNumber, NumberOfParts)) c
       from BIN_SUMMARY where Wafer_Sequence in (${seqs.join(',')}) group by Wafer_Sequence`,
  );
  for (const b of bs) out[`${b.w}:BIN_SUMMARY`] = { n: b.n, s: b.s, c: b.c };
  return out;
}

function allSources(): WaferRow[] {
  return FACILITIES.flatMap((f) => finalSourceWafers(f, '4670', PROGRAMS, LOTS));
}

function write(name: string, data: unknown): string {
  fs.mkdirSync(OUT, { recursive: true });
  const p = path.join(OUT, `${PHASE}-${name}.json`);
  fs.writeFileSync(p, JSON.stringify(data, null, 1));
  return p;
}

type Check = { what: string; expected: unknown; actual: unknown; ok: boolean; blocker: boolean };

test(`generated wafers — ${PHASE} — ${MODE}`, async () => {
  test.setTimeout(60 * 60_000);
  const tables = keyedTables();
  const sources = allSources();

  if (MODE === 'snapshot') {
    const snap = { at: new Date().toISOString(), sources: sources.map((s) => s.Wafer_Sequence), fingerprint: sourceFingerprint(sources), rowCounts: rowCounts(tables, sources.map((s) => s.Wafer_Sequence), true), suiteRuleRowsExcluded: true, suiteRuleRows: SUITE_RULE_ROWS, limitRowsMaxId: Number(query<{ m: number }>('select max(ID) m from PAT_RulesWithLimits')[0]?.m ?? 0) };
    console.log(`snapshot of ${sources.length} source wafers -> ${write('snapshot', snap)}`);
    return;
  }

  const report: Record<string, unknown> = { at: new Date().toISOString(), phase: PHASE, keyedTables: tables.map((t) => `${t.table}.${t.column}`) };
  const blockers: string[] = [];
  const knownDefects: string[] = [];

  // ---- source wafers untouched
  const snapFile = path.join(OUT, `${process.env.VERIFY_SNAPSHOT_PHASE ?? PHASE}-snapshot.json`);
  if (fs.existsSync(snapFile)) {
    const snap = JSON.parse(fs.readFileSync(snapFile, 'utf8')) as {
      fingerprint: Record<string, unknown>;
      rowCounts: Record<string, Record<string, number>>;
      suiteRuleRowsExcluded?: boolean;
      suiteRuleRows?: string;
    };
    if (!snap.suiteRuleRowsExcluded) blockers.push(`snapshot ${snapFile} predates the suite-rule exclusion; re-take it (row counts are not comparable)`);
    // A snapshot taken under the old active-state classification is not comparable for rule-keyed tables. Its
    // non-suite counts are reconstructed from the rows that existed when it was taken (ID <= VERIFY_LIMIT_ROWS_MAX_ID,
    // which the caller must establish from evidence); without that the comparison is refused as a blocker.
    let snapCounts = snap.rowCounts;
    if (snap.suiteRuleRows !== SUITE_RULE_ROWS) {
      const w = process.env.VERIFY_LIMIT_ROWS_MAX_ID;
      if (!w) blockers.push(`snapshot ${snapFile} uses the old active-state suite-rule classification; set VERIFY_LIMIT_ROWS_MAX_ID or re-take it`);
      else {
        const rebuilt = rowCounts(tables.filter((t) => (t.table === 'PAT_RulesWithLimits')), sources.map((s) => s.Wafer_Sequence), true, Number(w));
        snapCounts = { ...snap.rowCounts };
        for (const t of tables.filter((x) => (x.table === 'PAT_RulesWithLimits'))) snapCounts[`${t.table}.${t.column}`] = rebuilt[`${t.table}.${t.column}`] ?? {};
        report.legacySnapshotReconstruction = { limitRowsMaxId: Number(w), rebuilt };
      }
    }
    const now = sourceFingerprint(sources);
    const nowCounts = rowCounts(tables, sources.map((s) => s.Wafer_Sequence), true);
    const changed: string[] = [];
    for (const [k, v] of Object.entries(snap.fingerprint)) if (JSON.stringify(now[k]) !== JSON.stringify(v)) changed.push(`${k}: ${JSON.stringify(v)} -> ${JSON.stringify(now[k])}`);
    for (const [t, m] of Object.entries(snapCounts)) for (const [w, n] of Object.entries(m)) if ((nowCounts[t]?.[w] ?? 0) !== n) changed.push(`${t} wafer ${w}: ${n} -> ${nowCounts[t]?.[w] ?? 0} rows`);
    for (const [t, m] of Object.entries(nowCounts)) for (const [w, n] of Object.entries(m)) if (snapCounts[t]?.[w] === undefined) changed.push(`${t} wafer ${w}: 0 -> ${n} rows`);
    report.sourceWafersUntouched = { compared: sources.length, changed };
    // Rows of active suite rules on source wafers: excluded from the diff above, verified against the oracle here.
    const suiteRows = query<{ ID: number; RuleId: number; Rule_Name: string; w: number; lo: number | null; hi: number | null }>(
      `select l.ID, l.RuleId, r.Rule_Name, l.DynamicWaferSequence w, cast(l.LowerPatLimit as float) lo, cast(l.UpperPatLimit as float) hi
         from PAT_RulesWithLimits l join PAT_RulesDetails r on r.ID=l.RuleId
        where r.ID in (${ACTIVE_SUITE_RULE_IDS}) and l.DynamicWaferSequence in (${sources.map((s) => s.Wafer_Sequence).join(',')})
        order by l.DynamicWaferSequence, l.ID`,
    );
    report.suiteRuleRowsOnSources = suiteRows.map((s) => {
      const rule = query<RuleRow>(`select * from PAT_RulesDetails where ID=${Number(s.RuleId)}`)[0];
      const wafer = waferBySeq(Number(s.w));
      const lim = rule && isDynamicRule(rule) ? waferOracle(wafer, [rule]).rules[0]?.limits : undefined;
      const ok = lim !== undefined && s.lo !== null && s.hi !== null && nearRel(Number(s.lo), lim.lo, LIMIT_REL_TOL) && nearRel(Number(s.hi), lim.hi, LIMIT_REL_TOL);
      const what = `PAT_RulesWithLimits row ${s.ID} (${s.Rule_Name}, wafer ${s.w})`;
      // Known defect YWPD-28472 (QA owner 2026-11-19): the PAT automation uses nearest-rank quartiles instead of the
      // specified interpolated (n+1)p. A row whose ONLY difference is explained by that (stored = nearest-rank
      // recomputation over the same pass dies, rel 1e-9) is reported, not blocking. Any other difference blocks.
      // Die, bin, yield and dashboard checks stay blocking against the interpolated oracle.
      let knownDefect: string | undefined;
      if (lim && !ok && rule && s.lo !== null && s.hi !== null) {
        const nr = nearestRankLimits(wafer, rule);
        if (nr && nearRel(Number(s.lo), nr.lo, LIMIT_REL_TOL) && nearRel(Number(s.hi), nr.hi, LIMIT_REL_TOL)) knownDefect = 'YWPD-28472';
      }
      if (!lim) blockers.push(`${what}: no dynamic oracle limit (rule missing or not dynamic)`);
      else if (!ok && knownDefect) knownDefects.push(`${what}: stored lo/hi ${s.lo}/${s.hi} = nearest-rank quartiles; interpolated oracle ${lim.lo}/${lim.hi} (known defect ${knownDefect})`);
      else if (!ok) blockers.push(`${what}: stored lo/hi ${s.lo}/${s.hi} != oracle ${lim.lo}/${lim.hi} (rel ${LIMIT_REL_TOL})`);
      return { id: s.ID, ruleId: s.RuleId, rule: s.Rule_Name, wafer: s.w, stored: [s.lo, s.hi], oracle: lim ? [lim.lo, lim.hi] : null, ok, knownDefect };
    });
    // Suite automations' dashboard rows on source wafers: verified as module output (QA coordinator 2026-11-19).
    const dash = query<{ ID: number; a: number; p: string; w: number; pw: number | null; st: string; dy: number | null }>(
      `select d.ID, d.Automated_Policy_ID a, p.PolicyName p, d.Wafer_Sequence w, d.PAT_Wafer_Sequence pw, d.Status st, cast(d.DPAT_Yield as float) dy
         from PAT_Dashboard d join PAT_AutomateBusinessRules a on a.ID=d.Automated_Policy_ID join PAT_Policies p on p.ID=a.PolicyID
        where p.PolicyName like 'PAT-REG-%' and isnull(d.IsActive,1)=1 and d.Wafer_Sequence in (${sources.map((x) => x.Wafer_Sequence).join(',')})`,
    );
    const byPolicy: Record<string, number> = {};
    report.suiteDashboardRowsOnSources = dash.map((d) => {
      byPolicy[d.p] = (byPolicy[d.p] ?? 0) + 1;
      const pw = d.pw ? query<{ n: number }>(`select count(*) n from WAFER where Wafer_Sequence=${d.pw} and isnull(IsActive,1)=1 and Probing_Sequence=-2`)[0]?.n ?? 0 : 0;
      const o = waferOracle(waferBySeq(Number(d.w)), policyRules(d.p));
      const ok = d.st === 'WAFER_CREATED' && Number(pw) === 1 && d.dy !== null && round2(Number(d.dy)) === round2(o.yield);
      if (!ok) blockers.push(`PAT_Dashboard row ${d.ID} (${d.p}, source ${d.w}): Status ${d.st}, P wafer ${d.pw} present=${pw}, DPAT_Yield ${d.dy} vs oracle ${round2(o.yield)}`);
      return { id: d.ID, policy: d.p, source: d.w, pWafer: d.pw, status: d.st, dpatYield: d.dy, oracleYield: round2(o.yield), ok };
    });
    report.suiteDashboardRowsPerPolicy = byPolicy;
    const otherModule = changed.filter(otherModuleChange);
    if (otherModule.length) report.otherModuleSourceRows = { excludedInCombinedMode: otherModule.length, examples: otherModule.slice(0, 5) };
    for (const c of changed.filter((x) => !otherModuleChange(x))) blockers.push(`source wafer changed: ${c}`);
  } else {
    report.sourceWafersUntouched = 'no snapshot for this phase';
  }

  // ---- generated PAT-REG wafers
  const gen = query<{ s: number }>(
    `select Wafer_Sequence s from WAFER where Probing_Sequence in (-2,-5) and isnull(IsActive,1)=1 and Policy_Name like 'PAT-REG-%' order by Wafer_Sequence`,
  ).map((r) => waferBySeq(Number(r.s)));
  const genCounts = rowCounts(tables, gen.map((g) => g.Wafer_Sequence));
  const perWafer: Record<string, unknown>[] = [];
  const policyCache = new Map<string, ReturnType<typeof policyRules>>();

  for (const g of gen) {
    const checks: Check[] = [];
    const chk = (what: string, expected: unknown, actual: unknown, blocker = true, ok = JSON.stringify(expected) === JSON.stringify(actual)): void => {
      checks.push({ what, expected, actual, ok, blocker });
      if (!ok && blocker) blockers.push(`wafer ${g.Wafer_Sequence}: ${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    };
    const w = query(`select ${WAFER_FIELDS} from WAFER where Wafer_Sequence=${g.Wafer_Sequence}`)[0] as Row;
    const lotFac = query<{ f: string; tp: string; lot: string }>(`select Facility_ID f, Program_Name tp, Lot_ID lot from LOT where Lot_Sequence=${g.Lot_Sequence}`)[0];
    const onGdbn = PAT_ON_GDBN.find((x) => x.patWaferSeq === g.Wafer_Sequence);
    const src = onGdbn
      ? waferBySeq(onGdbn.sourceWaferSeq)
      : FACILITIES.flatMap((f) => finalSourceWafers(f, '4670', [g.Program_Name], [g.Lot_ID])).find((s) => s.Lot_Sequence === g.Lot_Sequence && s.Wafer_ID === g.Wafer_ID);
    if (onGdbn) checks.push({ what: `source = GDBN ${onGdbn.sourceKind} wafer ${onGdbn.sourceWaferSeq} (${onGdbn.test})`, expected: onGdbn.sourceWaferSeq, actual: src?.Wafer_Sequence, ok: true, blocker: false });
    const policy = String(w.Policy_Name);
    if (!src) {
      blockers.push(`wafer ${g.Wafer_Sequence}: no source wafer found`);
      perWafer.push({ wafer: g.Wafer_Sequence, error: 'no source' });
      continue;
    }
    if (!policyCache.has(policy)) policyCache.set(policy, policyRules(policy));
    const rules = policyCache.get(policy) ?? [];
    const o = waferOracle(src, rules);
    const table = `${g.Program_Name.toLowerCase()}_001`;

    // die level: generated vs source + oracle
    const dieRows = (seq: number): Map<string, { hb: number | null; sb: number | null; pf: string; iy: number }> =>
      new Map(
        query<{ X: number; Y: number; hb: number | null; sb: number | null; pf: string; iy: number }>(
          `select X, Y, HBin_Number hb, SBin_Number sb, PF_Flag pf, cast(IsIncludeInYield as int) iy from ${table} where Wafer_Sequence=${seq}`,
        ).map((d) => [`${d.X},${d.Y}`, { hb: d.hb === null ? null : Number(d.hb), sb: d.sb === null ? null : Number(d.sb), pf: String(d.pf), iy: Number(d.iy) }]),
      );
    const gd = dieRows(g.Wafer_Sequence);
    const sd = dieRows(src.Wafer_Sequence);
    const flagged = new Map(o.fails.map((f) => [`${f.X},${f.Y}`, f]));
    const changedDies: string[] = [];
    const unexplained: string[] = [];
    let downgradedGood = 0;
    for (const [xy, s] of sd) {
      const d = gd.get(xy);
      if (!d) {
        unexplained.push(`${xy}: missing on the generated wafer`);
        continue;
      }
      const f = flagged.get(xy);
      const exp = f ? { hb: f.hb, sb: f.sb, pf: f.failFlag ? 'F' : s.pf } : { hb: s.hb, sb: s.sb, pf: s.pf };
      if (d.hb === exp.hb && d.sb === exp.sb && d.pf === exp.pf && d.iy === s.iy) {
        if (f) changedDies.push(`${xy}: HB${s.hb}/SB${s.sb}/${s.pf} -> HB${d.hb}/SB${d.sb}/${d.pf} (PAT ${f.side} fail of ${f.rule}, value ${f.v})`);
        continue;
      }
      // TC-PAT-REG-028 manual "Down Grade / Scrap Die" to bin 65 on an MP wafer is an explained change.
      if (Number(w.Probing_Sequence) === -5 && d.hb === 65 && d.sb === 65 && !f) {
        changedDies.push(`${xy}: HB${s.hb}/SB${s.sb}/${s.pf} -> HB65/SB65/${d.pf} (manual Down Grade / Scrap Die, TC-PAT-REG-028)`);
        if (s.pf === 'P' && s.iy === 1) downgradedGood++;
        continue;
      }
      unexplained.push(`${xy}: source HB${s.hb}/SB${s.sb}/${s.pf}/IY${s.iy}, expected HB${exp.hb}/SB${exp.sb}/${exp.pf}, got HB${d.hb}/SB${d.sb}/${d.pf}/IY${d.iy}`);
    }
    for (const xy of gd.keys()) if (!sd.has(xy)) unexplained.push(`${xy}: extra die on the generated wafer`);
    chk('die rows: count equals source', sd.size, gd.size);
    chk('die rows: every changed die explained by the oracle (or TC-028 downgrade)', [], unexplained.slice(0, 50));

    // WAFER row
    const good = o.good - downgradedGood;
    chk('WAFER.Probing_Sequence', Number(w.Probing_Sequence) === -5 ? -5 : -2, Number(w.Probing_Sequence));
    chk('WAFER.Wafer_ID = source', src.Wafer_ID, String(w.Wafer_ID));
    chk('WAFER.Lot_Sequence = source', src.Lot_Sequence, Number(w.Lot_Sequence));
    chk('WAFER.Policy_Type', 'PAT', w.Policy_Type);
    chk('WAFER.Policy_ID = active policy', query<{ id: number }>(`select ID id from PAT_Policies where PolicyName=${q(policy)} and IsActive=1`)[0]?.id, Number(w.Policy_ID));
    chk('WAFER.Total_Unique_Dies = oracle (IncludeInYield=1)', o.total, Number(w.Total_Unique_Dies));
    chk('WAFER.Good_Count = oracle', good, Number(w.Good_Count));
    const srcRow = query(`select Part_Count, Good_Count from WAFER where Wafer_Sequence=${src.Wafer_Sequence}`)[0] as Row;
    chk('WAFER.Part_Count (tested dies) = source', Number(srcRow.Part_Count), Number(w.Part_Count));
    chk('bad dies (Part_Count - Good_Count) = source tested - oracle good', Number(srcRow.Part_Count) - good, Number(w.Part_Count) - Number(w.Good_Count));
    chk('WAFER.Yield = oracle (2 dp)', round2((100 * good) / o.total), round2(Number(w.Yield)));
    chk('WAFER.IsActive', true, w.IsActive);

    // BIN_SUMMARY vs the generated wafer's own die rows (hard and soft, all-sites rows)
    for (const [kind, col] of [['H', 'HBin_Number'], ['S', 'SBin_Number']] as const) {
      const dieCount = new Map(query<{ b: number; n: number }>(`select ${col} b, count(*) n from ${table} where Wafer_Sequence=${g.Wafer_Sequence} and ${col} is not null group by ${col}`).map((r) => [Number(r.b), Number(r.n)]));
      const bs = new Map(
        query<{ b: number; n: number }>(
          `select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=${g.Wafer_Sequence} and upper(left(BinRecordType,1))='${kind}' and HeadNumber=255 group by BinNumber`,
        ).map((r) => [Number(r.b), Number(r.n)]),
      );
      const diff: string[] = [];
      for (const b of new Set([...dieCount.keys(), ...bs.keys()])) if ((dieCount.get(b) ?? 0) !== (bs.get(b) ?? 0)) diff.push(`${kind}${b}: dies ${dieCount.get(b) ?? 0}, BIN_SUMMARY ${bs.get(b) ?? 0}`);
      chk(`BIN_SUMMARY ${kind}-bins (head 255) = die-level counts`, [], diff);
    }

    // PAT dashboard (automation P wafers only)
    if (Number(w.Probing_Sequence) === -2) {
      const dash = query(`select * from PAT_Dashboard where PAT_Wafer_Sequence=${g.Wafer_Sequence} and isnull(IsActive,1)=1`);
      chk('PAT_Dashboard: one row for the P wafer', 1, dash.length);
      if (dash[0]) {
        chk('PAT_Dashboard.Wafer_Sequence = source', src.Wafer_Sequence, Number(dash[0].Wafer_Sequence));
        chk('PAT_Dashboard.Bin_Yield = source WAFER.Yield (2 dp)', round2(Number(src.Yield)), round2(Number(dash[0].Bin_Yield)));
        chk('PAT_Dashboard.DPAT_Yield = oracle yield (2 dp)', round2((100 * good) / o.total), round2(Number(dash[0].DPAT_Yield)));
        chk('PAT_Dashboard.Status', 'WAFER_CREATED', dash[0].Status);
      }
    }

    // Stored PAT limits (dynamic limits per wafer) — limits within 1e-4 relative; decisions already compared die by die
    const lim = query(`select RuleId, cast(LowerPatLimit as float) lo, cast(UpperPatLimit as float) hi, DynamicWaferSequence from PAT_RulesWithLimits where DynamicWaferSequence in (${g.Wafer_Sequence},${src.Wafer_Sequence})`);
    const limitNotes = lim.map((l) => {
      const rule = rules.find((r) => r.ID === Number(l.RuleId)) ?? rules.find((r) => r.Rule_Name === query<{ n: string }>(`select Rule_Name n from PAT_RulesDetails where ID=${Number(l.RuleId)}`)[0]?.n);
      const ol = o.rules.find((x) => x.rule === rule?.Rule_Name)?.limits;
      const rel = (a: number, b: number): number => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
      return { wafer: Number(l.DynamicWaferSequence), rule: rule?.Rule_Name, stored: [l.lo, l.hi], oracle: ol ? [ol.lo, ol.hi] : null, withinRel1e4: ol ? rel(Number(l.lo), ol.lo) <= 1e-4 && rel(Number(l.hi), ol.hi) <= 1e-4 : null };
    });
    chk('PAT_RulesWithLimits rows within 1e-4 relative of the oracle (informational)', true, limitNotes.every((x) => x.withinRel1e4 !== false), false);

    // every other wafer-keyed table with rows for the generated wafer
    const verified = new Set([`${table}.Wafer_Sequence`, 'WAFER.Wafer_Sequence', 'BIN_SUMMARY.Wafer_Sequence', 'PAT_Dashboard.PAT_Wafer_Sequence', 'PAT_RulesWithLimits.DynamicWaferSequence']);
    const tablesForWafer: { table: string; rows: number; status: string }[] = [];
    for (const [t, m] of Object.entries(genCounts)) {
      const n = m[String(g.Wafer_Sequence)];
      if (!n) continue;
      if (verified.has(t)) {
        tablesForWafer.push({ table: t, rows: n, status: 'verified (values vs oracle / die level)' });
        continue;
      }
      const [tb, col] = t.split('.');
      const srcN = Number(query<{ n: number }>(`select count(*) n from [${tb}] where ${col}=${src.Wafer_Sequence}`)[0]?.n ?? 0);
      tablesForWafer.push({ table: t, rows: n, status: srcN === n ? `row count equals source (${srcN}); values not verified` : `row count ${n} vs source ${srcN}; values not verified` });
    }
    perWafer.push({
      wafer: g.Wafer_Sequence,
      lot: lotFac?.lot,
      facility: lotFac?.f,
      testProgram: g.Program_Name,
      waferId: g.Wafer_ID,
      probingSequence: Number(w.Probing_Sequence),
      policy,
      source: src.Wafer_Sequence,
      oracle: { total: o.total, originalGood: o.originalGood, patFails: o.fails.length, lower: o.lowerFails, upper: o.upperFails, good, yield: round2((100 * good) / o.total), limits: o.rules.map((r) => ({ rule: r.rule, lo: r.limits.lo, hi: r.limits.hi })) },
      checks,
      changedDies,
      storedLimits: limitNotes,
      tables: tablesForWafer,
    });
  }

  // tables with rows for any generated wafer that no check above covers
  report.generatedWafers = perWafer;
  report.tablesWithGeneratedRows = Object.keys(genCounts);
  report.blockers = blockers;
  report.knownDefects = knownDefects;
  const file = write('verify', report);
  console.log(`verified ${gen.length} generated PAT-REG wafer(s); ${blockers.length} blocker(s) -> ${file}`);
  for (const b of blockers.slice(0, 40)) console.log(`BLOCKER ${b}`);
  console.log(`${knownDefects.length} known-defect row(s) (reported, not blocking)`);
  for (const k of knownDefects.slice(0, 40)) console.log(`KNOWN-DEFECT ${k}`);
  expect(blockers, 'pass/fail dies, bins, counts, yields and source wafers').toEqual([]);
});
