/**
 * GDBN / SFM which-die oracle — a faithful implementation of
 * docs/qa/gdbn-automation-suite/sfm-algorithm.md (restating the owner's
 * GDBN_Explained.pdf). Pure functions, no database, no app: expected values
 * are computed independently and are never tuned to the application's output.
 *
 * Where the PDF is silent the behaviour is an explicit, named option
 * (`SfmOptions`) with the default documented next to it, so an observed
 * difference stays visible instead of being absorbed.
 */

export type Binary = 0 | 1;

/** One die of the wafer map. `bin` is the hard (or soft) bin used for the binary map; null = untested. */
export interface MapDie {
  x: number;
  y: number;
  bin: number | null;
  /** Original pass / fail flag of the die (PF_Flag); null = untested. */
  pass: boolean | null;
}

export interface Kernel {
  weights: number[][]; // rows x cols
}

/** "1,2,1~0,2,4~3,7,1" (GDBN_Filters.Data) -> weights. */
export function parseKernel(data: string): Kernel {
  return { weights: data.split('~').map((row) => row.split(',').map((v) => Number(v.trim()))) };
}

export const DEFAULT_GROSS_3X3: Kernel = { weights: [[1, 2, 1], [2, 4, 2], [1, 2, 1]] };
export const DEFAULT_5X5: Kernel = {
  weights: [
    [1, 2, 3, 2, 1],
    [2, 3, 4, 3, 2],
    [3, 4, 5, 4, 3],
    [2, 3, 4, 3, 2],
    [1, 2, 3, 2, 1],
  ],
};

export interface BinSelection {
  /** "yield" = Bin(s) to Pass / All Pass Bins: pass-bin die -> 1, else 0. "specificFail": die in the fail bins -> 0, else 1. */
  mode: 'yield' | 'specificFail';
  /** For "yield": the pass bins; null = every die whose PF flag is pass (All Pass Bins). For "specificFail": the fail bins. */
  bins: number[] | null;
}

export interface SfmOptions {
  /**
   * Untested dies (no PF flag): "absent" = not part of the binary map (default; the app's
   * classification counts cover tested dies only), "zero" = present with value 0.
   */
  untested: 'absent' | 'zero';
  /** Minimum dies present in the window for an SFM value (default 4, PDF). */
  minDies: number;
  /** Whether the centre die counts toward minDies (default true; open point). */
  minDiesCountsCentre: boolean;
  /**
   * Kernel orientation: kernel row r -> dy = r - centreRow (rowAxis "y", default: matrix as drawn,
   * Y growing downward like the app's wafer map), or "x" for the transposed reading.
   */
  rowAxis: 'y' | 'x';
  /**
   * How the section-5 formulas count a die flagged by BOTH filters (GR / G1R).
   * "inclusive" (default): the G / R (and G1 / R1) terms include the overlap dies, so a GR die is
   * counted in G, in R and again as GR — this is the only reading that reproduces every MR and the
   * GDBN % printed in the PDF's worked selections (pages 18-21; see tests/oracle/sfmOracle.test.ts).
   * "exclusive": each die counted once in its own class (information only). G1R is 0 throughout the
   * PDF example, so the G1R half of "inclusive" is unconfirmed. Gross-only rules are unaffected.
   */
  overlapCounting: 'inclusive' | 'exclusive';
}

export const DEFAULT_SFM_OPTIONS: SfmOptions = { untested: 'absent', minDies: 4, minDiesCountsCentre: true, rowAxis: 'y', overlapCounting: 'inclusive' };

/** Binary map (section 1). Untested dies are left out unless `untested = "zero"`. */
export function binaryMap(dies: MapDie[], sel: BinSelection, opts: SfmOptions = DEFAULT_SFM_OPTIONS): Map<string, Binary> {
  const m = new Map<string, Binary>();
  for (const d of dies) {
    if (d.pass === null || d.bin === null) {
      if (opts.untested === 'zero') m.set(`${d.x},${d.y}`, 0);
      continue;
    }
    let v: Binary;
    if (sel.mode === 'yield') v = (sel.bins === null ? d.pass : sel.bins.includes(d.bin)) ? 1 : 0;
    else v = sel.bins !== null && sel.bins.includes(d.bin) ? 0 : 1;
    m.set(`${d.x},${d.y}`, v);
  }
  return m;
}

/**
 * SFM value (sections 2 and 3): Σ(w·a)/Σ(w) over window positions where a die exists
 * (absent positions leave BOTH sums). `strideX` / `strideY` are 1 for Gross and the
 * repeater field size (columns, rows) for Repeater. Returns null when fewer than
 * `minDies` dies are present.
 */
