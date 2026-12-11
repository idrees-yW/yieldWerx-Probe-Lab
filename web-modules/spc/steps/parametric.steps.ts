/**
 * Parametric Trend SPC templates (TC-SPC-REG-003 / 004 / 018). QA owner 2026-12-08: templates are also created from the
 * Parametric Trend report, Group By Wafer and Group By Lot, Plot By anything other than None.
 * Recon 2026-12-08 on 4.2.27.22023 (reports/desktop/pt-*): "Select All" + "Create/Request SPC Template" creates ONE
 * template per displayed parameter (TestNumber / TestName); CTL Calculations "Dynamic" with 3 starting points.
 */
import fs from 'node:fs';

import { currentUser } from '@core/currentUser';
import { query } from '@core/db';
import { TEMPLATES_FILE } from '@core/suite';
import { closeReports, createTemplate, runParametricTrend } from '@core/spcDesktop';
import { expect, Then, When } from './fixtures';

const alias = (g: string): string => `SPC-REG-CX-PT-${g.toUpperCase()}`;
/** every template id created by one "Create/Request SPC Template" of this alias (the desktop driver records them all) */
function createdIds(a: string): number[] {
  const list = fs.existsSync(TEMPLATES_FILE) ? (JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf8')) as { id: number; all?: number[]; intended: string }[]) : [];
  const hit = [...list].reverse().find((t) => t.intended === a);
  if (!hit) throw new Error(`no Parametric Trend template recorded for "${a}" - run TC-SPC-REG-003 first`);
  return hit.all?.length ? hit.all : [hit.id];
}
interface PtTemplate {
  Id: number;
  Type: string;
  GroupBy: string;
  MonitoringOn: string;
  TestNumber: string;
  TestName: string;
  Devices: string;
  TestPrograms: string;
}
const ptRows = (ids: number[]): PtTemplate[] => query<PtTemplate & Record<string, string | number>>(`select Id, Type, GroupBy, MonitoringOn, TestNumber, TestName, Devices, TestPrograms from SpcTemplate where Id in (${ids.join(',')}) order by Id`);

// ---------------------------------------------------------------- TC-003 creation
When(/^the user opens the "Parametric Trend Report", selects Facility "CUSTOMER X", Test Program "PREBAKE", both lots and two test parameters, sets Group By "(Wafer|Lot)" and Plot By "Mean" and clicks "Execute"$/, async ({ scenarioState }, groupBy: 'Wafer' | 'Lot') => {
  runParametricTrend(groupBy, 'Mean');
  scenarioState.set('groupBy', groupBy);
});
When(/^the user checks "Select All", clicks "Create\/Request SPC Template", sets "Historical Data Time Frame" to Time Period "Years" with Interval "(\d+)", checks "Generate SPC alerts on historical chart data", keeps the default SPC rules and clicks "Save Changes" and then "OK"$/, async ({ scenarioState }, years: string) => {
  const g = scenarioState.get('groupBy') as string;
  const r = createTemplate('Parametric Trend', { chartTitle: alias(g), years: Number(years), alertsOnHistorical: true, email: currentUser().email });
  closeReports();
  console.log(`[parametric] Group By ${g}: created ${JSON.stringify(createdIds(alias(g)))} (${r.message})`);
});
Then(/^dbo.SpcTemplate holds one new "Parametric Trend" template per displayed parameter, grouped by "(Wafer|Lot)" and monitoring "Mean", each with its test parameter$/, async ({}, groupBy: string) => {
  const rows = ptRows(createdIds(alias(groupBy)));
  console.log(`[parametric] stored ${JSON.stringify(rows)}`);
  // two parameters were displayed (the first parameter row plus one Ctrl-selected row)
  expect(rows.length, 'templates created by Select All').toBe(2);
  for (const r of rows) expect({ type: r.Type, group: r.GroupBy, on: r.MonitoringOn, device: r.Devices, tp: r.TestPrograms }).toEqual({ type: 'Parametric Trend', group: groupBy, on: 'Mean', device: '4670', tp: 'PREBAKE' });
  expect(new Set(rows.map((r) => r.TestNumber)).size, 'one template per parameter').toBe(rows.length);
  for (const r of rows) expect(String(r.TestName).trim().length, `test name of ${r.Id}`).toBeGreaterThan(0);
});
Then(/^the web "Realtime SPC Templates" window lists every template of Group By "(Wafer|Lot)"$/, async ({ templatesPage }, groupBy: string) => {
  await templatesPage.open();
  const listed = await templatesPage.ids();
  for (const id of createdIds(alias(groupBy))) expect(listed, `template ${id}`).toContain(id);
});

// ---------------------------------------------------------------- TC-004 filter by test parameter
When('the user also selects one "Test Parameters" value of the Parametric Trend templates and clicks "Search"', async ({ templatesPage, scenarioState }) => {
  const t = ptRows(createdIds(alias('Wafer')))[0]!;
  const name = String(t.TestName).replace(/\s+/g, ' ').trim();
  expect((await templatesPage.selectParameters([name])).length, `Test Parameters option for "${name}"`).toBeGreaterThan(0);
  scenarioState.set('param', t);
  await templatesPage.search(true);
});
Then('only the templates of that test parameter are listed', async ({ templatesPage, scenarioState }) => {
  const t = scenarioState.get('param') as PtTemplate;
  const want = query(`select Id from SpcTemplate where Devices = '4670' and TestNumber = '${String(t.TestNumber).replace(/'/g, "''")}' and isnull(IsActive, 1) = 1 and isnull(RequestStatus, '') <> 'Rejected'`).map((r) => Number(r.Id));
  expect((await templatesPage.ids()).sort((a, b) => a - b)).toEqual(want.sort((a, b) => a - b));
});

// ---------------------------------------------------------------- TC-018 control limits
// Recon 2026-12-08 (templates 260-263): the CTL is the mean of every die value of the starting points (the points stored
// with IsCalculatingCTL, "Number of starting points" = 3) and UCL / LCL = CTL +/- 3 x the population standard deviation of
// those die values (Rule1 "3 standard deviations"). The pooled mean / SD are computed here from the starting points'
// own Mean, Stdev and die count (TotalUnits) - not from the limits under test.
When(/^the user opens "View Chart" of the Parametric Trend template grouped by "Wafer"$/, async ({ chartPage, scenarioState }) => {
  const id = createdIds(alias('Wafer'))[0]!;
  await chartPage.viewChart(id);
  scenarioState.set('id', id);
});
Then('the CTL equals the mean of the die values of the starting points and the UCL \\/ LCL equal CTL ± 3 standard deviations of those die values', async ({ scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const pts = query(`select r.Mean m, r.Stdev s, r.TotalUnits n from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId = ${id} and r.IsCalculatingCTL = 1`).map((r) => ({ m: Number(r.m), s: Number(r.s), n: Number(r.n) }));
  expect(pts.length, 'starting points (IsCalculatingCTL)').toBeGreaterThan(0);
  const N = pts.reduce((a, p) => a + p.n, 0);
  const mean = pts.reduce((a, p) => a + p.n * p.m, 0) / N;
  const sd = Math.sqrt(pts.reduce((a, p) => a + p.n * (p.s * p.s + p.m * p.m), 0) / N - mean * mean);
  const lim = query(`select top 1 UCL, CTL, LCL from SpcTemplateControlLimit where SpcTemplateId = ${id} order by Id desc`)[0]!;
  console.log(`[parametric] template ${id}: ${pts.length} starting points, pooled mean ${mean}, SD ${sd}; stored ${JSON.stringify(lim)}`);
  const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(b));
  expect(near(Number(lim.CTL), mean), `CTL ${String(lim.CTL)} vs ${mean}`).toBe(true);
  expect(near(Number(lim.UCL), mean + 3 * sd), `UCL ${String(lim.UCL)} vs ${mean + 3 * sd}`).toBe(true);
  expect(near(Number(lim.LCL), mean - 3 * sd), `LCL ${String(lim.LCL)} vs ${mean - 3 * sd}`).toBe(true);
  scenarioState.set('limits', lim);
});
Then('the chart draws the CTL, UCL and LCL lines at the values stored in dbo.SpcTemplateControlLimit', async ({ chartPage, scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const lim = scenarioState.get('limits') as Record<string, number>;
  for (const n of ['CTL', 'UCL', 'LCL']) {
    const line = await chartPage.limitSeries(id, n);
    expect(line.length, `${n} line`).toBeGreaterThan(0);
    for (const y of line) expect(Math.abs(y - Number(lim[n])), `${n} line ${y} vs stored ${lim[n]}`).toBeLessThan(0.001);
  }
});
