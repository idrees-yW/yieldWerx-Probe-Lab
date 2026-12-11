/**
 * MPS sheet check (QA owner, "GDBN-GDBNZ MPS_ALGORITHMS1.csv", docs/qa/gdbn-automation-suite/mps-algorithm-sheet.md).
 * For every automation G wafer (Probing_Sequence -3) of the current GDBN run and its source wafer:
 *   - app GDBN dies   = source pass dies (PF 'P') that the G wafer turned into fails;
 *   - SFM (yW / sheet formula) = Σ w·b / Σ w over the PRESENT positions of the 3x3 1-2-1 / 2-4-2 kernel;
 *   - SFM (missing as good)    = the same with absent positions counted as good dies (b = 1, weight kept),
 *     the reading under which the sheet's Condition B edge die "should be passing" (12/16 = 0.75 vs 8/12 = 0.67);
 *   - effective threshold window: every flagged die's SFM must lie below every unflagged pass die's SFM.
 * Reports, per wafer: flagged count, whether one threshold explains the app's choice, the flagged EDGE dies (window with
 * missing positions), and how many of those would pass under "missing as good" at the app's threshold.
 */
import { query } from '../src/core/db';
import { dies } from '../src/core/oracle';

const K = process.env.MPS_KERNEL === "app" ? [[1, 2, 1], [0, 2, 4], [3, 7, 1]] : [[1, 2, 1], [2, 4, 2], [1, 2, 1]];
type B = Map<string, 0 | 1>;
function sfm(map: B, x: number, y: number, missingAsGood: boolean): { v: number | null; missing: number } {
  let num = 0, den = 0, present = 0, missing = 0;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const w = K[r]![c]!;
      const v = map.get(`${x + c - 1},${y + r - 1}`);
      if (v === undefined) {
        missing++;
        if (missingAsGood) { num += w; den += w; }
        continue;
      }
      present++; num += w * v; den += w;
    }
  return { v: present < 4 || den === 0 ? null : num / den, missing };
}

const rows = query(`select d.Wafer_Sequence src, d.New_Wafer_Sequence g, d.Lot_ID lot, d.Wafer_ID wid, l.Program_Name tp
  from GDBN_Dashboard d join WAFER w on w.Wafer_Sequence = d.New_Wafer_Sequence join LOT l on l.Lot_Sequence = w.Lot_Sequence
  where d.RecordType = 'GDBN' and d.IsActive = 1 and w.Probing_Sequence = -3 order by d.Lot_ID, d.Wafer_ID`);
let tot = { flagged: 0, edge: 0, mpsPass: 0, consistent: 0, wafers: 0 };
const out: string[] = [];
for (const r of rows) {
  const tp = String(r.tp);
  const src = dies(Number(r.src), tp);
  const g = dies(Number(r.g), tp);
  const bin: B = new Map();
  for (const [k, d] of src) if (d.pf !== null && d.hb !== null) bin.set(k, d.pf === 'P' ? 1 : 0);
  const flagged: { k: string; yw: number; mps: number; missing: number }[] = [];
  let minUnflagged = Infinity;
  for (const [k, d] of src) {
    if (d.pf !== 'P') continue;
    const [x, y] = k.split(',').map(Number) as [number, number];
    const a = sfm(bin, x, y, false);
    if (a.v === null) continue;
    const gd = g.get(k);
    if (gd && gd.pf === 'F') flagged.push({ k, yw: a.v, mps: sfm(bin, x, y, true).v ?? 1, missing: a.missing });
    else minUnflagged = Math.min(minUnflagged, a.v);
  }
  const maxFlagged = flagged.reduce((m, f) => Math.max(m, f.yw), -Infinity);
  const consistent = flagged.length === 0 || maxFlagged < minUnflagged;
  const edge = flagged.filter((f) => f.missing > 0);
  const mpsPass = edge.filter((f) => f.mps >= minUnflagged);
  tot = { flagged: tot.flagged + flagged.length, edge: tot.edge + edge.length, mpsPass: tot.mpsPass + mpsPass.length, consistent: tot.consistent + (consistent ? 1 : 0), wafers: tot.wafers + 1 };
  out.push(`${r.lot} w${r.wid} (src ${r.src} -> G ${r.g}): flagged ${flagged.length}, threshold window ${consistent ? 'OK' : 'NOT one threshold'} (max flagged ${maxFlagged.toFixed(3)} < min unflagged ${minUnflagged.toFixed(3)}), edge flagged ${edge.length}, of which pass if missing counted good: ${mpsPass.length}${mpsPass.length ? ' e.g. ' + mpsPass.slice(0, 3).map((f) => `${f.k} yW ${f.yw.toFixed(3)} / MPS ${f.mps.toFixed(3)}`).join('; ') : ''}`);
}
console.log(out.join('\n'));
console.log(`TOTAL wafers ${tot.wafers}, one-threshold-consistent ${tot.consistent}, GDBN dies ${tot.flagged}, edge GDBN dies ${tot.edge}, edge dies MPS would pass ${tot.mpsPass}`);
