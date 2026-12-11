import fs from 'node:fs';
import path from 'node:path';
/**
 * Independent PAT oracle — every expected business value the suite asserts is
 * computed here from raw die rows and the rule definition, never read back
 * from the screen or table under test.
 *
 *   Seed (static) limits = Robust Mean +/- K x Robust Sigma over the
 *     PF_Flag='P' readings of the rule's parameter in the selected lots,
 *     Robust Mean = median, Robust Sigma = IQR / 1.35, quartiles at position
 *     (n+1)p, over EVERY die record of the lots' wafers — sources (1, 2, -1)
 *     and generated wafers (P -2, G -3, Z -4, MP -5 ...) alike. QA owner
 *     2026-11-17: including the generated records is the intended behaviour;
 *     it reproduces the app's seed exactly (0.6535033333 / 0.6587166667 on
 *     2026-11-16 with P/G/Z wafers on the lots; source-only 0.6534367778
 *     matched when no generated wafer existed).
 *   Dynamic limits = the same formula over the wafer's own PF_Flag='P'
 *     readings (unique X/Y, IncludeInYield = 1).
 *   PAT fail = a pass die whose reading lies outside the limits on the side(s)
 *     "PAT Limit to Apply" names; below -> the rule's lower bin, above -> the
 *     rule's upper bin. Good = pass dies - PAT fails (only fail-flagged bins
 *     reduce Good). Yield = Good / Total_Unique_Dies x 100, counting dies with
 *     IncludeInYield = 1.
 *   The column of a parameter on a given wafer comes from TEST_PARAM_MAP
 *     (Lot_Sequence + Test_Number + Test_Name), so a Device-level rule is
 *     evaluated on POSTBAKE wafers with POSTBAKE's own column.
 */
import { GENERATED_PROBING_SEQUENCES, LOOKUP } from './suite';
import { num, one, q, query, type Row } from './db';
import { PROJECT_ROOT } from './paths';

const GEN = GENERATED_PROBING_SEQUENCES.join(',');

// ---------------------------------------------------------------- statistics

/** Quantile at position (n+1)p of an ascending array (clamped to the ends). */
export function quantileN1(sorted: readonly number[], p: number): number {
  if (!sorted.length) throw new Error('quantile of an empty set');
  const i = (sorted.length + 1) * p - 1;
  const lo = Math.min(sorted.length - 1, Math.max(0, Math.floor(i)));
  const hi = Math.min(sorted.length - 1, lo + 1);
  const frac = Math.max(0, Math.min(1, i - lo));
  return (sorted[lo] as number) + ((sorted[hi] as number) - (sorted[lo] as number)) * frac;
}

export interface RobustLimits {
  n: number;
  median: number;
  q1: number;
  q3: number;
  sigma: number;
  k: number;
  lo: number;
  hi: number;
}

export function robustLimits(values: readonly number[], k: number): RobustLimits {
  const s = [...values].sort((a, b) => a - b);
  const median = quantileN1(s, 0.5);
  const q1 = quantileN1(s, 0.25);
  const q3 = quantileN1(s, 0.75);
  const sigma = (q3 - q1) / 1.35;
  return { n: s.length, median, q1, q3, sigma, k, lo: median - k * sigma, hi: median + k * sigma };
}

export const near = (a: number, b: number, tol: number): boolean => Math.abs(a - b) <= tol;
export const nearRel = (a: number, b: number, rel: number): boolean =>
  Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b), 1e-12);

// ---------------------------------------------------------------- rules

export type RuleRow = Row & {
  ID: number;
  Rule_Name: string;
  Facility: string;
  Device: string;
  Test_Program: string;
  Test_Number: number;
  Test_Name: string;
  Column_Name: string;
};

export function activeRule(name: string): RuleRow | undefined {
  return one<RuleRow>(`select * from PAT_RulesDetails where Rule_Name=${q(name)} and IsActive=1`);
}

export function requireActiveRule(name: string): RuleRow {
  const r = activeRule(name);
  if (!r) throw new Error(`No active PAT_RulesDetails row for "${name}"`);
  return r;
}

export const isDynamicRule = (r: Row): boolean => r.Is_Dynamic_Pat_Limit_Applied === true;

export function ruleK(r: Row): number {
  const k = isDynamicRule(r) ? num(r.Dynamic_val_K) : num(r.Static_Val_K);
  if (k === null) throw new Error(`Rule ${String(r.Rule_Name)} stores no K`);
  return k;
}

