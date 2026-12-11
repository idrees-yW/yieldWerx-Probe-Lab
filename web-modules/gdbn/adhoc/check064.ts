import { lit, num, query } from '@core/db';
import { lotSequence, originalWafers } from '@core/oracle';

const activeOf = (lot: string, id: string, ps: number): number[] =>
  query(`select Wafer_Sequence s from WAFER where Lot_Sequence = ${lotSequence(lot)} and Wafer_ID = ${lit(id)} and Probing_Sequence = ${ps} and isnull(IsActive,1) = 1`).map((r) => num(r.s));
const src = (seq: number): number | null => {
  const r = query(`select top 1 Wafer_Sequence s from GDBN_Dashboard where New_Wafer_Sequence = ${seq} order by ID desc`)[0];
  return r ? num(r.s) : null;
};
console.log('uploaded 73631/52 active Z:', JSON.stringify(activeOf('73631', '52', -4)));
const problems: string[] = [];
let n = 0;
for (const lot of ['73631', '73632'])
  for (const o of originalWafers(lot)) {
    if (Number(o.waferId) >= 51) continue;
    n++;
    for (const [k, ps] of [['G', -3], ['Z', -4]] as const) {
      const rows = activeOf(lot, o.waferId, ps);
      if (rows.length !== 1) problems.push(`${lot}/${o.waferId} ${k}: ${rows.length} active`);
      else if (k === 'G' && src(rows[0] as number) !== o.seq) problems.push(`${lot}/${o.waferId} G ${rows[0]} from ${src(rows[0] as number)}, final ${o.seq} (ps ${o.ps})`);
    }
  }
console.log(`historical wafers checked: ${n}; problems:`, JSON.stringify(problems));
