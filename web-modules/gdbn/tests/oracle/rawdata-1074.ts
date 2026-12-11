/** Which iteration does the app's "SFM Raw Data Detail" GDBN Bin column reflect? (read-only; wafer 1074) */
import { query } from '../../src/core/db';
import { binaryMap, classify, parseKernel, type MapDie } from '../../src/core/sfmOracle';
// first page of SFM Raw Data Detail (recon r4, 2026-11-13): dies labelled "G"
const APP_G = ['3,7', '4,6', '4,15', '6,10', '9,4', '15,3', '15,11', '16,0', '16,22', '17,0', '17,17', '17,21', '17,22', '18,22', '19,19'];
const rows = query(`select X x, Y y, PF_Flag pf, HBin_Number hb, cast(IsIncludeInYield as int) iy from prebake_001 where Wafer_Sequence = 1074`);
const dies: MapDie[] = rows.filter((r) => Number(r.iy) === 1).map((r) => ({ x: Number(r.x), y: Number(r.y), bin: r.hb === null ? null : Number(r.hb), pass: r.pf === null ? null : r.pf === 'P' }));
const kernel = parseKernel(String(query('select Data d from GDBN_Filters where ID = 1')[0]?.d));
const map = binaryMap(dies, { mode: 'yield', bins: null });
for (let i = 0; i < 15; i++) {
  const thr = 0.3 + i / 21;
  const { perDie, counts } = classify(map, { kernel, threshold: thr }, null);
  const covered = APP_G.filter((k) => perDie.get(k) === 'G').length;
  console.log(`iter ${i + 1} thr ${thr.toFixed(7)} G ${counts.G} G1 ${counts.G1} | app raw-data G dies classified G by oracle: ${covered}/${APP_G.length}`);
}