export interface RuleBins {
  lowerHb: number | null;
  lowerSb: number | null;
  upperHb: number | null;
  upperSb: number | null;
  lowerFail: boolean;
  upperFail: boolean;
}

export function ruleBins(r: Row): RuleBins {
  const d = isDynamicRule(r);
  const pick = (dyn: string, stat: string): number | null => num(d ? r[dyn] : (r[stat] ?? r[dyn]));
  return {
    lowerHb: pick('Dynamic_Failed_Bin_Number_Lower', 'Static_Failed_Bin_Number_Lower'),
    lowerSb: pick('Dynamic_Failed_Soft_Bin_Number_Lower', 'Static_Failed_Soft_Bin_Number_Lower'),
    upperHb: pick('Dynamic_Failed_Bin_Number_Upper', 'Static_Failed_Bin_Number_Upper'),
    upperSb: pick('Dynamic_Failed_Soft_Bin_Number_Upper', 'Static_Failed_Soft_Bin_Number_Upper'),
    lowerFail: num(r.PassFailFlagLower) !== LOOKUP.flag.Pass,
    upperFail: num(r.PassFailFlagUpper) !== LOOKUP.flag.Pass,
  };
}

/** The active rules of a policy, in OrderSequence; an edited rule resolves to its active version by name. */
export function policyRules(policyName: string): RuleRow[] {
  const links = query<{ RuleID: number; OrderSequence: number | null; Rule_Name: string }>(
    `select pr.RuleID, pr.OrderSequence, r.Rule_Name from PAT_PolicyWithRules pr
       join PAT_Policies p on p.ID = pr.PolicyID join PAT_RulesDetails r on r.ID = pr.RuleID
      where p.PolicyName=${q(policyName)} and p.IsActive=1 and isnull(pr.IsActive,1)=1
      order by isnull(pr.OrderSequence,0), pr.ID`,
  );
  if (!links.length) throw new Error(`Policy "${policyName}" has no active rules`);
  return links.map((l) => requireActiveRule(l.Rule_Name));
}

// ---------------------------------------------------------------- seed

export interface SeedInput {
  facility: string;
  device: string;
  testProgram: string;
  lots: readonly string[];
  k: number;
  testNumber: number;
  testName: string;
  /**
   * Pin the data set: only wafers with Wafer_Sequence <= this value count (generated wafers included, as the app
   * computes it). Used to recompute a seed as it was when the rule was saved, after later wafers were added.
   */
  maxWaferSequence?: number;
}

/** Static seed limits over the pass dies of the selected lots, generated wafers included (as the app computes it). */
export function seedOracle(i: SeedInput): RobustLimits {
  const lots = query<{ Lot_Sequence: number; Lot_ID: string }>(
    `select Lot_Sequence, Lot_ID from LOT where Facility_ID=${q(i.facility)} and Part_Type=${q(i.device)}
       and Program_Name=${q(i.testProgram)} and Lot_ID in (${i.lots.map(q).join(',')})`,
  );
  if (lots.length !== i.lots.length) throw new Error(`Seed oracle: expected ${i.lots.length} lots, found ${lots.length}`);
  const values: number[] = [];
  for (const lot of lots) {
    const col = columnFor(lot.Lot_Sequence, i.testNumber, i.testName);
    const table = `${i.testProgram.toLowerCase()}_001`;
    const rows = query<{ x: number }>(
      `select cast(d.${col} as float) x from ${table} d join WAFER w on w.Wafer_Sequence=d.Wafer_Sequence
        where w.Lot_Sequence=${lot.Lot_Sequence} and d.PF_Flag='P' and d.${col} is not null${i.maxWaferSequence !== undefined ? ` and w.Wafer_Sequence <= ${i.maxWaferSequence}` : ''}`,
    );
    for (const r of rows) values.push(Number(r.x));
  }
  if (!values.length) throw new Error('Seed oracle: no pass readings');
  return robustLimits(values, i.k);
}

const columnCache = new Map<string, string>();

