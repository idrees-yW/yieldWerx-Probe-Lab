import { lastTestedWafers, dieCounts, sblDialog } from '@core/sblSylData';
const w = lastTestedWafers('4670', 'PREBAKE', 3);
console.log('wafers', w);
for (const fb of [[1], [1, 2]]) {
  const ws = w.map((s) => dieCounts('PREBAKE', s, fb, []));
  console.log('fail', fb, ws.map((x) => (100 * x.fail / x.tested).toFixed(4)), JSON.stringify(sblDialog('PREBAKE', w, fb, 3, 4, true)), JSON.stringify(sblDialog('PREBAKE', w, fb, 3, 4, false)));
}
