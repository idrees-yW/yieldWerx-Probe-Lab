/**
 * Feature 05 - MR2 and Failure Summary reports and their "Export to Excel" files (TC-SPC-REG-013 / 014).
 * Expected values come from the SPC tables (dbo.SpcTemplateResult / SpcTemplateControlLimit), never from the page;
 * the MR2 statistics (Mean, Stdev, Cpl, Cpk) are computed here from the stored lot yields and the LCL.
 * Recon 2026-12-08: the filters are chosen.js widgets and the dates a jQuery datepicker (see SpcReportPage).
 */
import fs from 'node:fs';
import path from 'node:path';

import { query } from '@core/db';
import { PROJECT_ROOT } from '@core/paths';
import { readXlsx } from '@core/xlsx';
import { expect, Then, When } from './fixtures';
import { templateId } from './create.steps';

const DL = path.join(PROJECT_ROOT, 'reports', 'downloads');
const num = (s: string | undefined): number => Number(String(s ?? '').replace(/[%,]/g, ''));
const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const tomorrow = (): string => {
  const d = new Date(Date.now() + 86_400_000);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
};
/** the report's date filter follows the date the SPC points were stored (today), not the wafer dates (2022) */
const FROM = '01/01/2022';

interface Lot {
  lot: string;
  yield: number;
}
const storedLots = (id: number): Lot[] =>
  query(`select r.LotId lot, r.Yield y from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = ${id} order by r.LotId`).map((r) => ({ lot: String(r.lot), yield: r3(Number(r.y)) }));
const storedLcl = (id: number): number => Number(query(`select top 1 LCL from SpcTemplateControlLimit where SpcTemplateId = ${id} order by Id desc`)[0]?.LCL);