/** The die-table column holding a parameter for one lot (TEST_PARAM_MAP). */
export function columnFor(lotSequence: number, testNumber: number, testName: string): string {
  const key = `${lotSequence}|${testNumber}|${testName}`;
  const cached = columnCache.get(key);
  if (cached) return cached;
  const r = one<{ Column_Name: string }>(
    `select top 1 Column_Name from TEST_PARAM_MAP where Lot_Sequence=${lotSequence}
       and abs(Test_Number - ${testNumber}) < 1e-9 and ltrim(rtrim(Test_Name))=${q(testName.trim())}`,
  );
  if (!r?.Column_Name || !/^[A-Za-z0-9_]+$/.test(r.Column_Name)) {
    throw new Error(`TEST_PARAM_MAP has no column for test ${testNumber} "${testName}" on lot sequence ${lotSequence}`);
  }
  columnCache.set(key, r.Column_Name);
  return r.Column_Name;
}

// ---------------------------------------------------------------- wafers

export interface WaferRow {
  Wafer_Sequence: number;
  Wafer_ID: string;
  Lot_Sequence: number;
  Lot_ID: string;
  Program_Name: string;
  Probing_Sequence: number | null;
  Total_Unique_Dies: number;
  Good_Count: number;
  Yield: number;
}

const WAFER_COLS = `w.Wafer_Sequence, w.Wafer_ID, w.Lot_Sequence, l.Lot_ID, l.Program_Name, w.Probing_Sequence,
  w.Total_Unique_Dies, w.Good_Count, cast(w.Yield as float) Yield`;

export function waferBySeq(seq: number): WaferRow {
  const w = one<WaferRow & Row>(`select ${WAFER_COLS} from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where w.Wafer_Sequence=${seq}`);
  if (!w) throw new Error(`No WAFER row ${seq}`);
  return w;
}

/**
 * Final source wafers of a selection: one per lot + Wafer_ID, the merged (-1)
 * wafer when present, otherwise the highest positive probe. Generated wafers
 * never count as sources.
 */
export function finalSourceWafers(facility: string, device: string, testPrograms: readonly string[], lots: readonly string[]): WaferRow[] {
  const rows = query<WaferRow & Row>(
    `select ${WAFER_COLS} from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence
      where l.Facility_ID=${q(facility)} and l.Part_Type=${q(device)} and l.Program_Name in (${testPrograms.map(q).join(',')})
        and l.Lot_ID in (${lots.map(q).join(',')}) and isnull(w.Probing_Sequence,1) not in (${GEN}) and isnull(w.IsActive,1)=1`,
  );
  const best = new Map<string, WaferRow>();
  const rank = (ps: number | null): number => (ps === -1 ? 1e6 : (ps ?? 1));
  for (const r of rows) {
    const key = `${r.Lot_Sequence}|${r.Wafer_ID}`;
    const cur = best.get(key);
    if (!cur || rank(r.Probing_Sequence) > rank(cur.Probing_Sequence)) best.set(key, r);
  }
  return [...best.values()].sort((a, b) => a.Lot_Sequence - b.Lot_Sequence || Number(a.Wafer_ID) - Number(b.Wafer_ID));
}

/** The source wafer Manual PAT selects for lot/wafer: the final source as above. */
export function sourceWafer(facility: string, lot: string, waferId: string, testProgram = 'PREBAKE', device = '4670'): WaferRow {
  const w = finalSourceWafers(facility, device, [testProgram], [lot]).find((x) => x.Wafer_ID === waferId);
  if (!w) throw new Error(`No source wafer ${facility}/${testProgram}/${lot}/${waferId}`);
  return w;
}

export interface Die {
  X: number;
  Y: number;
  pf: string;
  hb: number | null;
  sb: number | null;
  iy: number;
  v: number | null;
}

// The post-phase verification (VERIFY_PHASE set) reads wafers that no longer change, so each wafer/column is read
// once per process. Scenario steps (no VERIFY_PHASE) always read fresh, because they poll wafers still being created.
const dieCache = new Map<string, Die[]>();
export function waferDies(w: WaferRow, column: string): Die[] {
  const key = `${w.Wafer_Sequence}|${column}`;
  const hit = process.env.VERIFY_PHASE ? dieCache.get(key) : undefined;
  if (hit) return hit;
  const dies = readWaferDies(w, column);
  if (process.env.VERIFY_PHASE) dieCache.set(key, dies);
  return dies;
}
function readWaferDies(w: WaferRow, column: string): Die[] {
  const table = `${w.Program_Name.toLowerCase()}_001`;
  return query<Die & Row>(
    `select X, Y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy, cast(${column} as float) v
       from ${table} where Wafer_Sequence=${w.Wafer_Sequence}`,
  ).map((d) => ({ X: Number(d.X), Y: Number(d.Y), pf: String(d.pf), hb: num(d.hb), sb: num(d.sb), iy: Number(d.iy), v: num(d.v) }));
}

