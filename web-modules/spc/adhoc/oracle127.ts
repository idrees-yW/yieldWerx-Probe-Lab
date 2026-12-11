import { template, totals, waferPoints, storedResults } from '@core/spcOracle';
const t = template(127);
const ws = waferPoints(t);
const st = storedResults(127);
console.log('totals', JSON.stringify(totals(t)));
const mism = ws.filter((w) => { const s = st.find((x) => Number(x.WaferSequence) === w.seq); return !s || Math.abs(Number(s.Yield) - w.yield) > 0.001 || Number(s.TotalUnits) !== w.total || Number(s.GoodUnits) !== w.passed; });
console.log('wafers', ws.length, 'stored', st.length, 'mismatches', JSON.stringify(mism));
