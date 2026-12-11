// Real-time upload vs template state: which templates gain a point? (219 Chart Updated, 221 Ready For Approval, 220 Rejected)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';
const pts = () => query(`select c.SpcTemplateId t, count(r.Id) n, max(r.WaferSequence) last from SpcTemplateControlLimit c left join SpcTemplateResult r on r.SpcTemplateControlLimitId=c.Id where c.SpcTemplateId in (219,220,221) group by c.SpcTemplateId`);
const st = () => query(`select Id, RequestStatus, cast(IsActive as int) act, PartialFailuresCount, CompleteFailuresCount from SpcTemplate where Id in (219,220,221)`);
console.log('before', JSON.stringify(pts()), JSON.stringify(st()));
const svc = path.join(PROJECT_ROOT, '..', 'shared', 'realtime', 'upload-service.mjs');
const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
const done: unknown[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
const stamp = Date.now().toString(36).slice(-4).toUpperCase();
for (const [i, src] of [['4', '5']]) {
  const nw = `SPCRT${stamp}${i}`;
  const out = execFileSync(process.execPath, [svc, '--tp', 'prebake', '--lot', '73631', '--src-wafer', src, '--new-wafer', nw, '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
  const seq = Number(out.trim().split(/\r?\n/).pop());
  done.push({ at: new Date().toISOString(), lot: '73631', newWafer: nw, waferSequence: seq });
  fs.writeFileSync(file, JSON.stringify(done, null, 1));
  console.log('uploaded', nw, seq);
}
for (let k = 0; k < 12; k++) {
  execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep 30']);
  console.log(`+${(k + 1) * 30}s`, JSON.stringify(pts()), execFileSync('powershell', ['-NoProfile', '-Command', "(Get-Content 'C:/YieldWerxLogs/yw_SPC_service.log' -Tail 400 | Select-String 'Total templates found|Checking wafer' | Select-Object -Last 1).Line"], { encoding: 'utf8' }).trim().slice(0, 160));
}
console.log('after', JSON.stringify(st()));