export interface PatFail {
  X: number;
  Y: number;
  v: number;
  side: 'lower' | 'upper';
  rule: string;
  hb: number | null;
  sb: number | null;
  failFlag: boolean;
}

export interface RuleOutcome {
  rule: string;
  column: string;
  limits: { lo: number; hi: number };
  fails: PatFail[];
}

export interface WaferOracle {
  source: WaferRow;
  total: number;
  originalGood: number;
  rules: RuleOutcome[];
  /** Union of fails, one per die (first failing rule in policy order wins). */
  fails: PatFail[];
  lowerFails: number;
  upperFails: number;
  good: number;
  yield: number;
  /**
   * Histogram / Trend tabs (YWPD-27058 declined 2026-11-30 as intended behaviour): they count a die as Pass only
   * if it passed AND has a value for the PAT test (the first rule's test), after removing PAT fails; the
   * percentage is over ALL dies. Example 73631 wafer 7: 685 passed - 342 without a value - 2 PAT fails = 341.
   */
  valueGood: number;
  valueYield: number;
}

/**
 * Oracle for one source wafer under an ordered set of rules. `staticOverride`
 * replaces a static rule's stored seed (TC-PAT-REG-029 compares K-4 vs K-5).
 */
export function waferOracle(source: WaferRow, rules: readonly RuleRow[], staticOverride?: Map<string, { lo: number; hi: number }>): WaferOracle {
  const outcomes: RuleOutcome[] = [];
  let base: Die[] | undefined;
  let passWithValue: number | undefined;
  for (const r of rules) {
    const column = columnFor(source.Lot_Sequence, Number(r.Test_Number), String(r.Test_Name));
    const dies = waferDies(source, column);
    const uniq = new Map<string, Die>();
    for (const d of dies) if (d.iy === 1) uniq.set(`${d.X},${d.Y}`, d);
    const included = [...uniq.values()];
    base ??= included;
    const pass = included.filter((d) => d.pf === 'P');
    passWithValue ??= pass.filter((d) => d.v !== null).length;
    let lo: number;
    let hi: number;
    const override = staticOverride?.get(r.Rule_Name);
    if (override) ({ lo, hi } = override);
    else if (isDynamicRule(r)) {
      const lim = robustLimits(pass.filter((d) => d.v !== null).map((d) => d.v as number), ruleK(r));
      lo = lim.lo;
      hi = lim.hi;
    } else {
      const slo = num(r.Static_PAT_Lo_Limit);
      const shi = num(r.Static_PAT_Hi_Limit);
      if (slo === null || shi === null) throw new Error(`Static rule ${r.Rule_Name} has no seed limits`);
      lo = slo;
      hi = shi;
    }
    const apply = num(r.LimitToApplyId) ?? LOOKUP.limitToApply['Both (Lower & Upper) PAT Limits'];
    const useLower = apply !== LOOKUP.limitToApply['Upper PAT Limit'];
    const useUpper = apply !== LOOKUP.limitToApply['Lower PAT Limit'];
    const bins = ruleBins(r);
    const fails: PatFail[] = [];
    for (const d of pass) {
      if (d.v === null) continue;
      if (useLower && d.v < lo) fails.push({ X: d.X, Y: d.Y, v: d.v, side: 'lower', rule: r.Rule_Name, hb: bins.lowerHb, sb: bins.lowerSb, failFlag: bins.lowerFail });
      else if (useUpper && d.v > hi) fails.push({ X: d.X, Y: d.Y, v: d.v, side: 'upper', rule: r.Rule_Name, hb: bins.upperHb, sb: bins.upperSb, failFlag: bins.upperFail });
    }
    outcomes.push({ rule: r.Rule_Name, column, limits: { lo, hi }, fails });
  }
  const included = base ?? [];
  const seen = new Set<string>();
  const fails: PatFail[] = [];
  for (const o of outcomes) for (const f of o.fails) if (!seen.has(`${f.X},${f.Y}`)) { seen.add(`${f.X},${f.Y}`); fails.push(f); }
  const originalGood = included.filter((d) => d.pf === 'P').length;
  const reducing = fails.filter((f) => f.failFlag).length;
  const total = included.length;
  const good = originalGood - reducing;
  return {
    source,
    total,
    originalGood,
    rules: outcomes,
    fails,
    lowerFails: fails.filter((f) => f.side === 'lower').length,
    upperFails: fails.filter((f) => f.side === 'upper').length,
    good,
    yield: total ? (100 * good) / total : 0,
    valueGood: (passWithValue ?? 0) - reducing,
    valueYield: total ? (100 * ((passWithValue ?? 0) - reducing)) / total : 0,
  };
}

