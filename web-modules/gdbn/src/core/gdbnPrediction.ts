/**
 * Which-die prediction for a generated wafer: reads the rule (GDBN_Rules) and its
 * filters (GDBN_Filters) independently from the database, runs the SFM oracle
 * (sfmOracle.ts) on the SOURCE wafer and returns the dies GDBN must re-bin
 * (G1, R1, G1R) — compared die by die with the app's output in gdbnInvariants.
 *
 * Settled by observation on 4.2.27.22021 / 22022 (docs/qa/gdbn-automation-suite/sfm-oracle-evidence.md):
 *  - threshold step = 1 / Σ(filter weights) (wafer 1074: 1/21), thresholds run while < 1;
 *  - gross and repeater iterate paired (PDF worked results);
 *  - kernel rows = Y, untested dies absent, Minimum Die default 4 counting the centre.
 * The repeater step uses the same 1/Σw rule — not yet observed on a Repeater rule.
 */
import { lit, num, one } from './db';
import { dies } from './oracle';
import { DEFAULT_SFM_OPTIONS, isGdbnDie, parseKernel, runSfm, type MapDie, type Optimization } from './sfmOracle';

export interface Prediction {
  ruleName: string;
  selectedGross: number;
  selectedRepeat: number;
  gdbnDies: Set<string>;
}

const kernelOf = (id: unknown): ReturnType<typeof parseKernel> | null => {
  if (id === null || id === undefined) return null;
  const d = one(`select Data d from GDBN_Filters where ID = ${num(id as number)}`)?.d;
  return d ? parseKernel(String(d)) : null;
};
const sumW = (k: ReturnType<typeof parseKernel>): number => k.weights.flat().reduce((s, w) => s + w, 0);

/** Prediction for the active rule linked to `policy`, applied to source wafer `srcSeq`. */
export function predictGdbnDies(policy: string, srcSeq: number): Prediction | null {
  const r = one(
    `select r.* from GDBN_Policies p join GDBN_PolicyWithRules pr on pr.PolicyID = p.ID join GDBN_Rules r on r.ID = pr.RuleID
      where p.PolicyName = ${lit(policy)} and p.IsActive = 1`,
  );
  if (!r) return null;
  const src = one(`select l.Program_Name tp, w.Total_Unique_Dies t from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Wafer_Sequence = ${srcSeq}`);
  const die = dies(srcSeq, String(src?.tp));
  const mapDies: MapDie[] = [...die.values()].filter((d) => d.iy === 1).map((d) => ({ x: d.x, y: d.y, bin: d.hb, pass: d.pf === null ? null : d.pf === 'P' }));
  const type = num(r.TypeID); // 1 Gross, 2 Repeater, 3 Gross+Repeater
  const gross = type === 1 || type === 3 ? kernelOf(r.Gross_Filter_ID) : null;
  const rep = type === 2 || type === 3 ? kernelOf(r.Repeat_Filter_ID) : null;
  const options = String(r.GDBNBinsOptions ?? '');
  const pass = num(r.BinSelectionGDBN) === 140;
  const specific = String(r.PassBins ?? r.FailBins ?? '')
    .split(',')
    .flatMap((s) => {
      const m = s.trim().match(/^(\d+)(?:\s+to\s+(\d+))?$/i);
      if (!m) return [];
      const a = Number(m[1]);
      const b = m[2] ? Number(m[2]) : a;
      return Array.from({ length: b - a + 1 }, (_, i) => a + i);
    });
  const binSelection = pass
    ? { mode: 'yield' as const, bins: options.includes('147') && !specific.length ? null : specific }
    : { mode: 'specificFail' as const, bins: specific };
  const gStart = num(r.Gross_Threshold);
  const rStart = num(r.Repeat_Threshold);
  const gStep = gross ? 1 / sumW(gross) : 0;
  const rStep = rep ? 1 / sumW(rep) : 0;
  const iterations = Math.max(gross ? Math.ceil((1 - gStart) / gStep) : 1, rep ? Math.ceil((1 - rStart) / rStep) : 1);
  const sel = num(r.MatchRatio_OptimizationSection);
  const optimization: Optimization =
    sel === 2
      ? { method: 'mrTarget', target: num(r.MatchRatio_Target) }
      : sel === 3
        ? { method: 'gdbnPercentTarget', target: num(r.Percent_Target) }
        : sel === 4
          ? { method: 'gdbnLossTarget', target: num(r.Loss_Target) }
          : { method: 'maxMR' };
  const minG = r.Gross_MinDiesCount_Filter === null ? 4 : num(r.Gross_MinDiesCount_Filter);
  const run = runSfm({
    dies: mapDies,
    binSelection,
    gross,
    repeater: rep ? { kernel: rep, fieldRows: num(r.RepeaterFieldSize_Rows) || 1, fieldCols: num(r.RepeaterFieldSize_Columns) || 1 } : null,
    plan: { grossStart: gStart, grossStep: gStep, repeatStart: rStart, repeatStep: rStep, iterations, mode: 'paired' },
    optimization,
    diesPerWafer: num(src?.t),
    opts: { ...DEFAULT_SFM_OPTIONS, minDies: minG },
  });
  return {
    ruleName: String(r.Rule_Name),
    selectedGross: run.selected.gross,
    selectedRepeat: run.selected.repeat,
    gdbnDies: new Set([...run.perDie.entries()].filter(([, c]) => isGdbnDie(c)).map(([k]) => k)),
  };
}

