/**
 * Real-time SPC, the QA owner's own flow (2026-12-04, repeated 2026-12-08 "do it again first"):
 *   desktop creates the template -> View Chart opens it in the browser (Live) -> Upload Service process uploads a wafer
 *   -> the SPC service log shows the wafer being processed -> the open chart refreshes by itself with the new point.
 * Round 1: one Yield By Wafer/Screen template, one upload. Round 2: a Yield By Lot template is added (both Live), one more
 * upload; both charts are checked. Headed and paced. Every step is printed with the time. Templates are recorded in
 * reports/spc-templates.json by the desktop driver; uploads in reports/realtime-uploads.json (cleanup stages).
 * Run: npx playwright test -c playwright.adhoc.config.ts rt-owner-flow
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { currentUser } from '../src/core/currentUser';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';
import { closeReports, createTemplate, runReport } from '../src/core/spcDesktop';
import { SpcChartPage } from '../src/pages/SpcPages';

const LOG = 'C:/YieldWerxLogs/yw_SPC_service.log';
const say = (m: string): void => console.log(`${new Date().toTimeString().slice(0, 8)}  ${m}`);
const stored = (id: number): number => Number(query(`select count(r.Id) n from SpcTemplateControlLimit c join SpcTemplateResult r on r.SpcTemplateControlLimitId = c.Id where c.SpcTemplateId = ${id}`)[0]?.n ?? 0);
const status = (id: number): string => String(query(`select RequestStatus s from SpcTemplate where Id = ${id}`)[0]?.s);
const logFrom = (offset: number): string[] => {
  const buf = fs.readFileSync(LOG);
  return buf
    .subarray(offset)
    .toString('utf8')
    .split(/\r?\n/)
    .filter((l) => /Checking wafer|Total templates|Real time processing started|saved successfully|ERROR|Exception/.test(l))
    .map((l) => l.replace(/Trisoft\.yieldWerx\.Infrastructure\.Log\.Loggers\.Log4NetLogger - \[\d+\] /, '').slice(0, 200));
};

function upload(): { wafer: string; seq: number; offset: number } {
  const offset = fs.statSync(LOG).size;
  const service = path.join(PROJECT_ROOT, '..', 'shared', 'realtime', 'upload-service.mjs');
  const src = String(2 + Math.floor(Math.random() * 8));
  say(`Upload Service: re-upload of lot 73631 wafer ${src} under the next free wafer id (process REG-RT Customer X)`);
  const out = execFileSync(process.execPath, [service, '--tp', 'prebake', '--lot', '73631', '--src-wafer', src, '--new-wafer', 'auto', '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
  const wafer = (out.match(/^WAFER_ID=(.+)$/m) ?? [])[1] ?? '?';
  const seq = Number(query(`select max(w.Wafer_Sequence) s from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = 'CUSTOMER X' and l.Lot_ID = '73631' and l.Program_Name = 'PREBAKE' and w.Wafer_ID = '${wafer.replace(/'/g, "''")}'`)[0]?.s ?? NaN);
  const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
  const prev = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
  fs.writeFileSync(file, JSON.stringify([...prev, { at: new Date().toISOString(), lot: '73631', newWafer: wafer, waferSequence: seq }], null, 1));
  say(`loaded: wafer ${wafer}, Wafer_Sequence ${seq}`);
  return { wafer, seq, offset };
}

/** waits (no reload) until every chart's stored points grow, printing the SPC log lines as they come; then Refresh Charts */
async function watch(page: Page, chart: SpcChartPage, ids: number[], before: Record<number, { stored: number; wafers: number; text: string }>, offset: number): Promise<void> {
  const shown = new Set<string>();
  const t0 = Date.now();
  while (Date.now() - t0 < 6 * 60_000) {
    for (const l of logFrom(offset)) if (!shown.has(l)) (shown.add(l), say(`SPC log: ${l}`));
    if (ids.every((id) => stored(id) > before[id]!.stored)) break;
    await page.waitForTimeout(5000);
  }
  await page.waitForTimeout(20_000); // the owner saw the open chart refresh by itself
  for (const id of ids) say(`template ${id} (${status(id)}): stored points ${before[id]!.stored} -> ${stored(id)}; chart without reload: Wafer Count ${before[id]!.wafers} -> ${(await chart.header(id)).wafers}`);
  await chart.refreshCharts();
  await page.waitForTimeout(8000);
  for (const id of ids) say(`template ${id}: after Refresh Charts, Wafer Count ${(await chart.header(id)).wafers}`);
  for (const l of logFrom(offset)) if (!shown.has(l)) say(`SPC log: ${l}`);
}

test('real-time SPC, owner flow', async ({ page }) => {
  test.setTimeout(60 * 60_000);
  const chart = new SpcChartPage(page);
  const email = currentUser().email;
  const snap = async (ids: number[]) => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, { stored: stored(id), wafers: (await chart.header(id)).wafers, text: '' }]))) as Record<number, { stored: number; wafers: number; text: string }>;

  say('ROUND 1 - desktop: Yield By Wafer/Screen, CUSTOMER X / PREBAKE, both lots -> Create/Request SPC Template (Years / 30)');
  runReport('Yield By Wafer/Screen');
  const ybw = createTemplate('Yield By Wafer/Screen', { chartTitle: 'SPC-RT-YBW', years: 30, alertsOnHistorical: false, email }).id;
  closeReports();
  say(`template ${ybw} created, status ${status(ybw)}; View Chart`);
  await chart.viewChart(ybw);
  await page.waitForTimeout(5000);
  say(`template ${ybw} status after View Chart: ${status(ybw)}`);
  let before = await snap([ybw]);
  let up = upload();
  await watch(page, chart, [ybw], before, up.offset);
  await page.screenshot({ path: 'reports/recon/rt-owner-round1.png', fullPage: true });

  say('ROUND 2 - desktop: Yield By Lot, same selection -> Create/Request SPC Template (Years / 30)');
  runReport('Yield By Lot');
  const ybl = createTemplate('Yield By Lot', { chartTitle: 'SPC-RT-YBL', years: 30, alertsOnHistorical: false, email }).id;
  closeReports();
  say(`template ${ybl} created, status ${status(ybl)}; View Chart`);
  const tab = await page.context().newPage();
  const chart2 = new SpcChartPage(tab);
  await chart2.viewChart(ybl);
  await tab.waitForTimeout(5000);
  say(`template ${ybl} status after View Chart: ${status(ybl)}; both charts open in Realtime SPC`);
  await chart.openRealtime();
  await chart.waitForChart(ybw);
  await chart.waitForChart(ybl);
  before = await snap([ybw, ybl]);
  up = upload();
  await watch(page, chart, [ybw, ybl], before, up.offset);
  await page.screenshot({ path: 'reports/recon/rt-owner-round2.png', fullPage: true });
});
