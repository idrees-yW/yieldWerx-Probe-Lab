import { query } from '@core/db';
const R = query(`select YW_WAFER_SEQ s, ACTUAL_YIELD y, YW_SYL1_LIMIT_VALUE l1, YW_SYL2_LIMIT_VALUE l2, YW_SBL1_LIMIT_VALUE b1 from V_BI_SBLSYL where ALARM_INFO='SBLSYL-REG-CX-ROBUST' and ALARM_TYPE='SYL By Wafer' order by DataOrder`);
const y = R.map((r) => Number(r.y));
const sorted = (a: number[]) => [...a].sort((p, q) => p - q);
const qs: Record<string, (a: number[], p: number) => number> = {
  np1: (a, p) => { const s = sorted(a); const pos = (s.length + 1) * p; if (pos <= 1) return s[0]!; if (pos >= s.length) return s.at(-1)!; const lo = Math.floor(pos); return s[lo - 1]! + (s[lo]! - s[lo - 1]!) * (pos - lo); },
  lin: (a, p) => { const s = sorted(a); const pos = (s.length - 1) * p; const lo = Math.floor(pos); return s[lo]! + (s[Math.ceil(pos)]! - s[lo]!) * (pos - lo); },
  nearest: (a, p) => { const s = sorted(a); return s[Math.max(0, Math.ceil(s.length * p) - 1)]!; },
  halves: (a, p) => { const s = sorted(a); const h = Math.floor(s.length / 2); const med = (x: number[]) => (x.length % 2 ? x[(x.length - 1) / 2]! : (x[x.length / 2 - 1]! + x[x.length / 2]!) / 2); return p === 0.5 ? med(s) : p < 0.5 ? med(s.slice(0, h)) : med(s.slice(s.length - h)); },
};
const mean = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length;
for (const i of [6, 12, 18]) {
  const w = y.slice(i - 6, i);
  const target = [Number(R[i]!.l1), Number(R[i]!.l2)];
  const res: string[] = [];
  for (const [qn, q] of Object.entries(qs)) for (const [cn, c] of [['median', q(w, 0.5)], ['mean', mean(w)]] as const) {
    const sp = (q(w, 0.75) - q(w, 0.25)) / 1.35;
    const v = [c - 3 * sp, c - 4 * sp].map((x) => +x.toFixed(3));
    if (Math.abs(v[0]! - target[0]!) < 0.004 && Math.abs(v[1]! - target[1]!) < 0.004) res.push(`${qn}/${cn}`);
  }
  console.log(`window ${i - 5}-${i}: values ${JSON.stringify(w)} target ${target} matches ${res.join(', ') || 'NONE'}`);
}