export function sfmValue(
  map: Map<string, Binary>,
  x: number,
  y: number,
  kernel: Kernel,
  strideX = 1,
  strideY = 1,
  opts: SfmOptions = DEFAULT_SFM_OPTIONS,
): number | null {
  const rows = kernel.weights.length;
  const cols = kernel.weights[0]?.length ?? 0;
  const cr = Math.floor(rows / 2);
  const cc = Math.floor(cols / 2);
  let num = 0;
  let den = 0;
  let present = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const w = kernel.weights[r]?.[c] ?? 0;
      const a = r - cr;
      const b = c - cc;
      const dx = (opts.rowAxis === 'y' ? b : a) * strideX;
      const dy = (opts.rowAxis === 'y' ? a : b) * strideY;
      const v = map.get(`${x + dx},${y + dy}`);
      if (v === undefined) continue;
      if (dx === 0 && dy === 0 && !opts.minDiesCountsCentre) {
        num += w * v;
        den += w;
        continue;
      }
      present += 1;
      num += w * v;
      den += w;
    }
  if (present < opts.minDies || den === 0) return null;
  return num / den;
}

export type DieClass = 'G' | 'G1' | 'R' | 'R1' | 'GR' | 'G1R' | '0' | '1';

export interface ClassCounts {
  G: number;
  G1: number;
  R: number;
  R1: number;
  GR: number;
  G1R: number;
  notFlagged: number;
}

/** Section 4: classification at one (gross, repeater) threshold pair. */
export function classify(
  map: Map<string, Binary>,
  gross: { kernel: Kernel; threshold: number } | null,
  repeater: { kernel: Kernel; threshold: number; fieldRows: number; fieldCols: number } | null,
  opts: SfmOptions = DEFAULT_SFM_OPTIONS,
): { perDie: Map<string, DieClass>; counts: ClassCounts } {
  const perDie = new Map<string, DieClass>();
  const counts: ClassCounts = { G: 0, G1: 0, R: 0, R1: 0, GR: 0, G1R: 0, notFlagged: 0 };
  for (const [k, a] of map) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    const sg = gross ? sfmValue(map, x, y, gross.kernel, 1, 1, opts) : null;
    const sr = repeater ? sfmValue(map, x, y, repeater.kernel, repeater.fieldCols, repeater.fieldRows, opts) : null;
    const fg = gross !== null && sg !== null && sg < gross.threshold;
    const fr = repeater !== null && sr !== null && sr < repeater.threshold;
    let cls: DieClass;
    if (fg && fr) cls = a === 0 ? 'GR' : 'G1R';
    else if (fg) cls = a === 0 ? 'G' : 'G1';
    else if (fr) cls = a === 0 ? 'R' : 'R1';
    else cls = a === 0 ? '0' : '1';
    perDie.set(k, cls);
    if (cls === '0' || cls === '1') counts.notFlagged += 1;
    else counts[cls] += 1;
  }
  return { perDie, counts };
}

export interface IterationResult {
  index: number;
  gross: number;
  repeat: number;
  counts: ClassCounts;
  mr: number;
  gdbnPercent: number;
  gdbnLoss: number;
  yield: number;
  gdbnYield: number;
}

/** Section 5 metrics for one iteration. `diesPerWafer` = the yield denominator (Total_Unique_Dies). */
export function metrics(
  counts: ClassCounts,
  passDies: number,
  diesPerWafer: number,
  overlap: SfmOptions['overlapCounting'] = DEFAULT_SFM_OPTIONS.overlapCounting,
): Omit<IterationResult, 'index' | 'gross' | 'repeat' | 'counts'> {
  const inc = overlap === 'inclusive';
  const G = counts.G + (inc ? counts.GR : 0);
  const R = counts.R + (inc ? counts.GR : 0);
  const G1 = counts.G1 + (inc ? counts.G1R : 0);
  const R1 = counts.R1 + (inc ? counts.G1R : 0);
  const captured = G + R + counts.GR;
  const mistaken = G1 + R1 + counts.G1R;
  const mr = captured + mistaken === 0 ? 1 : captured / (captured + mistaken);
  const gdbnPercent = G + R === 0 ? 0 : (G1 + R1) / (G + R);
  const gdbnLoss = (G1 + R1) / diesPerWafer;
  const y = passDies / diesPerWafer;
  return { mr, gdbnPercent, gdbnLoss, yield: y, gdbnYield: y - gdbnLoss };
}

export interface ThresholdPlan {
  grossStart: number;
  grossStep: number;
  repeatStart: number;
  repeatStep: number;
  iterations: number;
  /** "paired": iteration i uses (grossStart + i·step, repeatStart + i·step) — what the PDF's worked results show. "grid": every combination. */
  mode: 'paired' | 'grid';
}