// ---------------------------------------------------------------- TC-013 MR2
When(/^the user selects Device "([^"]+)", Chart Type "([^"]+)", Bin Type "([^"]+)" and a date range covering the templates' data and clicks "Search"$/, async ({ reportPage, scenarioState }, device: string, chart: string, bin: string) => {
  expect(await reportPage.choose('SelectedDevices', [device])).toEqual([device]);
  expect(await reportPage.choose('SelectedChartType', [chart])).toEqual([chart]);
  expect(await reportPage.choose('SelectedBinType', [bin])).toEqual([bin]);
  await reportPage.setDates(FROM, tomorrow());
  console.log(`[mr2] request: ${await reportPage.search()}`);
  scenarioState.set('rows', await reportPage.rows());
});
Then(/^"Lot Stats" lists every lot of "([^"]+)" with the yield stored in dbo.SpcTemplateResult, the LCL equals the template's LCL in dbo.SpcTemplateControlLimit, and "Min" \/ "Max" equal the lowest and highest lot yield$/, async ({ scenarioState }, alias: string) => {
  const id = templateId(alias);
  const rows = scenarioState.get('rows') as string[][];
  console.log(`[mr2] web rows: ${JSON.stringify(rows)}`);
  const lots = storedLots(id);
  expect(lots.length, 'stored lot points of the template').toBeGreaterThan(0);
  const shown = rows.filter((r) => lots.some((l) => r.includes(l.lot))).map((r) => ({ lot: lots.find((l) => r.includes(l.lot))!.lot, yield: r3(num(r.at(-1))) }));
  expect(shown.sort((a, b) => a.lot.localeCompare(b.lot))).toEqual(lots);
  const cell = (label: string): number => num(rows.find((r) => r.includes(label))?.at(-1));
  expect(cell('LCL'), 'LCL').toBe(storedLcl(id));
  expect(cell('Min'), 'Min').toBe(Math.min(...lots.map((l) => l.yield)));
  expect(cell('Max'), 'Max').toBe(Math.max(...lots.map((l) => l.yield)));
  scenarioState.set('id', id);
});
Then('an Excel file is downloaded whose Lot Stats, LCL, Min and Max equal the report, and whose Mean, Stdev, Cpl and Cpk equal the values computed from the lot yields and the LCL', async ({ scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const x = readXlsx(scenarioState.get('file') as string);
  console.log(`[mr2] export: ${JSON.stringify(x.filter((r) => r.some(Boolean)))}`);
  const lots = storedLots(id);
  const val = (label: string): number => num(x.find((r) => r.includes(label))?.at(-1));
  for (const l of lots) expect(r3(num(x.find((r) => r.includes(l.lot))?.at(-1))), `lot ${l.lot}`).toBe(l.yield);
  const ys = lots.map((l) => l.yield);
  const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sd = Math.sqrt(ys.reduce((a, y) => a + (y - mean) ** 2, 0) / ys.length); // population SD (n), as the CTL is the plain mean
  const lcl = storedLcl(id);
  const cpl = (mean - lcl) / (3 * sd);
  expect(val('LCL'), 'LCL').toBe(lcl);
  expect(r3(val('Min')), 'Min').toBe(Math.min(...ys));
  expect(r3(val('Max')), 'Max').toBe(Math.max(...ys));
  expect(Math.abs(val('Mean') - mean), `Mean ${val('Mean')} vs ${mean}`).toBeLessThan(0.001);
  expect(Math.abs(val('Stdev') - sd), `Stdev ${val('Stdev')} vs ${sd}`).toBeLessThan(0.001);
  expect(Math.abs(val('Cpl') - cpl) / Math.max(1, Math.abs(cpl)), `Cpl ${val('Cpl')} vs ${cpl}`).toBeLessThan(0.01);
  expect(Math.abs(val('Cpk') - cpl) / Math.max(1, Math.abs(cpl)), `Cpk ${val('Cpk')} vs ${cpl} (no UCL, so Cpk = Cpl)`).toBeLessThan(0.01);
});
When('the user clicks "Export to Excel"', async ({ reportPage, scenarioState }) => {
  fs.mkdirSync(DL, { recursive: true });
  scenarioState.set('file', await reportPage.exportExcel(DL));
});

// ---------------------------------------------------------------- TC-014 Failure Summary
interface Point {
  lot: string;
  wafer: string;
  lcl: number;
  yield: number;
  failure: string;
}
const key = (p: Point): string => `${p.lot}|${p.wafer}|${p.lcl}|${p.yield}|${p.failure}`;
/** report rows -> points: a point row carries an "RuleN" cell, followed by the lower limit; the yield value and its
 * "Failure" flag are the last two cells; Lot-ID and Wafer-ID are the first two cells of the row (offset in the export) */
function points(rows: string[][]): Point[] {
  return rows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => /^Rule\d+$/.test(c)))
    .map((r) => {
      const ri = r.findIndex((c) => /^Rule\d+$/.test(c));
      const start = r.findIndex((c) => /^\d+$/.test(c));
      const wafer = /^\d+$/.test(r[start + 1] ?? '') ? r[start + 1]! : '';
      return { lot: r[start]!, wafer, lcl: num(r[ri + 1]), yield: r3(num(r.at(-2))), failure: r.at(-1)!.toUpperCase() };
    });
}
const storedFailures = (device: string): Point[] =>
  query(
    `select r.LotId lot, isnull(r.WaferId, '') wafer, c.LCL lcl, r.Yield y, r.IsFailed f
       from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId join SpcTemplate t on t.Id = c.SpcTemplateId
      where t.Devices = '${device.replace(/'/g, "''")}' and isnull(t.IsActive, 1) = 1 and isnull(t.RequestStatus, '') <> 'Rejected' and r.IsFailed = 1`,
  ).map((r) => ({ lot: String(r.lot), wafer: String(r.wafer), lcl: Number(r.lcl), yield: r3(Number(r.y)), failure: 'YES' }));

When(/^the user selects Device "([^"]+)" and a date range covering the templates' data and clicks "Search"$/, async ({ reportPage, scenarioState }, device: string) => {
  expect(await reportPage.choose('SelectedDevices', [device])).toEqual([device]);
  await reportPage.setDates(FROM, tomorrow());
  console.log(`[failure-summary] request: ${await reportPage.search()}`);
  scenarioState.set('rows', await reportPage.rows());
  scenarioState.set('device', device);
});
Then('the report lists each failed point of the device\'s active SPC templates once, with the Lot-ID, Wafer-ID, SPC Lower Limit and Yield stored in dbo.SpcTemplateResult, and "Failure" "Yes"', async ({ scenarioState }) => {
  const shown = points(scenarioState.get('rows') as string[][]);
  const want = storedFailures(scenarioState.get('device') as string);
  console.log(`[failure-summary] web ${shown.length} points, stored failed ${want.length}`);
  expect(want.length, 'stored failed points of the device').toBeGreaterThan(0);
  expect(shown.map(key).sort()).toEqual(want.map(key).sort());
  scenarioState.set('shown', shown);
});
Then('an Excel file is downloaded whose rows equal the rows shown in the web report', async ({ scenarioState }) => {
  const x = points(readXlsx(scenarioState.get('file') as string));
  const shown = scenarioState.get('shown') as Point[];
  console.log(`[failure-summary] export ${x.length} points, web ${shown.length}`);
  expect(x.map(key).sort(), 'export rows = web rows (each once)').toEqual(shown.map(key).sort());
});
