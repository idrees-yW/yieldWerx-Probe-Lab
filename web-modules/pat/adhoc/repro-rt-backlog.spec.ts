/**
 * One-off repro (2026-12-01, TC-PAT-REG-046 finding): are real-time uploads that arrive while a "Yes" automation is
 * processing its historical backlog processed? NO hard delete here.
 * Policy PAT-REG-CX-POL-DYNAMIC-TP (CUSTOMER X / PREBAKE, 20 historical wafers). Upload A is dropped right after "Yes"
 * (lands during the backlog), upload B after the backlog has finished. Records PAT_Dashboard / P wafers for both.
 * Precondition: no P wafers for lots 73631/73632 and no active PAT automation (checked).
 */
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { q, query } from '@core/db';
import { AutomateBusinessRulesPage } from '@pages/AutomateBusinessRulesPage';

const POLICY = process.env.REPRO_POLICY ?? 'PAT-REG-CX-POL-DYNAMIC-TP';
const UPLOAD = path.join(process.cwd(), '..', 'shared', 'realtime', 'upload-service.mjs');
const UPLOADS = path.join(process.cwd(), 'reports', 'realtime-uploads.json');
const now = (): string => new Date().toISOString().slice(11, 19);
const pCount = (): number =>
  Number(query(`select count(*) n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Lot_ID in ('73631','73632') and w.Probing_Sequence=-2 and isnull(w.IsActive,1)=1`)[0]?.n);
function upload(id: string, src: string): number {
  const seq = Number(execFileSync(process.execPath, [UPLOAD, '--tp', 'prebake', '--lot', '73631', '--src-wafer', src, '--new-wafer', id], { encoding: 'utf8' }).trim().split(/\r?\n/).pop());
  const list = fs.existsSync(UPLOADS) ? (JSON.parse(fs.readFileSync(UPLOADS, 'utf8')) as number[]) : [];
  fs.writeFileSync(UPLOADS, JSON.stringify([...list, seq]));
  return seq;
}
const state = (seq: number): unknown => ({
  dashboard: query(`select ID, Status, PAT_Wafer_Sequence, cast(IsProcessed as int) processed, ErrorMessage from PAT_Dashboard where Wafer_Sequence=${seq}`),
  p: query(`select w.Wafer_Sequence s from WAFER w join WAFER src on src.Lot_Sequence=w.Lot_Sequence and src.Wafer_ID=w.Wafer_ID where src.Wafer_Sequence=${seq} and w.Probing_Sequence=-2 and isnull(w.IsActive,1)=1`),
});

test('real-time uploads during and after a "Yes" historical backlog', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  expect(pCount(), 'no P wafers before').toBe(0);
  expect(query(`select a.ID from PAT_AutomateBusinessRules a where a.IsActive=1`).length, 'no active PAT automation before').toBe(0);
  const automate = new AutomateBusinessRulesPage(page);
  await automate.goto();
  if (!(await page.getByRole('gridcell', { name: POLICY, exact: true }).count())) {
    await automate.openCreate();
    await automate.selectFacility('CUSTOMER X');
    await automate.selectTestProgram('PREBAKE');
    await automate.selectPolicy(POLICY);
    await automate.save();
    await automate.goto();
  }
  await automate.toggle(POLICY);
  await automate.confirm('Yes');
  console.log(`${now()} automated ${POLICY} with Yes`);
  // REPRO_PARALLEL=3: drop 3 files at the same moment (as TC-PAT-REG-046 did) and follow all of them
  const n = Number(process.env.REPRO_PARALLEL ?? 1);
  const drop = (id: string, src: string): Promise<number> =>
    new Promise((res, rej) => execFile(process.execPath, [UPLOAD, '--tp', 'prebake', '--lot', '73631', '--src-wafer', src, '--new-wafer', id], { encoding: 'utf8' }, (e, out) => (e ? rej(e) : res(Number(String(out).trim().split(String.fromCharCode(10)).pop()?.trim())))));
  const extra = await Promise.all(['61', '63', '64'].slice(0, n).map((id, i) => drop(id, String(i + 1))));
  fs.writeFileSync(UPLOADS, JSON.stringify(extra));
  const a = extra[0] as number;
  console.log(`${now()} upload(s) A = ${extra.join(',')}; historical P so far ${pCount()}`);
  // wait for the backlog to finish (20 historical P wafers), then upload B
  await expect.poll(() => pCount(), { timeout: 15 * 60_000, intervals: [5_000] }).toBeGreaterThanOrEqual(Number(process.env.REPRO_HIST ?? 20));
  console.log(`${now()} backlog done: ${pCount()} P wafers`);
  const b = upload('62', '2');
  console.log(`${now()} upload B (73631/62) = ${b}`);
  // give both 5 minutes
  const end = Date.now() + 5 * 60_000;
  while (Date.now() < end) {
    const done = [...extra, b].every((s) => (state(s) as { p: unknown[] }).p.length > 0);
    if (done) break;
    await page.waitForTimeout(15_000);
  }
  for (const x of extra) console.log(`${now()} A ${x}: ${JSON.stringify(state(x))}`);
  console.log(`${now()} B ${b}: ${JSON.stringify(state(b))}`);
  console.log(`${now()} automation: ${JSON.stringify(query(`select a.Status, cast(a.IsActive as int) act from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName=${q(POLICY)} and a.IsActive=1`))}`);
});