export function thresholdPairs(p: ThresholdPlan): { index: number; gross: number; repeat: number }[] {
  const out: { index: number; gross: number; repeat: number }[] = [];
  if (p.mode === 'paired') for (let i = 0; i < p.iterations; i++) out.push({ index: i, gross: p.grossStart + i * p.grossStep, repeat: p.repeatStart + i * p.repeatStep });
  else
    for (let i = 0; i < p.iterations; i++)
      for (let j = 0; j < p.iterations; j++) out.push({ index: i * p.iterations + j, gross: p.grossStart + i * p.grossStep, repeat: p.repeatStart + j * p.repeatStep });
  return out;
}

export type Optimization =
  | { method: 'maxMR' }
  | { method: 'mrTarget'; target: number }
  | { method: 'gdbnPercentTarget'; target: number }
  | { method: 'gdbnLossTarget'; target: number };

/**
 * Section 5 selection. Max MR: highest threshold among those with the maximum MR (PDF).
 * Targets: minimum |value − target|; ties go to the lowest threshold (default; open point).
 */
export function selectIteration(results: IterationResult[], opt: Optimization, tieBreak: 'lowest' | 'highest' = 'lowest'): IterationResult {
  if (!results.length) throw new Error('no iterations');
  const eps = 1e-12;
  if (opt.method === 'maxMR') {
    const best = Math.max(...results.map((r) => r.mr));
    const cands = results.filter((r) => Math.abs(r.mr - best) <= eps);
    return cands.reduce((a, b) => (b.gross + b.repeat > a.gross + a.repeat ? b : a));
  }
  const val = (r: IterationResult): number => (opt.method === 'mrTarget' ? r.mr : opt.method === 'gdbnPercentTarget' ? r.gdbnPercent : r.gdbnLoss);
  const delta = (r: IterationResult): number => Math.abs(val(r) - opt.target);
  const best = Math.min(...results.map(delta));
  const cands = results.filter((r) => Math.abs(delta(r) - best) <= eps);
  return cands.reduce((a, b) => {
    const higher = b.gross + b.repeat > a.gross + a.repeat;
    return tieBreak === 'highest' ? (higher ? b : a) : higher ? a : b;
  });
}

export interface WaferRun {
  iterations: IterationResult[];
  selected: IterationResult;
  perDie: Map<string, DieClass>;
}

/** Whole-wafer run: binary map, every planned threshold pair, selection, per-die classes at the selection. */
export function runSfm(args: {
  dies: MapDie[];
  binSelection: BinSelection;
  gross: Kernel | null;
  repeater: { kernel: Kernel; fieldRows: number; fieldCols: number } | null;
  plan: ThresholdPlan;
  optimization: Optimization;
  diesPerWafer: number;
  opts?: SfmOptions;
}): WaferRun {
  const opts = args.opts ?? DEFAULT_SFM_OPTIONS;
  const map = binaryMap(args.dies, args.binSelection, opts);
  const passDies = [...map.values()].filter((v) => v === 1).length;
  const iterations: IterationResult[] = thresholdPairs(args.plan).map((t) => {
    const { counts } = classify(
      map,
      args.gross ? { kernel: args.gross, threshold: t.gross } : null,
      args.repeater ? { ...args.repeater, threshold: t.repeat } : null,
      opts,
    );
    return { index: t.index, gross: t.gross, repeat: t.repeat, counts, ...metrics(counts, passDies, args.diesPerWafer, opts.overlapCounting) };
  });
  const selected = selectIteration(iterations, args.optimization);
  const { perDie } = classify(
    map,
    args.gross ? { kernel: args.gross, threshold: selected.gross } : null,
    args.repeater ? { ...args.repeater, threshold: selected.repeat } : null,
    opts,
  );
  return { iterations, selected, perDie };
}

/** GDBN dies (pass dies re-binned to the GDBN bin): G1, R1, G1R. */
export const isGdbnDie = (c: DieClass): boolean => c === 'G1' || c === 'R1' || c === 'G1R';

/**
 * Section 6, GDBN-Z: stack wafers per (x, y); Z yield = pass dies / dies at the position.
 * Positions with Z yield < threshold reject (ink) the GOOD dies there on every wafer.
 * Returns the set of rejected (x, y) positions.
 */
export function gdbnzRejectedPositions(wafers: Map<string, Binary>[], threshold: number): Set<string> {
  const total = new Map<string, number>();
  const pass = new Map<string, number>();
  for (const w of wafers)
    for (const [k, v] of w) {
      total.set(k, (total.get(k) ?? 0) + 1);
      pass.set(k, (pass.get(k) ?? 0) + v);
    }
  const out = new Set<string>();
  for (const [k, n] of total) if ((pass.get(k) ?? 0) / n < threshold) out.add(k);
  return out;
}
