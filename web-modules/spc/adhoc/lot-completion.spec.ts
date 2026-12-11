/**
 * SPC "Alert on Lot Completion" (QA owner 2026-12-08: the option takes effect when the lot completes; complete a lot by
 * setting LOT.WIP from 0 to 1). POSTBAKE is used because the owner's own Live templates are on PREBAKE.
 *   1. desktop: Yield By Wafer/Screen, CUSTOMER X / POSTBAKE, "Alert on Lot Completion" checked -> template; View Chart
 *   2. upload one POSTBAKE wafer into lot 73631 (WIP 0): the point is processed as usual (control)
 *   3. LOT.WIP 0 -> 1 for 73631 / POSTBAKE / 4670, then upload one more wafer; watch the SPC log and the SPC tables
 *   4. WIP is restored to 0 in all cases; the template and uploads are recorded for the suite cleanup
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { currentUser } from '../src/core/currentUser';
import { dbTarget, query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';
import { closeReports, createTemplate, runReport } from '../src/core/spcDesktop';
import { SpcChartPage } from '../src/pages/SpcPages';

const LOG = 'C:/YieldWerxLogs/yw_SPC_service.log';
const LOT_SEQ = 44; // 73631 / POSTBAKE / 4670
const say = (m: string): void => console.log(`${new Date().toTimeString().slice(0, 8)}  ${m}`);
const wip = (mode: 'get' | 'set', value = 0): string => {
  const { server, database } = dbTarget();
  return execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROJECT_ROOT, '..', 'shared', 'lot-wip.ps1'), '-mode', mode, '-lotSequence', String(LOT_SEQ), '-value', String(value)], { encoding: 'utf8', windowsHide: true, env: { ...process.env, E2E_DB_SERVER: server, E2E_DB_NAME: database } }).trim();
};
const logFrom = (o: number): string[] =>
  fs.readFileSync(LOG).subarray(o).toString('utf8').split(/\r?\n/)
    .filter((l) => /lot|Lot|WIP|complet|Complet|mail|Mail|alert|Alert|ERROR|Exception|Checking wafer|Total templates|saved successfully/.test(l) && !/Json:/.test(l))
    .map((l) => l.replace(/Trisoft\.yieldWerx\.Infrastructure\.Log\.Loggers\.Log4NetLogger - \[\d+\] /, '').slice(0, 220));
const state = (id: number) => JSON.stringify(query(`select t.RequestStatus, t.FailureEmailStatus, cast(t.AlertOnWIP as int) AlertOnWIP, (select count(*) from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = t.Id) points, (select sum(cast(r.IsCompleted as int)) from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = t.Id) completed, (select sum(cast(r.IsEmailSent as int)) from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = t.Id) emailed from SpcTemplate t where t.Id = ${id}`)[0]);
function upload(): number {
  const out = execFileSync(process.execPath, [path.join(PROJECT_ROOT, '..', 'shared', 'realtime', 'upload-service.mjs'), '--tp', 'postbake', '--lot', '73631', '--src-wafer', '3', '--new-wafer', 'auto', '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
  const wafer = (out.match(/^WAFER_ID=(.+)$/m) ?? [])[1] ?? '?';
  const seq = Number(query(`select max(w.Wafer_Sequence) s from WAFER w where w.Lot_Sequence = ${LOT_SEQ} and w.Wafer_ID = '${wafer.replace(/'/g, "''")}'`)[0]?.s ?? NaN);
  const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
  const prev = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
  fs.writeFileSync(file, JSON.stringify([...prev, { at: new Date().toISOString(), lot: '73631', tp: 'POSTBAKE', newWafer: wafer, waferSequence: seq }], null, 1));
  say(`uploaded POSTBAKE wafer ${wafer} (Wafer_Sequence ${seq}); LOT.WIP now: ${wip('get')}`);
  return seq;
}

test('SPC alert on lot completion (LOT.WIP 0 -> 1)', async ({ page }) => {
  test.setTimeout(60 * 60_000);
  const chart = new SpcChartPage(page);
  say(wip('get'));
  runReport('Yield By Wafer/Screen', 'POSTBAKE');
  const id = createTemplate('Yield By Wafer/Screen', { chartTitle: 'SPC-REG-CX-LOTCOMPLETE', years: 30, alertsOnHistorical: false, alertOnLotCompletion: true, email: currentUser().email }).id;
  closeReports();
  await chart.viewChart(id);
  say(`template ${id} created and viewed: ${state(id)}`);
  try {
    let off = fs.statSync(LOG).size;
    upload();
    await page.waitForTimeout(60_000);
    for (const l of logFrom(off)) say(`log (WIP 0): ${l}`);
    say(`after the control upload: ${state(id)}`);
    off = fs.statSync(LOG).size;
    say(wip('set', 1));
    await page.waitForTimeout(90_000);
    for (const l of logFrom(off)) say(`log (WIP set to 1, no upload): ${l}`);
    say(`after WIP = 1: ${state(id)}`);
    off = fs.statSync(LOG).size;
    upload();
    await page.waitForTimeout(90_000);
    for (const l of logFrom(off)) say(`log (upload while WIP 1): ${l}`);
    say(`after the upload with WIP = 1: ${state(id)}`);
    await chart.openRealtime();
    await chart.waitForChart(id);
    say(`chart header: ${(await chart.header(id)).text.slice(0, 300)}`);
    await page.screenshot({ path: 'reports/recon/lot-completion.png', fullPage: true });
  } finally {
    say(`restore: ${wip('set', 0)}`);
  }
});
