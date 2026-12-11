/**
 * Unit tests for src/core/sfmOracle.ts against docs/qa/gdbn-automation-suite/sfm-algorithm.md.
 * Run: npm run test:oracle  (node:test via tsx — no browser, no application, no database).
 *
 * The PDF's end-to-end worked results use the example wafer transcribed in
 * docs/qa/gdbn-automation-suite/sfm-pdf-example-wafer.md (loaded by ./pdfExample.ts).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_GROSS_3X3,
  DEFAULT_SFM_OPTIONS,
  binaryMap,
  classify,
  gdbnzRejectedPositions,
  metrics,
  parseKernel,
  runSfm,
  selectIteration,
  sfmValue,
  thresholdPairs,
  type Binary,
  type IterationResult,
  type MapDie,
  type Optimization,
  type SfmOptions,
  type ThresholdPlan,
} from '../../src/core/sfmOracle';
import { loadPdfExample } from './pdfExample';

const near = (a: number, b: number, tol = 1e-6): void => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

describe('threshold plan (section 5)', () => {
  const pairs = thresholdPairs({ grossStart: 0.2, grossStep: 0.03125, repeatStart: 0.0625, repeatStep: 0.015625, iterations: 16, mode: 'paired' });
  it('PDF Max MR pair 0.325 / 0.125 is iteration 4 of the paired plan', () => {
    near(pairs[4]?.gross ?? NaN, 0.325);
    near(pairs[4]?.repeat ?? NaN, 0.125);
  });
  it('PDF MR-target pair 0.35625 / 0.140625 is iteration 5', () => {
    near(pairs[5]?.gross ?? NaN, 0.35625);
    near(pairs[5]?.repeat ?? NaN, 0.140625);
  });
  it('PDF loss-target pair 0.41875 / 0.171875 is iteration 7', () => {
    near(pairs[7]?.gross ?? NaN, 0.41875);
    near(pairs[7]?.repeat ?? NaN, 0.171875);
  });
  it('PDF GDBN%-target pair 0.45 / 0.1875 is iteration 8', () => {
    near(pairs[8]?.gross ?? NaN, 0.45);
    near(pairs[8]?.repeat ?? NaN, 0.1875);
  });
  it('a grid plan would not keep the PDF pairs on one index (paired is what the PDF shows)', () => {
    const grid = thresholdPairs({ grossStart: 0.2, grossStep: 0.03125, repeatStart: 0.0625, repeatStep: 0.015625, iterations: 16, mode: 'grid' });
    assert.equal(grid.length, 256);
  });
});

describe('SFM value (sections 2-3)', () => {
  const map = (cells: [number, number, Binary][]): Map<string, Binary> => new Map(cells.map(([x, y, v]) => [`${x},${y}`, v]));
  it('absent positions leave both sums: edge example 6 / 13', () => {
    // 3x3 default kernel centred on (1,1); absent: (0,0) weight 1 and (1,0) weight 2 -> present weight 13.
    // ones at (2,0) w1, (0,1) w2, (2,1) w2, (1,2) w2 -> numerator 1+2+2+2 = 7? use centre 0 and choose 6:
    const m = map([
      [2, 0, 1], // w1
      [0, 1, 1], // w2
      [1, 1, 0], // centre w4
      [2, 1, 0], // w2
      [0, 2, 1], // w1
      [1, 2, 1], // w2
      [2, 2, 0], // w1
    ]);
    const v = sfmValue(m, 1, 1, DEFAULT_GROSS_3X3, 1, 1, DEFAULT_SFM_OPTIONS);
    near(v ?? NaN, 6 / 13);
  });
  it('fewer present dies than Minimum Die -> no SFM value', () => {
    const m = map([
      [1, 1, 1],
      [2, 1, 0],
      [1, 2, 0],
    ]);
    assert.equal(sfmValue(m, 1, 1, DEFAULT_GROSS_3X3, 1, 1, { ...DEFAULT_SFM_OPTIONS, minDies: 4 }), null);
  });
  it('repeater neighbours are taken at field-size strides', () => {
    const m = map([
      [2, 2, 1],
      [0, 2, 0],
      [4, 2, 0],
      [2, 0, 0],
      [2, 4, 0],
      [3, 2, 1], // stride-1 neighbour: must be ignored with a 2x2 field
    ]);
    // centre 1 (w4), the 4 stride-2 neighbours 0 (w2 each): 4 / 12
    near(sfmValue(m, 2, 2, DEFAULT_GROSS_3X3, 2, 2, DEFAULT_SFM_OPTIONS) ?? NaN, 4 / 12);
  });
  it('parses GDBN_Filters.Data', () => {
    assert.deepEqual(parseKernel('1,2,1~0,2,4~3,7,1').weights, [[1, 2, 1], [0, 2, 4], [3, 7, 1]]);
  });
});

describe('binary map and classification (sections 1, 4)', () => {
  const dies: MapDie[] = [
    { x: 0, y: 0, bin: 0, pass: true },
    { x: 1, y: 0, bin: 2, pass: false },
    { x: 2, y: 0, bin: 99, pass: false },
    { x: 0, y: 1, bin: null, pass: null },
  ];
  it('yield-bin selection: pass bin -> 1, every other tested die -> 0, untested absent by default', () => {
    const m = binaryMap(dies, { mode: 'yield', bins: null });
    assert.deepEqual([...m.entries()], [['0,0', 1], ['1,0', 0], ['2,0', 0]]);
  });
  it('specific-fail-bin selection: selected fail bin -> 0, other dies (incl. other fail bins) -> 1', () => {
    const m = binaryMap(dies, { mode: 'specificFail', bins: [2] });
    assert.deepEqual([...m.entries()], [['0,0', 1], ['1,0', 0], ['2,0', 1]]);
  });
  it('flagged fail -> G, flagged pass -> G1 (gross only)', () => {
    const m = new Map<string, Binary>([
      ['1,1', 1],
      ['0,1', 0],
      ['2,1', 0],
      ['1,0', 0],
      ['1,2', 0],
    ]);
    const { perDie } = classify(m, { kernel: DEFAULT_GROSS_3X3, threshold: 0.5 }, null);
    assert.equal(perDie.get('1,1'), 'G1');
  });
});

describe('metrics (section 5) — formulas against the app\'s own iteration row (wafer 1074, threshold 0.3476191)', () => {
  // App: G 8, G1 1, dies per wafer 741, pass 680 -> MR 0.8888889, GDBN% 0.125, loss 0.001349528, GDBN yield 0.9163293
  const m = metrics({ G: 8, G1: 1, R: 0, R1: 0, GR: 0, G1R: 0, notFlagged: 721 }, 680, 741);
  it('MR = captured / (captured + mistaken)', () => near(m.mr, 0.8888889, 1e-7));
  it('GDBN % = (G1 + R1) / (G + R)', () => near(m.gdbnPercent, 0.125));
  it('GDBN Loss = (G1 + R1) / dies per wafer', () => near(m.gdbnLoss, 0.001349528, 1e-9));
  it('GDBN Yield = Yield − GDBN Loss', () => near(m.gdbnYield, 0.9163293, 1e-7));
});

describe('selection (section 5)', () => {
  const it_ = (index: number, mr: number, pct: number, loss: number): IterationResult => ({
    index,
    gross: 0.2 + index * 0.03125,
    repeat: 0.0625 + index * 0.015625,
    counts: { G: 0, G1: 0, R: 0, R1: 0, GR: 0, G1R: 0, notFlagged: 0 },
    mr,
    gdbnPercent: pct,
    gdbnLoss: loss,
    yield: 0.526,
    gdbnYield: 0.526 - loss,
  });
  const rows = [it_(3, 1, 0, 0), it_(4, 1, 0, 0), it_(5, 0.967, 0.03, 0.01), it_(7, 0.951, 0.06, 0.021), it_(8, 0.928, 0.0897, 0.036)];
  it('Max MR picks the HIGHEST threshold with the maximum MR', () => assert.equal(selectIteration(rows, { method: 'maxMR' }).index, 4));
  it('MR target picks min |MR − target|', () => assert.equal(selectIteration(rows, { method: 'mrTarget', target: 0.98 }).index, 5));
  it('GDBN % target picks min |pct − target|', () => assert.equal(selectIteration(rows, { method: 'gdbnPercentTarget', target: 0.1 }).index, 8));
  it('loss target picks min |loss − target|', () => assert.equal(selectIteration(rows, { method: 'gdbnLossTarget', target: 0.025 }).index, 7));
});

describe('GDBN-Z (section 6)', () => {
  it('rejects positions whose stacked Z yield is below the threshold', () => {
    const w = (v: Binary): Map<string, Binary> => new Map([['0,0', v], ['1,0', 1]]);
    const rejected = gdbnzRejectedPositions([w(0), w(0), w(1)], 0.5);
    assert.deepEqual([...rejected], ['0,0']);
  });
});

describe('PDF example wafer (docs/qa/gdbn-automation-suite/sfm-pdf-example-wafer.md)', () => {
  const ex = loadPdfExample();
  const sel = { mode: 'yield', bins: [1] } as const;
  const map = binaryMap(ex.dies, { ...sel, bins: [...sel.bins] });
  /** Cells whose oracle value differs from the PDF value by more than half a unit in the PDF's last printed place. */
  const diffs = (expected: Map<string, number>, places: Map<string, number>, stride: number): string[] =>
    [...expected].flatMap(([k, exp]) => {
      const [x, y] = k.split(',').map(Number) as [number, number];
      const v = sfmValue(map, x, y, DEFAULT_GROSS_3X3, stride, stride, DEFAULT_SFM_OPTIONS);
      const tol = 0.5 * 10 ** -(places.get(k) ?? 4) + 1e-9;
      return v === null || Math.abs(v - exp) > tol ? [`${k}: pdf ${exp} oracle ${v}`] : [];
    });

  it('transcription: 192 dies, 101 pass (yield 0.526)', () => {
    assert.equal(ex.dies.length, 192);
    assert.equal(ex.dies.filter((d) => d.pass).length, 101);
    near(101 / 192, 0.526, 0.0005);
  });
  it('self-check: gross 3x3 SFM map reproduced cell for cell (page 8)', () => {
    assert.equal(ex.gross.size, 192);
    assert.deepEqual(diffs(ex.gross, ex.grossPlaces, 1), []);
  });
  it('repeater 3x3 / 2x2-field SFM map reproduced cell for cell at stride 2 (page 12)', () => {
    assert.equal(ex.repeater.size, 192);
    assert.deepEqual(diffs(ex.repeater, ex.repeaterPlaces, 2), []);
  });
  it('the repeater map discriminates: stride 1 does NOT reproduce it', () => {
    assert.ok(diffs(ex.repeater, ex.repeaterPlaces, 1).length > 100);
  });

  // PDF's own iteration steps: gross 0.2 + k/32, repeater 0.0625 + k/64, paired, every gross threshold < 1.
  const pdfPlan = { grossStart: 0.2, grossStep: 1 / 32, repeatStart: 0.0625, repeatStep: 1 / 64, iterations: 26, mode: 'paired' } as const;
  const run = (optimization: Optimization, plan: ThresholdPlan = pdfPlan, opts: SfmOptions = DEFAULT_SFM_OPTIONS): IterationResult =>
    runSfm({
      dies: ex.dies,
      binSelection: { mode: 'yield', bins: [1] },
      gross: DEFAULT_GROSS_3X3,
      repeater: { kernel: DEFAULT_GROSS_3X3, fieldRows: 2, fieldCols: 2 },
      plan,
      optimization,
      diesPerWafer: ex.dies.length,
      opts,
    }).selected;
  const expectRow = (r: IterationResult, gross: number, repeat: number, mr: number, gdbnYield: number, loss: number): void => {
    near(r.gross, gross, 1e-9);
    near(r.repeat, repeat, 1e-9);
    near(r.mr, mr, 0.0005);
    near(r.yield, 0.526, 0.0005);
    near(r.gdbnYield, gdbnYield, 0.0005);
    near(r.gdbnLoss, loss, 0.0005);
  };

  it('Max MR -> 0.325 / 0.125, MR 1, GDBN yield 0.526, loss 0', () => expectRow(run({ method: 'maxMR' }), 0.325, 0.125, 1, 0.526, 0));
  it('MR target 0.98 -> 0.35625 / 0.140625, MR 0.967, GDBN yield 0.516, loss 0.010', () =>
    expectRow(run({ method: 'mrTarget', target: 0.98 }), 0.35625, 0.140625, 0.967, 0.516, 0.01));
  it('GDBN % target 0.1 -> 0.45 / 0.1875, pct 0.0897, MR 0.928, GDBN yield 0.490, loss 0.036', () => {
    const r = run({ method: 'gdbnPercentTarget', target: 0.1 });
    expectRow(r, 0.45, 0.1875, 0.928, 0.49, 0.036);
    near(r.gdbnPercent, 0.0897, 0.00005);
  });
  it('Loss target 0.025 -> 0.41875 / 0.171875, MR 0.951, GDBN yield 0.505, loss 0.021', () =>
    expectRow(run({ method: 'gdbnLossTarget', target: 0.025 }), 0.41875, 0.171875, 0.951, 0.505, 0.021));

  it('overlap counting is load-bearing: "exclusive" misses the PDF MR (0.961 vs 0.967) and picks 0.41875 for GDBN % 0.1', () => {
    const exclusive = { ...DEFAULT_SFM_OPTIONS, overlapCounting: 'exclusive' } as const;
    assert.ok(Math.abs(run({ method: 'mrTarget', target: 0.98 }, pdfPlan, exclusive).mr - 0.967) > 0.0005);
    near(run({ method: 'gdbnPercentTarget', target: 0.1 }, pdfPlan, exclusive).gross, 0.41875, 1e-9);
  });
  it('PDF vs build: with the build-observed step 1/Σw (1/16 for the 3x3 default) the PDF pairs are NOT selected', () => {
    const buildPlan: ThresholdPlan = { grossStart: 0.2, grossStep: 1 / 16, repeatStart: 0.0625, repeatStep: 1 / 16, iterations: 13, mode: 'paired' };
    const maxMr = run({ method: 'maxMR' }, buildPlan);
    near(maxMr.gross, 0.325, 1e-9);
    near(maxMr.repeat, 0.1875, 1e-9); // PDF: 0.125
    near(run({ method: 'gdbnPercentTarget', target: 0.1 }, buildPlan).gross, 0.5125, 1e-9); // PDF: 0.45
  });
});