export const round2 = (x: number): number => Math.round(x * 100) / 100;

// ---------------------------------------------------------------- generated wafers

export function generatedWafers(sourceLotSequences: readonly number[], probingSequence: number): WaferRow[] {
  if (!sourceLotSequences.length) return [];
  return query<WaferRow & Row>(
    `select ${WAFER_COLS} from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence
      where w.Lot_Sequence in (${sourceLotSequences.join(',')}) and w.Probing_Sequence=${probingSequence} and isnull(w.IsActive,1)=1`,
  );
}

/** Hard/soft bin counts of a wafer's dies (all records, as BIN_SUMMARY counts). */
export function binCounts(w: WaferRow): { hard: Map<number, number>; soft: Map<number, number> } {
  const table = `${w.Program_Name.toLowerCase()}_001`;
  const rows = query<{ hb: number | null; sb: number | null; n: number }>(
    `select HBin_Number hb, SBin_Number sb, count(*) n from ${table} where Wafer_Sequence=${w.Wafer_Sequence} group by HBin_Number, SBin_Number`,
  );
  const hard = new Map<number, number>();
  const soft = new Map<number, number>();
  for (const r of rows) {
    if (r.hb !== null) hard.set(Number(r.hb), (hard.get(Number(r.hb)) ?? 0) + Number(r.n));
    if (r.sb !== null) soft.set(Number(r.sb), (soft.get(Number(r.sb)) ?? 0) + Number(r.n));
  }
  return { hard, soft };
}

/** BIN_SUMMARY hard-bin counts of a wafer, all-sites rows (HeadNumber 255). */
export function binSummaryHard(waferSequence: number): Map<number, number> {
  const rows = query<{ b: number; n: number }>(
    `select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=${waferSequence}
       and upper(left(BinRecordType,1))='H' and HeadNumber=255 group by BinNumber`,
  );
  return new Map(rows.map((r) => [Number(r.b), Number(r.n)]));
}

// ---------------------------------------------------------------- seed data-set watermarks
/**
 * The app calculates a static seed over the wafers present at that moment. A later scenario (TC-PAT-REG-029) that
 * recomputes the same seed must use the same wafers, not the MP wafers added since (run of 2026-11-18: the K-2
 * oracle drifted from 0.6543175 to 0.6543324 after six MP wafers were saved). The seed steps record
 * max(WAFER.Wafer_Sequence) when they compare the on-screen seed; the consumer pins its oracle to it. The value is
 * recorded on disk because scenarios do not share state. No expected value is read back from the stored rule.
 */
const WATERMARKS = path.join(PROJECT_ROOT, 'reports', 'state', 'seed-watermarks.json');
export const seedKey = (facility: string, lots: readonly string[], k: number): string => `${facility}|${[...lots].sort().join('+')}|K${k}`;

export function recordSeedWatermark(facility: string, lots: readonly string[], k: number): number {
  const max = Number(one<{ m: number }>('select max(Wafer_Sequence) m from WAFER')?.m ?? 0);
  const all = fs.existsSync(WATERMARKS) ? (JSON.parse(fs.readFileSync(WATERMARKS, 'utf8')) as Record<string, number>) : {};
  all[seedKey(facility, lots, k)] = max;
  fs.mkdirSync(path.dirname(WATERMARKS), { recursive: true });
  fs.writeFileSync(WATERMARKS, JSON.stringify(all, null, 1));
  return max;
}

export function seedWatermark(facility: string, lots: readonly string[], k: number): number {
  const all = fs.existsSync(WATERMARKS) ? (JSON.parse(fs.readFileSync(WATERMARKS, 'utf8')) as Record<string, number>) : {};
  const v = all[seedKey(facility, lots, k)];
  if (v === undefined) throw new Error(`No seed watermark for ${seedKey(facility, lots, k)}: run the scenario that calculated this seed (TC-PAT-REG-008/010) first`);
  return v;
}
