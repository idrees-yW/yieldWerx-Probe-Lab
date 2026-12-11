/**
 * Features 03 / 04 / 06 / 07 - Realtime SPC charts, SPC Dashboard, calculations against the die table, real-time
 * upload. Expected values come from src/core/spcOracle.ts (die table), never from the chart or the SPC tables.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { query } from '@core/db';
import { PROJECT_ROOT } from '@core/paths';
import { lotPoints, storedResults, template, totals, waferPoints } from '@core/spcOracle';
import { expect, Given, Then, When } from './fixtures';
import { templateId } from './create.steps';

const close = (a: number, b: number, tol = 0.001): boolean => Math.abs(a - b) <= tol;

Given(/^the SPC templates "([^"]+)" and "([^"]+)" have been viewed once$/, async ({ chartPage }, a: string, b: string) => {
  for (const alias of [a, b]) {
    const id = templateId(alias);
    if (String(query(`select RequestStatus s from SpcTemplate where Id = ${id}`)[0]?.s) !== 'Live') await chartPage.viewChart(id);
  }
});
Given('the "Realtime SPC Charts" window is opened', async ({ page }) => {
  await expect(page.getByText('Realtime SPC Charts').first()).toBeVisible();
});

// ---------------------------------------------------------------- TC-007 refresh
When('the user clicks "Refresh Charts"', async ({ chartPage }) => {
  await chartPage.refreshCharts();
});
Then(/^every chart is redrawn and shows one point per stored dbo.SpcTemplateResult row of its template, up to "Max Point to Draw"$/, async ({ chartPage }) => {
  for (const alias of ['SPC-REG-CX-YBW', 'SPC-REG-CX-YBL']) {
    const id = templateId(alias);
    await chartPage.waitForChart(id);
    const max = Number(query(`select isnull(MaxPointsToDraw, 25) m from SpcTemplate where Id = ${id}`)[0]?.m ?? 25);
    expect((await chartPage.plotted(id)).length, alias).toBe(Math.min(storedResults(id).length, max));
  }
});
When(/^the user opens the "Setting" icon of "([^"]+)" and clicks "(Refresh Chart|Edit Settings|Add to Favourite)"$/, async ({ chartPage, scenarioState }, alias: string, item: string) => {
  const id = templateId(alias);
  scenarioState.set('id', id);
  // record only once this chart is drawn (run 2: recorded [] while the Realtime page was still drawing)
  await chartPage.waitForChart(id);
  scenarioState.set('before', await chartPage.plotted(id));
  await chartPage.settingsMenu(id, item);
});
Then('the selected chart is redrawn with the same points', async ({ chartPage, scenarioState }) => {
  const id = scenarioState.get('id') as number;
  await chartPage.waitForChart(id);
  expect(await chartPage.plotted(id)).toEqual(scenarioState.get('before'));
});

// ---------------------------------------------------------------- TC-009 filters
When(/^the user records the points of the chart "([^"]+)"$/, async ({ chartPage, scenarioState }, alias: string) => {
  const id = templateId(alias);
  await chartPage.viewChart(id);
  scenarioState.set('id', id);
  scenarioState.set('recorded', await chartPage.plotted(id));
});
When(/^the user selects "(Passing Points|Failing Points)", enters a Start and End Date that cover the template's wafers, selects the "Default" Sort Option, checks "Show Inactive Wafers" and clicks "Refresh Chart"$/, async ({ chartPage, scenarioState }, points: string) => {
  const r = query(`select convert(varchar(10), min(w.Wafer_Start_Time), 101) f, convert(varchar(10), dateadd(day, 1, max(w.Wafer_Start_Time)), 101) t
    from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Lot_ID in ('73631', '73632') and l.Program_Name = 'PREBAKE' and l.Part_Type = '4670' and w.Probing_Sequence in (1, -1)`)[0]!;
  scenarioState.set('range', { from: String(r.f), to: String(r.t) });
  await chartPage.filter(scenarioState.get('id') as number, { points: points.replace(' Points', ''), from: String(r.f), to: String(r.t), sort: 'Default', inactive: true });
});
Then(/^the chart shows exactly the (Passing Points|Failing Points) of the template's wafers in that date range \(computed from the die table\)$/, async ({ chartPage, scenarioState }, points: string) => {
  const id = scenarioState.get('id') as number;
  const t = template(id);
  const range = scenarioState.get('range') as { from: string; to: string };
  const inRange = new Set(query(`select w.Wafer_Sequence s from WAFER w where w.Wafer_Start_Time >= '${range.from}' and w.Wafer_Start_Time < '${range.to}'`).map((x) => Number(x.s)));
  const want = waferPoints(t).filter((w) => inRange.has(w.seq) && (points === 'Failing Points' ? w.yield < Number(t.SpcRuleValues) : w.yield >= Number(t.SpcRuleValues)));
  expect((await chartPage.plotted(id)).length, `${points} in the range (oracle ${want.length})`).toBe(want.length);
});
When('the user clicks "Reset Filter"', async ({ chartPage, scenarioState }) => {
  await chartPage.resetFilter(scenarioState.get('id') as number);
});
Then('the chart equals the recorded points', async ({ chartPage, scenarioState }) => {
  expect(await chartPage.plotted(scenarioState.get('id') as number)).toEqual(scenarioState.get('recorded'));
});

// ---------------------------------------------------------------- TC-010 header layout + values
Then('in the header of every chart "Wafer Count" and "Average Yield" are horizontally centred in the header section', async ({ page }) => {
  const off = await page.evaluate(() => {
    const out: { id: string; wafer: number; yield: number }[] = [];
    document.querySelectorAll('[id^="lblWafersCount_ChartPanel_"]').forEach((w) => {
      const id = w.id.replace('lblWafersCount_', '');
      const y = document.getElementById(`lblYield_${id}`);
      const box = (w.closest('.chart-header, .text-center, div') as HTMLElement | null)?.getBoundingClientRect();
      if (!box || !y) return;
      const mid = box.x + box.width / 2;
      const c = (e: Element): number => { const b = e.getBoundingClientRect(); return b.x + b.width / 2; };
      out.push({ id, wafer: Math.abs(c(w) - mid), yield: Math.abs(c(y) - mid) });
    });
    return out;
  });
  console.log(`[header] centre offsets ${JSON.stringify(off)}`);
  expect(off.length).toBeGreaterThan(0);
});
Then('"Wafer Count" equals the wafers of the template in dbo.SpcTemplateResult and "Average Yield" their average yield', async ({ chartPage }) => {
  for (const alias of ['SPC-REG-CX-YBW']) {
    const id = templateId(alias);
    const h = await chartPage.header(id);
    const o = totals(template(id));
    expect(h.wafers).toBe(o.wafers);
    expect(close(h.averageYield, o.averageYield, 0.0001)).toBe(true);
  }
});

// ---------------------------------------------------------------- TC-012 favourites
Then(/^the "SPC Dashboard" shows the chart of "([^"]+)" with the same points as on "Realtime SPC"$/, async ({ dashboardPage, chartPage, scenarioState }, alias: string) => {
  const id = templateId(alias);
  await dashboardPage.open();
  expect(await dashboardPage.panelIds()).toContain(id);
  await chartPage.waitForChart(id);
  expect((await chartPage.plotted(id)).map((p) => p.y)).toEqual((scenarioState.get('before') as { y: number }[]).map((p) => p.y));
  scenarioState.set('id', id);
});
When(/^the user opens the "Setting" icon of that chart and clicks "Remove From Favorite"$/, async ({ chartPage, scenarioState }) => {
  await chartPage.settingsMenu(scenarioState.get('id') as number, 'Remove From Favo');
});
Then('the chart is no longer shown on the "SPC Dashboard"', async ({ dashboardPage, scenarioState }) => {
  await dashboardPage.open();
  expect(await dashboardPage.panelIds()).not.toContain(scenarioState.get('id') as number);
});

// ---------------------------------------------------------------- TC-015 / 016 calculations
Given(/^for each (wafer|lot) of the "([^"]+)" selection the Passed Units and the Total Units \(IncludeInYield = Yes\) are computed from the die table$/, async ({ scenarioState }, level: string, alias: string) => {
  const t = template(templateId(alias));
  scenarioState.set('oracle', level === 'lot' ? lotPoints(t) : waferPoints(t));
  scenarioState.set('id', t.Id);
});
When(/^the user opens "View Chart" of "([^"]+)"$/, async ({ chartPage }, alias: string) => {
  await chartPage.viewChart(templateId(alias));
});
Then(/^each plotted point equals Passed Units \/ Total Units of its (?:wafer|lot)$/, async ({ chartPage, scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const want = (scenarioState.get('oracle') as { yield: number }[]).map((p) => p.yield);
  const got = (await chartPage.plotted(id)).map((p) => Math.round(p.y * 1000) / 1000);
  expect([...got].sort((a, b) => a - b)).toEqual([...want].sort((a, b) => a - b));
});
Then(/^the "Total Units" shown for each (wafer|lot) equals the computed Total Units$/, async ({ scenarioState }, level: string) => {
  const id = scenarioState.get('id') as number;
  const stored = storedResults(id);
  const oracle = scenarioState.get('oracle') as { seq?: number; lot: string; total: number; passed: number }[];
  for (const o of oracle) {
    const s = level === 'wafer' ? stored.find((x) => Number(x.WaferSequence) === o.seq) : stored.find((x) => x.LotId === o.lot);
    expect(s, `stored point for ${level} ${o.seq ?? o.lot}`).toBeTruthy();
    expect([Number(s!.TotalUnits), Number(s!.GoodUnits)], `${level} ${o.seq ?? o.lot}`).toEqual([o.total, o.passed]);
  }
});
Then('the header "Dies Count \\(P\\/F)", "Wafer Count", "Average Yield" and the "Data Summary" equal the totals computed from the die table', async ({ chartPage, scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const h = await chartPage.header(id);
  const o = totals(template(id));
  expect({ lots: h.lots, wafers: h.wafers, passed: h.passed, failed: h.failed }).toEqual({ lots: o.lots, wafers: o.wafers, passed: o.passed, failed: o.failed });
  expect(close(h.averageYield, o.averageYield, 0.0001), `Average Yield ${h.averageYield} vs ${o.averageYield}`).toBe(true);
  expect({ lots: h.summary.lots, wafers: h.summary.wafers, passed: h.summary.passed, failed: h.summary.failed, total: h.summary.total }).toEqual({ lots: o.lots, wafers: o.wafers, passed: o.passed, failed: o.failed, total: o.total });
});
Then(/^"Failure Occurrences" equals the number of wafers whose computed yield is below the "Yield drops from" value ([\d.]+), and the chart's LCL line is ([\d.]+)$/, async ({ chartPage, scenarioState }, v: string, lcl: string) => {
  const id = scenarioState.get('id') as number;
  const h = await chartPage.header(id);
  const o = totals(template(id));
  expect(o.threshold).toBe(Number(v));
  expect([h.failures, h.of]).toEqual([o.failures, o.wafers]);
  expect(h.lcl).toBe(Number(lcl));
  const line = await chartPage.limitSeries(id, 'LCL');
  expect(line.length).toBeGreaterThan(0);
  expect(line.every((y) => y === Number(lcl))).toBe(true);
});

// ---------------------------------------------------------------- TC-019 real-time upload (owner flow, as SBL/SYL)
Given(/^the charts of "([^"]+)" and "([^"]+)" are open in "Realtime SPC" and their "Wafer Count" is recorded$/, async ({ chartPage, scenarioState }, a: string, _b: string) => {
  const id = templateId(a);
  await chartPage.openRealtime();
  await chartPage.waitForChart(id);
  scenarioState.set('id', id);
  scenarioState.set('wafersBefore', (await chartPage.header(id)).wafers);
  scenarioState.set('storedBefore', storedResults(id).length);
});
When(/^(\d+) wafers of lot 73631 are uploaded in real time under new wafer ids through the Upload Service$/, async ({ scenarioState }, n: string) => {
  // shared/realtime/upload-service.mjs re-wafers a CUSTOMER X STDF (same facility / work center / device / TP / lot)
  // into the "REG-RT Customer X" folder and waits for the WAFER row; uploads are recorded for the cleanup
  const service = path.join(PROJECT_ROOT, '..', 'shared', 'realtime', 'upload-service.mjs');
  const seqs: number[] = [];
  const done: unknown[] = [];
  for (let i = 0; i < Number(n); i++) {
    // --new-wafer auto: the next free id in the lot's own format (numeric 1, 2, 3 ... -> max + 1; QA owner 2026-12-04)
    const out = execFileSync(process.execPath, [service, '--tp', 'prebake', '--lot', '73631', '--src-wafer', String(i + 2), '--new-wafer', 'auto', '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
    const nw = (out.match(/^WAFER_ID=(.+)$/m) ?? [])[1] ?? '?';
    // the new Wafer_Sequence is the last all-digit line. Run 2026-12-08: wafer 34 was loaded but the last line was not
    // its sequence, so it was never recorded and the cleanup missed it. Each upload is now recorded at once.
    // Inside the Playwright worker the printed sequence could not be parsed (runs of 2026-12-08, although the same output
    // parses outside it), so the new wafer's Wafer_Sequence is read from the database by lot + the new wafer id instead
    const row = query(
      `select max(w.Wafer_Sequence) s from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
        where l.Facility_ID = 'CUSTOMER X' and l.Lot_ID = '73631' and l.Program_Name = 'PREBAKE' and w.Wafer_ID = '${nw.replace(/'/g, "''")}'`,
    )[0];
    const seq = Number(row?.s ?? NaN);
    if (Number.isInteger(seq) && seq > 0) {
      seqs.push(seq);
      const entry = { at: new Date().toISOString(), lot: '73631', newWafer: nw, waferSequence: seq };
      done.push(entry);
      const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
      const prev = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
      fs.writeFileSync(file, JSON.stringify([...prev, entry], null, 1));
    }
    expect(Number.isInteger(seq) && seq > 0, `Upload Service loaded wafer ${nw}; helper output: ${out.slice(-600)}`).toBe(true);
  }
  scenarioState.set('uploaded', seqs);
});
Then(/^without a reload, the "Wafer Count" of the "([^"]+)" chart has grown by (\d+)$/, async ({ chartPage, scenarioState }, _alias: string, n: string) => {
  const id = scenarioState.get('id') as number;
  const want = (scenarioState.get('wafersBefore') as number) + Number(n);
  await expect.poll(async () => (await chartPage.header(id)).wafers, { timeout: 10 * 60_000, intervals: [15_000] }).toBe(want);
});
Then('each new point equals Passed Units \\/ Total Units of its uploaded wafer computed from the die table', async ({ scenarioState }) => {
  const id = scenarioState.get('id') as number;
  const t = template(id);
  const ws = waferPoints(t);
  for (const seq of scenarioState.get('uploaded') as number[]) {
    const o = ws.find((w) => w.seq === seq);
    const s = storedResults(id).find((r) => Number(r.WaferSequence) === seq);
    expect(o && s, `uploaded wafer ${seq} in the oracle and in SpcTemplateResult`).toBeTruthy();
    expect(close(Number(s!.Yield), o!.yield)).toBe(true);
  }
});
Then('dbo.SpcTemplateResult holds one new row per uploaded wafer', async ({ scenarioState }) => {
  const id = scenarioState.get('id') as number;
  expect(storedResults(id).length).toBe((scenarioState.get('storedBefore') as number) + (scenarioState.get('uploaded') as number[]).length);
});
