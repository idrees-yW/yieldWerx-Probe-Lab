/**
 * Read-only comparison of the SFM oracle with the application's stored / displayed
 * results for wafer 1074 (CUSTOMER X / 4670 / PREBAKE lot 73631 wafer 1).
 * App reference: "Filter Iteration Info" captured on 2026-11-13 (recon r4) for a
 * Gross-only rule, environment filter ID 1, initial Gross threshold 0.3, System
 * (Max MR) selection, Bin(s) to Pass: All Pass Bins.
 * Run: npx tsx tests/oracle/compare-1074.ts
 */
import { query } from '../../src/core/db';
import { DEFAULT_SFM_OPTIONS, parseKernel, runSfm, type MapDie, type SfmOptions } from '../../src/core/sfmOracle';

const APP = [
  { gross: 0.3, G: 4, G1: 0, notG: 726, mr: 1, pct: 0, loss: 0 },
  { gross: 0.3476191, G: 8, G1: 1, notG: 721, mr: 0.8888889, pct: 0.125, loss: 0.001349528 },
  { gross: 0.3952381, G: 9, G1: 2, notG: 719, mr: 0.8181818, pct: 0.2222222, loss: 0.002699055 },
  { gross: 0.4428571, G: 10, G1: 4, notG: 716, mr: 0.7142857, pct: 0.4, loss: 0.00539811 },
  { gross: 0.4904762, G: 11, G1: 6, notG: 713, mr: 0.6470588, pct: 0.5454546, loss: 0.008097166 },
];

const rows = query(`select X x, Y y, PF_Flag pf, HBin_Number hb, cast(IsIncludeInYield as int) iy from prebake_001 where Wafer_Sequence = 1074`);
const dies: MapDie[] = rows
  .filter((r) => Number(r.iy) === 1)
  .map((r) => ({ x: Number(r.x), y: Number(r.y), bin: r.hb === null ? null : Number(r.hb), pass: r.pf === null ? null : r.pf === 'P' }));
const kernel = parseKernel(String(query('select Data d from GDBN_Filters where ID = 1')[0]?.d));
const diesPerWafer = Number(query('select Total_Unique_Dies t from WAFER where Wafer_Sequence = 1074')[0]?.t);

function run(label: string, opts: SfmOptions): void {
  const r = runSfm({
    dies,
    binSelection: { mode: 'yield', bins: null },
    gross: kernel,
    repeater: null,
    plan: { grossStart: 0.3, grossStep: 1 / 21, repeatStart: 0.7, repeatStep: 0, iterations: APP.length, mode: 'paired' },
    optimization: { method: 'maxMR' },
    diesPerWafer,
    opts,
  });
  console.log(`\n== ${label}  (selected gross ${r.selected.gross.toFixed(7)})`);
  console.log('thr        | app G/G1/notG | oracle G/G1/notG | app MR / oracle MR');
  r.iterations.forEach((it, i) => {
    const a = APP[i];
    if (!a) return;
    const ok = a.G === it.counts.G && a.G1 === it.counts.G1 && a.notG === it.counts.notFlagged ? 'MATCH' : 'DIFF';
    console.log(`${it.gross.toFixed(7)} | ${a.G}/${a.G1}/${a.notG} | ${it.counts.G}/${it.counts.G1}/${it.counts.notFlagged} | ${a.mr} / ${it.mr.toFixed(7)}  ${ok}`);
  });
  const flagged = [...r.perDie.entries()].filter(([, c]) => c !== '0' && c !== '1').map(([k, c]) => `${k}:${c}`);
  console.log('oracle flagged dies at the selected threshold:', flagged.join(' '));
}

console.log(`wafer 1074: ${dies.length} IncludeInYield dies (${dies.filter((d) => d.pass !== null).length} tested), dies per wafer ${diesPerWafer}, kernel ${JSON.stringify(kernel.weights)}`);
run('DEFAULT (faithful: untested absent, minDies 4 incl. centre, kernel rows = Y)', DEFAULT_SFM_OPTIONS);
run('variant: kernel rows = X (transposed) — information only', { ...DEFAULT_SFM_OPTIONS, rowAxis: 'x' });
run('variant: untested dies present as 0 — information only', { ...DEFAULT_SFM_OPTIONS, untested: 'zero' });
