import { act, clickName, rect, waitRect } from '../src/core/spcDesktop';
act('click:987,628;wait:700;keys:{DOWN};keys:{ENTER};wait:1000', 'pt-plotby-mean');
clickName('Execute', '', 500);
for (let i = 0; i < 40; i++) {
  if (rect('Time Period')) { console.log('Time Period dialog'); break; }
  if (rect('Create/Request SPC Template')) { console.log('report shown'); break; }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
}
if (rect('Time Period')) { clickName('OK', 'Time Period', 500); }
try { waitRect('Create/Request SPC Template', '', 180_000); console.log('Create/Request SPC Template present'); } catch (e) { console.log(String(e).slice(0, 200)); }
act('wait:1500', 'pt-report');
