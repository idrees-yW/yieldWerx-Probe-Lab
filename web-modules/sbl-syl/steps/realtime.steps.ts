/**
 * Steps of 05-sbl-syl-realtime-upload.feature, the QA owner's real-time flow (2026-11-26): rule executed -> charts
 * opened on the historical data and KEPT OPEN -> new CUSTOMER X wafers uploaded through the yieldWerx Upload Service
 * (web-modules/shared/realtime/upload-service.mjs drops the re-wafered STDF into the listened folder) -> the open
 * charts pick up the new points without a reload. Expected values come from src/core/sblSylOracle.ts.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

import { lit, query } from '@core/db';
import { PROJECT_ROOT } from '@core/paths';
import { checkPoints, checkRollingLimits, dashboardCounts, points, rule, type Mismatch } from '@core/sblSylOracle';
import { SblSylChartPage, SblSylDashboardPage } from '../src/pages/SblSylPages';
import { templateIds } from './charts.steps';
import { Given, Then, When, expect } from './fixtures';

const SERVICE = path.resolve(PROJECT_ROOT, '..', 'shared', 'realtime', 'upload-service.mjs');
const show = (m: Mismatch[]): string => m.map((x) => `${x.what}: app ${x.app} vs oracle ${x.oracle}`).join('\n');
const waferCount = async (p: Page): Promise<number> => (await new SblSylChartPage(p).header()).wafers;

Given('the user opens "Closed Loop Monitoring" > "SBL\\/SYL" > "SBL\\/SYL Template" and clicks "View Chart" for the SBL template of {string}', async ({ page, scenarioState }, name: string) => {
  const t = templateIds(name);
  await new SblSylChartPage(page).viewChart(t.SBL);
  scenarioState.set('rtPages', [page]);
  scenarioState.set('chartRule', name);
  scenarioState.set('chartTemplateIds', t);
});
Given('the user opens "View Chart" for the SYL template of {string} in a second tab', async ({ context, scenarioState }, name: string) => {
  const second = await context.newPage();
  await new SblSylChartPage(second).viewChart(templateIds(name).SYL);
  scenarioState.set('rtPages', [...(scenarioState.get('rtPages') as Page[]), second]);
});
Given('the "Wafer Count" of both charts is recorded and both charts stay open', async ({ scenarioState }) => {
  const pages = scenarioState.get('rtPages') as Page[];
  const counts = [];
  for (const p of pages) counts.push(await waferCount(p));
  expect(counts.every((c) => c > 0)).toBe(true);
  scenarioState.set('rtCounts', counts);
  const r = rule(String(scenarioState.get('chartRule')));
  scenarioState.set('rtPointsBefore', { SBL: points(r, 'SBL').length, SYL: points(r, 'SYL').length });
  scenarioState.set('rtDashboardBefore', dashboardCounts(r).wafers);
});
When('CUSTOMER X \\/ WAFER SORT \\/ 4670 \\/ PREBAKE wafers {string}, {string} and {string} of lot {string} are uploaded again by the Upload Service under the new wafer ids {string}, {string} and {string}',
  async ({ scenarioState, $testInfo }, s1: string, s2: string, s3: string, lot: string, n1: string, n2: string, n3: string) => {
    $testInfo.setTimeout(45 * 60_000);
    const seqs: number[] = [];
    // the uploaded wafers are real (Probing_Sequence 1) wafers: each is recorded for the cleanup as soon as it is loaded
    const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
    for (const [src, nw] of [[s1, n1], [s2, n2], [s3, n3]] as const) {
      // "auto" = the lot's next free wafer id in its own format (QA owner: nothing is hardcoded; the fixed ids 81-83 of
      // the earlier runs collide once such a wafer exists)
      const out = execFileSync(process.execPath, [SERVICE, '--tp', 'prebake', '--lot', lot, '--src-wafer', src, '--new-wafer', nw, '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
      const waferId = (out.match(/^WAFER_ID=(.+?)\s*$/m)?.[1] ?? nw).trim();
      // run 2026-12-09: the printed sequence did not parse inside the Playwright worker (invisible characters), so the
      // upload was neither used nor recorded. Take the trailing number of the last line, else read it from the database.
      // eslint-disable-next-line no-control-regex
      const last = (out.trim().split(/\r?\n/).pop() ?? '').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/[^\x20-\x7e]/g, '');
      let seq = Number(last.match(/(\d+)\s*$/)?.[1] ?? NaN);
      if (!Number.isInteger(seq) || seq <= 0)
        seq = Number(query(`select max(w.Wafer_Sequence) s from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = 'CUSTOMER X' and l.Lot_ID = ${lit(lot)} and l.Program_Name = 'PREBAKE' and w.Wafer_ID = ${lit(waferId)}`)[0]?.s ?? NaN);
      expect(Number.isInteger(seq) && seq > 0, `Upload Service loaded wafer ${waferId}; output: ${out.slice(-300)}`).toBe(true);
      seqs.push(seq);
      const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
      list.push({ at: new Date().toISOString(), lot, newWafer: waferId, waferSequence: seq });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(list, null, 1));
    }
    scenarioState.set('rtSeqs', seqs);
  });
When('the SPC API has stored one SBL point and one SYL point for each uploaded wafer', async ({ scenarioState }) => {
  const r = rule(String(scenarioState.get('chartRule')));
  const seqs = scenarioState.get('rtSeqs') as number[];
  const stored = (): number => Number(query(`select count(*) n from V_BI_SBLSYL where ALARM_INFO = ${lit(r.Rule_Name)} and YW_WAFER_SEQ in (${seqs.join(',')})`)[0]?.n);
  await expect.poll(stored, { timeout: 10 * 60_000, intervals: [10_000] }).toBe(seqs.length * 2);
});
Then('without a reload, the "Wafer Count" of both open charts has grown by {int}', async ({ scenarioState }, grown: number) => {
  const pages = scenarioState.get('rtPages') as Page[];
  const before = scenarioState.get('rtCounts') as number[];
  for (let i = 0; i < pages.length; i++) {
    await expect.poll(() => waferCount(pages[i]!), { timeout: 3 * 60_000, intervals: [10_000], message: `open chart ${i + 1} refreshed by itself` }).toBe(before[i]! + grown);
  }
});
Then(/^each new (SBL|SYL) point equals that wafer's percentage of (?:fail|pass) bins? .+ among all its unique dies, computed from the die table$/, async ({ scenarioState }, chart: string) => {
  const r = rule(String(scenarioState.get('chartRule')));
  // every point, the new ones included, must carry the die-table value
  const m = checkPoints(r, chart as 'SBL' | 'SYL').mismatches.filter((x) => x.what.includes('value'));
  expect(m, show(m)).toEqual([]);
});
Then('each new point carries the SBL1\\/SBL2 \\(SYL1\\/SYL2) limits of the current sample, and is marked failing exactly when it is beyond them', async ({ scenarioState }) => {
  const r = rule(String(scenarioState.get('chartRule')));
  const m = [...checkRollingLimits(r, 'SBL'), ...checkRollingLimits(r, 'SYL'), ...checkPoints(r, 'SBL').mismatches, ...checkPoints(r, 'SYL').mismatches].filter((x) => !x.what.includes('value'));
  expect(m, show(m)).toEqual([]);
});
Then('the "SBL1 Failure Occurrences" and "SYL2 Failure Occurrences" shown after "Refresh Charts" equal the failing points counted by the oracle', async ({ scenarioState }) => {
  const pages = scenarioState.get('rtPages') as Page[];
  const r = rule(String(scenarioState.get('chartRule')));
  for (const [i, chart] of [[0, 'SBL'], [1, 'SYL']] as const) {
    const c = new SblSylChartPage(pages[i]!);
    await c.refreshCharts();
    const h = await c.header();
    const o = checkPoints(r, chart);
    expect([h.occ1, h.occ2], `${chart} failure occurrences`).toEqual([o.occ1, o.occ2]);
  }
});
Then('the chart of {string} shows the same "Wafer Count"', async ({ page, scenarioState }, name: string) => {
  const t = templateIds(name);
  await page.locator(`#ChartPanel_${t.SBL}`).waitFor({ state: 'visible', timeout: 120_000 });
  await page.waitForTimeout(10_000);
  const panelText = await page.locator(`#ChartPanel_${t.SBL}`).innerText();
  const n = Number(panelText.match(/Wafer Count:\s*(\d+)/)?.[1]);
  const before = scenarioState.get('rtCounts') as number[];
  expect(n).toBe(before[0]! + (scenarioState.get('rtSeqs') as number[]).length);
});
When('the user opens the "SBL\\/SYL Dashboard", selects Devices {string}, a From Date before the wafers\' test date and clicks "Search"', async ({ page }, device: string) => {
  const d = new SblSylDashboardPage(page);
  await d.open();
  const first = query(`select convert(varchar(10), min(w.Wafer_Start_Time), 101) d from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Part_Type = ${lit(device)}`)[0]?.d;
  await d.criteria([device], String(first ?? '01/01/2022'));
  await d.search();
});
Then('the "SBL\\/SYL Status by Device" row of {string} counts {int} more wafers in "No. of Wafers\\/Screens" than before the upload', async ({ page, scenarioState }, name: string, more: number) => {
  const shown = await new SblSylDashboardPage(page).counts(name);
  const o = dashboardCounts(rule(name));
  expect(o.wafers, 'oracle: stored wafers grew by the uploads').toBe(Number(scenarioState.get('rtDashboardBefore')) + more);
  expect(shown.wafers, 'dashboard No. of Wafers/Screens').toBe(o.wafers);
});

// Realtime SBL/SYL menu item (the generic menu step in common.steps.ts covers the other three items)
When('the user opens "Closed Loop Monitoring" > "SBL\\/SYL" > "Realtime SBL\\/SYL"', async ({ page, scenarioState }) => {
  await new SblSylChartPage(page).openRealtime();
  scenarioState.set('chartPage', page);
});
Then('the "Realtime SBL\\/SYL Charts" window is opened', async ({ page }) => {
  await expect(page.getByText('Realtime SBL/SYL Charts').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#btn-refresh-charts')).toBeVisible();
});
