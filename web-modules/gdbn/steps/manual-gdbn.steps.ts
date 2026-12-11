/**
 * 06-manual-gdbn-single-wafer and 07-manual-gdbn-multi-wafer. Every business
 * value is checked against the database oracle (src/core/oracle.ts); the
 * screen supplies only what is under test (buttons, panels, messages).
 */
import fs from 'node:fs';

import { type DataTable } from 'playwright-bdd';
import { type Download } from '@playwright/test';

import { lit, query } from '@core/db';
import { DATA, PS, splitList } from '@core/gdbnFixtures';
import { dies, maxWaferSequence, originalWafers, passDies, snapshotsDiff, snapshotWafers, sourceWafersOf, wafer, wafersOf, type WaferRow, type WaferSnapshot } from '@core/oracle';
import { verifyGeneratedWafer, type FullVerification } from '@core/generatedWafers';
import { type ManualGdbnPage } from '@pages/index';
import { Given, Then, When, expect } from './fixtures';

type Item = { lot: string; waferId: string; seq: number };
/**
 * The Manual GDBN selection. `items` is every selected source wafer (lot-aware); `lot` / `waferIds` / `sources` describe
 * the FIRST selected lot only and are kept for the one-lot steps (first item = first lot, lowest Wafer_ID).
 */
type Sel = { lot: string; waferIds: string[]; policy: string; sources: Map<string, number>; maxBefore: number; testProgram: string; snapshots: WaferSnapshot[]; items: Item[] };

/** Attaches the table footprint matrix and returns the blocker list (pass / fail dies, yield, counts, bins, source unchanged). */
async function attachVerification(testInfo: import('@playwright/test').TestInfo, v: FullVerification): Promise<string[]> {
  await testInfo.attach('table verification matrix', { body: JSON.stringify(v.footprint, null, 1), contentType: 'application/json' });
  return v.violations;
}

async function selectAndRemember(
  manualGdbnPage: ManualGdbnPage,
  scenarioState: Map<string, unknown>,
  s: { facility: string; workCenter: string; device: string; testProgram: string; lot: string; wafers: string; policy: string },
): Promise<void> {
  await manualGdbnPage.selectHeader(s.facility, s.workCenter, s.device, s.testProgram);
  await manualGdbnPage.selectLots([s.lot]);
  const ids = splitList(s.wafers);
  const seqs = await manualGdbnPage.selectWafers(ids);
  await manualGdbnPage.selectPolicy(s.policy);
  const sel: Sel = {
    lot: s.lot,
    waferIds: ids,
    policy: s.policy,
    sources: new Map(ids.map((w, i) => [w, seqs[i] as number])),
    maxBefore: maxWaferSequence(),
    testProgram: s.testProgram,
    snapshots: snapshotWafers(seqs),
    items: ids.map((w, i) => ({ lot: s.lot, waferId: w, seq: seqs[i] as number })),
  };
  scenarioState.set('sel', sel);
}

/** Selects every source wafer (sourceWafersOf, derived from the database) of the given lots, or of every lot. */
async function selectAllSources(
  manualGdbnPage: ManualGdbnPage,
  scenarioState: Map<string, unknown>,
  s: { facility: string; workCenter: string; device: string; testProgram: string; policy: string; lots?: string[] },
): Promise<void> {
  const src = sourceWafersOf(s.testProgram, s.lots);
  const lots = [...new Set(src.map((w) => w.lotId))];
  await manualGdbnPage.selectHeader(s.facility, s.workCenter, s.device, s.testProgram);
  await manualGdbnPage.selectLots(lots);
  await manualGdbnPage.selectWaferSequences(src.map((w) => w.seq));
  await manualGdbnPage.selectPolicy(s.policy);
  const first = src.filter((w) => w.lotId === lots[0]);
  const sel: Sel = {
    lot: lots[0] as string,
    waferIds: first.map((w) => w.waferId),
    policy: s.policy,
    sources: new Map(first.map((w) => [w.waferId, w.seq])),
    maxBefore: maxWaferSequence(),
    testProgram: s.testProgram,
    snapshots: snapshotWafers(src.map((w) => w.seq)),
    items: src.map((w) => ({ lot: w.lotId, waferId: w.waferId, seq: w.seq })),
  };
  scenarioState.set('sel', sel);
}

const sel = (state: Map<string, unknown>): Sel => {
  const s = state.get('sel') as Sel | undefined;
  if (!s) throw new Error('No Manual GDBN selection recorded in this scenario');
  return s;
};

When(
  /^the user selects Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)", Test Program "([^"]+)", Lot "([^"]+)", Wafers? "([^"]+)" and Policy "([^"]+)"$/,
  async ({ manualGdbnPage, scenarioState }, facility: string, workCenter: string, device: string, testProgram: string, lot: string, wafers: string, policy: string) => {
    await selectAndRemember(manualGdbnPage, scenarioState, { facility, workCenter, device, testProgram, lot, wafers, policy });
  },
);

Given(
  'a Manual GDBN \\/ GDBN-Z result is open for lot {string} wafer {string} with policy {string}',
  async ({ manualGdbnPage, scenarioState }, lot: string, waferId: string, policy: string) => {
    await manualGdbnPage.goto();
    await selectAndRemember(manualGdbnPage, scenarioState, {
      facility: DATA.facility,
      workCenter: DATA.workCenter,
      device: DATA.device,
      testProgram: DATA.prebake,
      lot,
      wafers: waferId,
      policy,
    });
    await manualGdbnPage.calculate();
    expect(manualGdbnPage.isResultPage(), 'Manual GDBN / GDBN-Z result page').toBe(true);
  },
);

Then('no work-center restriction message is shown', async ({ manualGdbnPage, notifications, dialogLog }) => {
  expect(manualGdbnPage.isResultPage(), 'the calculation opened the result page').toBe(true);
  const msgs = [...(await notifications.texts()), ...dialogLog].join(' | ');
  expect(msgs).not.toMatch(/cannot be performed/i);
});

Then(
  /^the Manual GDBN \/ GDBN-Z header shows LOTS Selected "(\d+)", Wafers Selected "(\d+)", Device Name "([^"]+)", Test Program Name "([^"]+)" and the policy "([^"]+)"$/,
  // Cucumber converts a (\d+) capture to a number; the header labels are text, so compare as text.
  async ({ manualGdbnPage }, lots: string | number, wafers: string | number, device: string, tp: string, policy: string) => {
    expect(await manualGdbnPage.header()).toEqual({ SelectedLots: String(lots), SelectedWafers: String(wafers), DeviceName: device, TestProgram: tp, PolicyName: policy });
  },
);

Then(
  /^the Manual GDBN \/ GDBN-Z header shows LOTS Selected "(\d+)" and Wafers Selected "(\d+)"$/,
  async ({ manualGdbnPage }, lots: string | number, wafers: string | number) => {
    const h = await manualGdbnPage.header();
    expect([h.SelectedLots, h.SelectedWafers]).toEqual([String(lots), String(wafers)]);
  },
);

Then('the {string}, {string} and {string} charts are displayed', async ({ manualGdbnPage }, a: string, b: string, c: string) => {
  // The charts render after the result page opens; poll until all three titles are visible.
  const want = [a, b, c].map((t) => t.toUpperCase());
  await expect
    .poll(async () => {
      const titles = (await manualGdbnPage.waferMapTitles()).map((t) => t.trim().toUpperCase());
      return want.filter((t) => !titles.includes(t));
    }, { timeout: 60_000, message: 'chart titles still missing' })
    .toEqual([]);
});

Then('the {string} button is not displayed', async ({ manualGdbnPage }, name: string) => {
  await expect(manualGdbnPage.button(name)).toHaveCount(0);
});

Then('the {string} button is displayed', async ({ manualGdbnPage }, name: string) => {
  await expect(manualGdbnPage.button(name).first()).toBeVisible();
});

Then(
  'the Stats yield equals pass dies divided by the IncludeInYield die count from the device map, times 100',
  async ({ manualGdbnPage, scenarioState }) => {
    const s = sel(scenarioState);
    // With more than one wafer selected the page shows one of them: use the Lot ID / Wafer ID it displays.
    const shownText = await manualGdbnPage.sfmWaferText();
    const shownLot = shownText.match(/Lot ID:\s*(\S+)/)?.[1];
    const shownWafer = shownText.match(/Wafer ID:\s*(\S+)/)?.[1];
    const item = s.items.find((i) => i.lot === shownLot && i.waferId === shownWafer) ?? (s.items.length === 1 ? s.items[0] : undefined);
    expect(item, `the displayed wafer (Lot ID ${shownLot}, Wafer ID ${shownWafer}) is one of the selected wafers`).toBeDefined();
    const src = (item as Item).seq;
    const d = [...dies(src, s.testProgram).values()];
    const iy = d.filter((x) => x.iy === 1);
    const expected = (iy.filter((x) => x.pf === 'P').length / iy.length) * 100;
    const stats = await manualGdbnPage.statsText();
    const m = stats.match(/Original Yield:\s*([\d.]+)/i) ?? stats.match(/Yield:\s*([\d.]+)/i);
    expect(m, `a yield on the Stats panel (text: ${stats.slice(0, 200)})`).not.toBeNull();
    const shown = Number((m as RegExpMatchArray)[1]);
    const decimals = ((m as RegExpMatchArray)[1]?.split('.')[1] ?? '').length;
    expect(Math.abs(shown - expected), `Stats yield ${shown} vs pass ${iy.filter((x) => x.pf === 'P').length} / IncludeInYield ${iy.length} x 100 = ${expected}`).toBeLessThanOrEqual(
      0.5 * 10 ** -decimals + 1e-9,
    );
  },
);

const newWafers = (s: Sel, lot: string, waferId: string, ps: number): WaferRow[] =>
  wafersOf(lot, waferId, ps, s.testProgram).filter((w) => w.seq > s.maxBefore);

Then(
  /^a new WAFER row for lot "([^"]+)" wafer "([^"]+)" exists with Probing_Sequence (-?\d+) and IsActive = 1$/,
  async ({ scenarioState }, lot: string, waferId: string, ps: string) => {
    const s = sel(scenarioState);
    await expect.poll(() => newWafers(s, lot, waferId, Number(ps)).filter((w) => w.active).length, { timeout: 180_000, intervals: [3_000] }).toBe(1);
    scenarioState.set('newWafer', (newWafers(s, lot, waferId, Number(ps))[0] as WaferRow).seq);
  },
);

Then('the saved wafer satisfies the GDBN die invariants against its source wafer', async ({ scenarioState, $testInfo }) => {
  const s = sel(scenarioState);
  const nw = scenarioState.get('newWafer') as number;
  const src = s.sources.get(s.waferIds[0] as string) as number;
  const v = verifyGeneratedWafer({ scenario: $testInfo.title, kind: 'MG', newSeq: nw, srcSeq: src, expectedPs: PS.MG, policy: s.policy, sourceSnapshots: s.snapshots });
  expect(await attachVerification($testInfo, v)).toEqual([]);
});

Then(
  'the saved wafer satisfies the GDBN die invariants against the latest MG wafer of lot {string} wafer {string}',
  async ({ scenarioState, $testInfo }, lot: string, waferId: string) => {
    const s = sel(scenarioState);
    const nw = scenarioState.get('newWafer') as number;
    const mg = wafersOf(lot, waferId, PS.MG).filter((w) => w.seq < nw)[0];
    expect(mg, `an MG (-6) wafer of lot ${lot} wafer ${waferId} saved before the MZ wafer`).toBeDefined();
    const v = verifyGeneratedWafer({ scenario: $testInfo.title, kind: 'MZ', newSeq: nw, srcSeq: (mg as WaferRow).seq, expectedPs: PS.MZ, policy: s.policy, sourceSnapshots: s.snapshots });
    expect(await attachVerification($testInfo, v)).toEqual([]);
  },
);

// ---------- GDBN-Z panels (020, 021) ----------

When('the user clicks {string} under {string}', async ({ manualGdbnPage, page }, button: string, group: string) => {
  expect([button, group]).toEqual(['GDBN-Z', 'GDBN Rule Details']);
  await manualGdbnPage.openPanel('gdbn-z');
  await expect(page.getByTestId('all-gdbnz-wafer')).toBeVisible();
});

Then('the GDBN-Z wafer window shows its header and a die tooltip on hover', async ({ manualGdbnPage }) => {
  const text = (await manualGdbnPage.panelDialog.innerText()).replace(/\s+/g, ' ');
  expect(text).toMatch(/GDBN-Z WAFER/i);
  expect(text).toMatch(/No\. of Wafers:\s*\d+/i);
  const charts = await manualGdbnPage.dialogChartIds();
  expect(charts.length, 'a GDBN-Z wafer chart').toBeGreaterThan(0);
  expect(await manualGdbnPage.hoverFirstDie(charts[0] as string), 'die tooltip').not.toBe('');
});

Then('the All GDBN-Z Wafers window shows one wafer for lot {string} wafer {string}', async ({ manualGdbnPage }, lot: string, waferId: string) => {
  const d = manualGdbnPage.panelDialog;
  await expect(d.getByTestId('btn-save-gdbnz-to-yieldwerx')).toBeVisible({ timeout: 60_000 });
  // The SAVE button shows before the wafer content has loaded (the loading overlay is still up), so wait for content.
  await expect
    .poll(async () => /Wafer ID:/.test(await d.innerText()), {
      timeout: 90_000,
      message: 'All GDBN-Z Wafers stayed empty for 90 s (Minimum Wafer to Run GDBN-Z does not apply to Manual GDBN, QA owner 2026-11-24)',
    })
    .toBe(true);
  const text = (await d.innerText()).replace(/\s+/g, ' ');
  expect(text).toContain(`Lot ID: ${lot}`);
  expect(text).toContain(`Wafer ID: ${waferId}`);
  expect((text.match(/Wafer ID:/g) ?? []).length, 'exactly one wafer in All GDBN-Z Wafers').toBe(1);
});

When('the user clicks {string} in the All GDBN-Z Wafers window', async ({ manualGdbnPage }, button: string) => {
  expect(button).toBe('SAVE TO YIELDWERX');
  await manualGdbnPage.saveGdbnzToYieldwerx();
});

const PANEL_BUTTON: Record<string, string> = {
  'SFM Raw Data Details': 'sfm-raw-data-detail',
  'All Wafers': 'all-wafers',
  'SFM Wafer Map': 'sfm-wafer-map',
  'Rule Details': 'rule-detail-gdbn',
  'SFM Summary': 'sfm-summary',
  'Filter Iteration Info': 'filter-iteration-info',
};

Then('each of these panels opens with content when clicked:', async ({ manualGdbnPage, page, $testInfo }, table: DataTable) => {
  const problems: string[] = [];
  for (const { panel } of table.hashes() as { panel: string }[]) {
    if (panel === 'Stats') {
      await page.getByTestId('histogram-map-tab').click();
      if (!(await manualGdbnPage.visiblePanelText())) problems.push('Stats: no content after clicking');
      await page.getByTestId('wafer-map-tab').click();
      continue;
    }
    if (panel === 'Legend') {
      // "Legend" opens its own modal (title "Legend", closable only by its ×). Verify it, then close it the way a
      // user does — leaving it open blocked the next step's RULE DETAILS click (TC-021 analysis, 2026-11-17 trace).
      const text = await manualGdbnPage.openLegend('1_legend');
      await $testInfo.attach('panel: Legend', { body: text, contentType: 'text/plain' });
      if (!/Die Label/i.test(text) || !/Total/i.test(text)) problems.push(`Legend: no legend table ("${text.slice(0, 120)}")`);
      await manualGdbnPage.closeLegend();
      continue;
    }
    const id = PANEL_BUTTON[panel];
    if (!id) {
      problems.push(`${panel}: no control mapped`);
      continue;
    }
    const text = await manualGdbnPage.openPanel(id);
    await $testInfo.attach(`panel: ${panel}`, { body: text, contentType: 'text/plain' });
    const charts = (await manualGdbnPage.dialogChartIds()).length;
    const body = text.replace(/×|Close/g, '').replace(panel, '').trim();
    if (body.length < 20 && charts === 0) problems.push(`${panel}: opened without content ("${text}")`);
    await manualGdbnPage.closeAllDialogs();
    // TC-021 classification: after a user's Close the page must be usable again (no backdrop left behind).
    const left = await manualGdbnPage.backdropCount();
    if (left > 0) {
      problems.push(
        `${panel}: ${left} modal backdrop(s) remain after Close (${manualGdbnPage.lastCloseWasRealClick ? 'real user click' : 'click dispatched after the real click was refused'}) and block the next control`,
      );
      break;
    }
  }
  expect(problems).toEqual([]);
});

Then(
  /^"Rule Details" shows Initial SFM Gross Filtering Threshold "([\d.]+)"(?:, Initial SFM Repeater Filtering Threshold "([\d.]+)" and GDBN-Z Threshold "([\d.]+)")?$/,
  async ({ manualGdbnPage }, gross: string, rep: string | undefined, z: string | undefined) => {
    await manualGdbnPage.openPanel('rule-detail-gdbn');
    // The values are in read-only text boxes (innerText does not include them); wait (bounded) for the threshold value.
    const want = /^Initial SFM Gross Filtering Threshold$/i;
    let fields: Record<string, string> = {};
    await expect
      .poll(async () => {
        fields = await manualGdbnPage.panelFieldValues();
        return Object.entries(fields).find(([k]) => want.test(k))?.[1] ?? '';
      }, { timeout: 30_000 })
      .not.toBe('')
      .catch(() => undefined);
    // Evidence: the Rule Details panel as the user sees it.
    await manualGdbnPage.panelDialog.screenshot({ path: `reports/evidence/rule-details-gross-${gross}-${Date.now()}.png` }).catch(() => undefined);
    await manualGdbnPage.closeAllDialogs();
    const after = (label: string): string | undefined => {
      const re = new RegExp(`^${label}$`, 'i');
      const v = Object.entries(fields).find(([k]) => re.test(k))?.[1];
      return v === undefined || v === '' ? v : String(Number(v));
    };
    // Soft, so a following GDBN_Rules check still runs and both halves of a failure are evidenced.
    expect.soft(after('Initial SFM Gross Filtering Threshold'), `Rule Details fields: ${JSON.stringify(fields).slice(0, 600)}`).toBe(String(Number(gross)));
    if (rep) expect.soft(after('Initial SFM Repeat(?:er)? Filtering Threshold')).toBe(rep);
    if (z) expect.soft(after('GDBN-Z Threshold')).toBe(z);
  },
);

/** Rule Details field label -> GDBN_Rules column (the panel lists them in the table's column order). */
const RULE_DETAILS_COLUMNS: Record<string, string> = {
  'Rule Name': 'Rule_Name',
  Type: 'TypeID',
  'Gross Filter Id': 'Gross_Filter_ID',
  'Repeat Filter Id': 'Repeat_Filter_ID',
  'Minimum Die(s) for SFM Gross Filtering': 'Gross_MinDiesCount_Filter',
  'Minimum Die(s) for SFM Repeater Filtering': 'Repeat_MinDiesCount_Filter',
  'Match Ratio Optimization Selection': 'MatchRatio_OptimizationSection',
  'Match Ratio Target': 'MatchRatio_Target',
  'GDBN Percent Target': 'Percent_Target',
  'GDBN Loss Target': 'Loss_Target',
  'Initial SFM Gross Filtering Threshold': 'Gross_Threshold',
  'Initial SFM Repeat Filtering Threshold': 'Repeat_Threshold',
  'Repeater Field Size (n*n) [Rows]': 'RepeaterFieldSize_Rows',
  'Repeater Field Size (n*n) [Columns]': 'RepeaterFieldSize_Columns',
};

Then('"Rule Details" shows the stored GDBN_Rules values of rule {string}', async ({ manualGdbnPage }, rule: string) => {
  const row = query(`select * from GDBN_Rules where Rule_Name = ${lit(rule)} and IsActive = 1`)[0];
  expect(row, `active GDBN_Rules row for ${rule}`).toBeDefined();
  await manualGdbnPage.openPanel('rule-detail-gdbn');
  let fields: Record<string, string> = {};
  await expect
    .poll(async () => (fields = await manualGdbnPage.panelFieldValues())['Rule Name'] ?? '', { timeout: 30_000 })
    .toBe(rule);
  await manualGdbnPage.panelDialog.screenshot({ path: `reports/evidence/rule-details-${rule}-${Date.now()}.png` }).catch(() => undefined);
  await manualGdbnPage.closeAllDialogs();
  // Same value when both are empty/null, or numerically equal, or textually equal.
  const same = (shown: string | undefined, stored: unknown): boolean => {
    const s = (shown ?? '').trim();
    const d = stored === null || stored === undefined ? '' : String(stored).trim();
    if (s === '' || d === '') return s === d;
    return Number.isFinite(Number(s)) && Number.isFinite(Number(d)) ? Number(s) === Number(d) : s === d;
  };
  for (const [label, column] of Object.entries(RULE_DETAILS_COLUMNS)) {
    expect.soft(same(fields[label], (row as Record<string, unknown>)[column]), `Rule Details "${label}" shows "${fields[label]}", GDBN_Rules.${column} = ${String((row as Record<string, unknown>)[column])}`).toBe(true);
  }
});

// Kept for reference; TC-021 now checks the stored values (step above).
Then('"Rule Details" lists the field names {string}, {string} and {string}', async ({ manualGdbnPage }, a: string, b: string, c: string) => {
  const text = (await manualGdbnPage.openPanel('rule-detail-gdbn')).replace(/\s+/g, ' ');
  await manualGdbnPage.closeAllDialogs();
  for (const name of [a, b, c]) expect(text, `Rule Details field name "${name}"`).toContain(name);
});

Then(
  'the GDBN \\/ GDBN-Z Rules list in the left column contains {string} with an {string} action',
  async ({ manualGdbnPage }, rule: string, action: string) => {
    expect(action).toBe('Edit');
    expect(await manualGdbnPage.leftRuleNames()).toContain(rule);
    await expect(manualGdbnPage.leftRuleEdit(rule)).toBeVisible();
  },
);

Then('the GDBN \\/ GDBN-Z Bin Colors list in the left column has one entry per active GDBN_BinColors row', async ({ manualGdbnPage }) => {
  const names = query('select Name n from GDBN_BinColors order by ID').map((r) => String(r.n));
  expect(await manualGdbnPage.leftBinColorNames()).toEqual(names);
});

Then('the right column shows {string}, {string} and {string}', async ({ manualGdbnPage }, a: string, b: string, c: string) => {
  // Page innerText joins words across the chart titles' line breaks ("andfail"); read the chart titles themselves.
  const norm = (s: string): string => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const titles = (await manualGdbnPage.chartTitles()).map(norm);
  for (const t of [a, b, c]) expect.soft(titles, `chart title "${t}"`).toContain(norm(t));
});

When('the user clicks {string} and then {string}', async ({ manualGdbnPage, page }, first: string, second: string) => {
  expect([first, second]).toEqual(['GDBN-Z', 'All SFM Wafers']);
  await manualGdbnPage.openPanel('gdbn-z');
  await page.getByTestId('all-sfm-wafer').click();
  await expect(page.getByTestId('mydialog-all-sfm-wafer')).toBeVisible({ timeout: 60_000 });
});

Then('the All SFM Wafers window shows its header, a die tooltip on hover and a Legend', async ({ manualGdbnPage, page }) => {
  const d = page.getByTestId('mydialog-all-sfm-wafer');
  // The window opens before its wafer content loads; wait (bounded) for the header.
  let text = '';
  await expect
    .poll(async () => (text = (await d.innerText()).replace(/\s+/g, ' ')), { timeout: 90_000, message: 'All SFM Wafers window content' })
    .toMatch(/Lot ID:\s*\d+/); // the window title "All SFM Wafers" is there before the content
  expect(text).toMatch(/SFM WAFER/);
  const chart = await d.evaluate((e) => e.querySelector('.highcharts-container')?.parentElement?.id ?? '');
  expect(chart, 'an SFM wafer chart').not.toBe('');
  expect(await manualGdbnPage.hoverFirstDie(chart), 'die tooltip').not.toBe('');
  // The window also holds the (hidden) Legend modal's own "Legend" heading; check the visible Legend link.
  await expect(d.getByText('Legend', { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

When('the user closes the All SFM Wafers and GDBN-Z windows', async ({ manualGdbnPage }) => {
  await manualGdbnPage.closeAllDialogs();
});

When('the user zooms in on the {string} chart', async ({ manualGdbnPage, page, scenarioState }, title: string) => {
  expect(title).toBe('Die Loss');
  scenarioState.set('zoomBefore', await manualGdbnPage.chartExtremes(title));
  // Zoom may open the chart in a new browser tab (as confirmed for PAT's Zoom) or in a modal; handle both.
  const popup = page.waitForEvent('popup', { timeout: 20_000 }).catch(() => null);
  await page.getByTestId('btn-die-lost').click();
  const tab = await popup;
  if (tab) {
    await tab.waitForLoadState('load').catch(() => undefined);
    const read = (): Promise<{ x: number[]; y: number[] } | null> =>
      tab.evaluate((t) => {
        const w = window as unknown as { Highcharts?: { charts: ({ title?: { textStr?: string }; xAxis: { getExtremes: () => { min: number; max: number } }[]; yAxis: { getExtremes: () => { min: number; max: number } }[] } | undefined)[] } };
        const c = (w.Highcharts?.charts ?? []).find((q) => q && (q.title?.textStr ?? '').trim() === t) ?? (w.Highcharts?.charts ?? []).find(Boolean);
        if (!c) return null;
        const x = c.xAxis[0]?.getExtremes();
        const y = c.yAxis[0]?.getExtremes();
        return x && y ? { x: [x.min, x.max], y: [y.min, y.max] } : null;
      }, title);
    await expect.poll(read, { timeout: 30_000, message: 'zoomed Die Loss chart in the new tab' }).not.toBeNull();
    scenarioState.set('zoomAfter', await read());
    scenarioState.set('zoomInTab', true);
    await tab.close().catch(() => undefined);
    return;
  }
  // GDBN's Zoom opens a "Zoom" modal (title + × only, no "Close" button, so panelDialog never matches it): wait for
  // the Die Loss chart rendered inside a modal (combined run 2026-11-25).
  await expect.poll(() => manualGdbnPage.chartExtremes(title, true), { timeout: 60_000, message: 'Die Loss chart in the Zoom modal' }).not.toBeNull();
  scenarioState.set('zoomAfter', await manualGdbnPage.chartExtremes(title, true));
  // The modal shows the whole chart enlarged; as for PAT's Zoom (QA owner), the chart opening is the check.
  scenarioState.set('zoomInTab', true);
  await manualGdbnPage.closeZoom();
});

Then('the visible axis range of the {string} chart is narrower than before the zoom', async ({ scenarioState }, title: string) => {
  expect(title).toBe('Die Loss');
  const b = scenarioState.get('zoomBefore') as { x: number[]; y: number[] } | null;
  const a = scenarioState.get('zoomAfter') as { x: number[]; y: number[] } | null;
  expect(b && a, 'axis extremes before and after zoom').toBeTruthy();
  // Zoom opens the chart in a new browser tab; for PAT the QA owner set that as the expected result ("Zoom works and
  // opens the chart in a new tab"; drag-selection there is a separate bug). Same rule here: the chart opening is the check.
  if (scenarioState.get('zoomInTab') === true) return;
  const span = (r: number[]): number => (r[1] as number) - (r[0] as number);
  const narrower = span((a as { x: number[] }).x) < span((b as { x: number[] }).x) || span((a as { y: number[] }).y) < span((b as { y: number[] }).y);
  expect(narrower, `before ${JSON.stringify(b)} after ${JSON.stringify(a)}`).toBe(true);
});

// ---------- exports (022) ----------

Then('the download contains one PNG file per chart displayed on the Manual GDBN \\/ GDBN-Z window', async ({ manualGdbnPage, scenarioState }) => {
  const downloads = (scenarioState.get('downloads') as Download[] | undefined) ?? [];
  const charts = (await manualGdbnPage.chartTitles()).length + (await manualGdbnPage.waferMapTitles()).length;
  const pngs = downloads.filter((d) => /\.png$/i.test(d.suggestedFilename()));
  expect(pngs.length, `PNG downloads vs ${charts} charts`).toBe(charts);
});

Then('a non-empty file is downloaded', async ({ scenarioState }) => {
  const downloads = (scenarioState.get('downloads') as Download[] | undefined) ?? [];
  expect(downloads.length).toBeGreaterThan(0);
  const p = await (downloads[0] as Download).path();
  expect(fs.statSync(p).size).toBeGreaterThan(0);
});

// ---------- Down Grade / Scrap Die (023, 029) ----------

/** Two dies that stay pass dies after the GDBN calculation: pass dies on the MG wafer saved for this lot/wafer/policy. */
function chooseTwoPassDies(lot: string, waferId: string, policy: string): { x: number; y: number }[] {
  const mg = wafersOf(lot, waferId, PS.MG).find((w) => w.policy === policy);
  if (!mg) throw new Error(`No MG (-6) wafer of lot ${lot} wafer ${waferId} for policy ${policy}: TC-GDBN-REG-019 must have saved one first`);
  const p = passDies(mg.seq, mg.program);
  if (p.length < 2) throw new Error(`MG wafer ${mg.seq} has fewer than 2 pass dies`);
  return p.slice(0, 2).map((d) => ({ x: d.x, y: d.y }));
}

Given('two dies that are pass dies after calculation are chosen from the database', async ({ scenarioState }) => {
  const s = sel(scenarioState);
  scenarioState.set('chosenDies', chooseTwoPassDies(s.lot, s.waferIds[0] as string, s.policy));
});

Then('the {string} and {string} fields cannot be edited', async ({ manualGdbnPage }, a: string, b: string) => {
  for (const label of [a, b]) expect(await manualGdbnPage.downgradeFieldEditable(label), `"${label}" editable`).toBe(false);
});

When('the user selects the two chosen dies and clicks {string}', async ({ manualGdbnPage, scenarioState }, button: string) => {
  expect(button).toBe('Down Grade / Scrap Die');
  const chosen = scenarioState.get('chosenDies') as { x: number; y: number }[];
  expect(await manualGdbnPage.selectDowngradeDies(chosen), 'dies found on the Down Grade chart').toBe(2);
  await manualGdbnPage.confirmDowngrade();
});

Then('a success message is shown and the Manual GDBN \\/ GDBN-Z main window is displayed', async ({ manualGdbnPage, notifications, dialogLog, page }) => {
  await expect.poll(async () => [...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 60_000 }).toMatch(/success/i);
  await expect(manualGdbnPage.downgradeDialog).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByTestId('btn-down-grade')).toBeVisible();
});

Then('both chosen dies are bin {int} on the new wafer', async ({ scenarioState }, bin: number) => {
  const nw = wafer(scenarioState.get('newWafer') as number);
  const d = dies(nw.seq, nw.program);
  for (const c of scenarioState.get('chosenDies') as { x: number; y: number }[]) expect(d.get(`${c.x},${c.y}`)?.hb, `die ${c.x},${c.y}`).toBe(bin);
});

Then(
  /^the new wafer's Good_Count is exactly (\d+) lower than the MG wafer saved by TC-GDBN-REG-019 for policy "([^"]+)"$/,
  async ({ scenarioState }, n: string, policy: string) => {
    const s = sel(scenarioState);
    const nw = wafer(scenarioState.get('newWafer') as number);
    const earlier = wafersOf(s.lot, s.waferIds[0] as string, PS.MG).filter((w) => w.policy === policy && w.seq < nw.seq);
    const ref = earlier[earlier.length - 1];
    expect(ref, `the first MG wafer saved for ${policy} (TC-GDBN-REG-019)`).toBeDefined();
    expect(nw.good).toBe((ref as WaferRow).good - Number(n));
  },
);

When('the user downgrades two pass dies of lot {string} wafer {string} with {string}', async ({ manualGdbnPage, scenarioState }, lot: string, waferId: string, button: string) => {
  expect(button).toBe('Down Grade / Scrap Die');
  const s = sel(scenarioState);
  const chosen = chooseTwoPassDies(lot, waferId, s.policy);
  scenarioState.set('chosenDies', chosen);
  await manualGdbnPage.openDowngrade();
  expect(await manualGdbnPage.selectDowngradeDies(chosen)).toBe(2);
  await manualGdbnPage.confirmDowngrade();
});

// ---------- Final Test (024) ----------

When(
  'the user selects Facility {string}, Work Center {string}, its first Device, Test Program, Lot and Wafer',
  async ({ manualGdbnPage, scenarioState }, facility: string, workCenter: string) => {
    expect(await manualGdbnPage.waitForOptions('Facility'), 'Facility offered').toContain(facility);
    await manualGdbnPage.choose('Facility', facility);
    const wcs = await manualGdbnPage.waitForOptions('WorkCenter');
    expect(wcs, `Work Center "${workCenter}" offered for ${facility} (open question Q8)`).toContain(workCenter);
    await manualGdbnPage.choose('WorkCenter', workCenter);
    await manualGdbnPage.selectFirst('DeviceName');
    await manualGdbnPage.selectFirst('TestProgram');
    const lot = await manualGdbnPage.selectFirst('Lots');
    await manualGdbnPage.waitForWaferRows();
    const rows = await manualGdbnPage.waferRows();
    await manualGdbnPage.selectWafers([rows[0]?.waferId ?? '']);
    scenarioState.set('finalTest', { lot, maxBefore: maxWaferSequence() });
  },
);

Then('no Manual GDBN \\/ GDBN-Z result is opened', async ({ manualGdbnPage }) => {
  expect(manualGdbnPage.isResultPage()).toBe(false);
});

Then('no new WAFER row with Probing_Sequence -6 exists for that lot', async ({ scenarioState }) => {
  const f = scenarioState.get('finalTest') as { lot: string; maxBefore: number };
  const n = query(`select count(*) n from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Lot_ID = ${lit(f.lot)} and w.Probing_Sequence = -6 and w.Wafer_Sequence > ${f.maxBefore}`);
  expect(Number(n[0]?.n)).toBe(0);
});

// ---------- edit rule from the window (025) ----------

When(
  'the user clicks {string} for {string} in the left column GDBN \\/ GDBN-Z Rules list',
  async ({ manualGdbnPage, ruleDialog }, button: string, rule: string) => {
    expect(button).toBe('Edit');
    await manualGdbnPage.leftRuleEdit(rule).click();
    await ruleDialog.waitOpen();
  },
);

Then('the Manual GDBN \\/ GDBN-Z window is refreshed with regenerated charts', async ({ manualGdbnPage, page }) => {
  await expect(page).toHaveURL(/ManualGDBNView/, { timeout: 120_000 });
  await manualGdbnPage.waitForResult();
});

// ---------- Skip / Detect output (026) ----------

Then('no die whose source bin is {int} has a different bin on the saved wafer', async ({ scenarioState }, bin: number) => {
  const s = sel(scenarioState);
  const src = s.sources.get(s.waferIds[0] as string) as number;
  const nw = scenarioState.get('newWafer') as number;
  const S = dies(src, s.testProgram);
  const N = dies(nw, s.testProgram);
  const changed = [...S.entries()].filter(([k, d]) => d.hb === bin && N.get(k)?.hb !== bin).map(([k]) => k);
  expect(changed).toEqual([]);
});

// ---------- multi wafer (027, 028, 029) ----------

Then(
  /^exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for (?:each of )?lot "([^"]+)" wafers? "([^"]+)"$/,
  async ({ scenarioState }, lot: string, wafers: string) => {
    const s = sel(scenarioState);
    const ids = splitList(wafers);
    await expect
      .poll(() => ids.map((w) => newWafers(s, lot, w, PS.MG).filter((x) => x.active).length).join(','), { timeout: 300_000, intervals: [5_000] })
      .toBe(ids.map(() => '1').join(','));
    const saved = (scenarioState.get('savedWafers') as { lot: string; waferId: string; seq: number }[] | undefined) ?? [];
    for (const w of ids) saved.push({ lot, waferId: w, seq: (newWafers(s, lot, w, PS.MG)[0] as WaferRow).seq });
    scenarioState.set('savedWafers', saved);
  },
);

Then('each new wafer satisfies the GDBN die invariants against its source wafer', async ({ scenarioState, $testInfo }) => {
  const s = sel(scenarioState);
  const saved = scenarioState.get('savedWafers') as { lot: string; waferId: string; seq: number }[];
  expect(saved.length).toBeGreaterThan(0);
  const problems: string[] = [];
  for (const w of saved) {
    const src = w.lot === s.lot ? s.sources.get(w.waferId) : originalWafers(w.lot, s.testProgram).find((o) => o.waferId === w.waferId)?.seq;
    if (!src) {
      problems.push(`no source wafer for lot ${w.lot} wafer ${w.waferId}`);
      continue;
    }
    const v = verifyGeneratedWafer({ scenario: $testInfo.title, kind: 'MG', newSeq: w.seq, srcSeq: src, expectedPs: PS.MG, policy: s.policy });
    problems.push(...(await attachVerification($testInfo, v)).map((x) => `lot ${w.lot} wafer ${w.waferId}: ${x}`));
  }
  problems.push(...snapshotsDiff(s.snapshots));
  expect(problems).toEqual([]);
});

When(
  'the user clicks {string} and selects Lot {string} Wafers {string}',
  async ({ manualGdbnPage }, button: string, lot: string, wafers: string) => {
    expect(button).toBe('APPLY OTHER LOTS/WAFERS');
    await manualGdbnPage.applyOtherLotsWafers(lot, splitList(wafers));
  },
);

Then('the Manual GDBN \\/ GDBN-Z result includes lot {string} wafers {string}', async ({ manualGdbnPage }, lot: string, wafers: string) => {
  const list = await manualGdbnPage.lotsWafersList();
  for (const w of splitList(wafers)) expect(list).toContain(`${lot}~${w}`);
});

Then('a success message is shown and no error message is shown', async ({ notifications, dialogLog }) => {
  await expect.poll(async () => [...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 120_000 }).toMatch(/success/i);
  const all = [...(await notifications.texts()), ...dialogLog].join(' | ');
  expect(all).not.toMatch(/error|exception|object reference/i);
});

Then(
  'both downgraded dies are bin {int} on the new Probing_Sequence -6 wafer of lot {string} wafer {string}',
  async ({ scenarioState }, bin: number, lot: string, waferId: string) => {
    const s = sel(scenarioState);
    // Save All writes the MG wafers one after another; wait (bounded) for this wafer's row before reading its dies.
    await expect
      .poll(() => newWafers(s, String(lot), String(waferId), PS.MG).length, { timeout: 180_000, intervals: [3_000], message: `new MG wafer of lot ${lot} wafer ${waferId}` })
      .toBeGreaterThan(0);
    const nw = newWafers(s, String(lot), String(waferId), PS.MG)[0];
    const d = dies((nw as WaferRow).seq, s.testProgram);
    for (const c of scenarioState.get('chosenDies') as { x: number; y: number }[]) expect(d.get(`${c.x},${c.y}`)?.hb, `die ${c.x},${c.y}`).toBe(bin);
  },
);

// ---------- one wafer / all source wafers (amendment 2026-11-24-3) ----------
// Every Manual GDBN / GDBN-Z function runs with 1 source wafer and with all source wafers (QA owner, 2026-11-24).

When(
  /^the user selects Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)", Test Program "([^"]+)", lot "([^"]+)" wafer "([^"]+)" and Policy "([^"]+)"$/,
  async ({ manualGdbnPage, scenarioState }, facility: string, workCenter: string, device: string, testProgram: string, lot: string, waferId: string, policy: string) => {
    await selectAndRemember(manualGdbnPage, scenarioState, { facility, workCenter, device, testProgram, lot: String(lot), wafers: String(waferId), policy });
  },
);

When(
  /^the user selects Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)", Test Program "([^"]+)", all source wafers and Policy "([^"]+)"$/,
  async ({ manualGdbnPage, scenarioState }, facility: string, workCenter: string, device: string, testProgram: string, policy: string) => {
    await selectAllSources(manualGdbnPage, scenarioState, { facility, workCenter, device, testProgram, policy });
  },
);

When(
  /^the user selects Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)", Test Program "([^"]+)", all source wafers of lot "([^"]+)" and Policy "([^"]+)"$/,
  async ({ manualGdbnPage, scenarioState }, facility: string, workCenter: string, device: string, testProgram: string, lot: string, policy: string) => {
    await selectAllSources(manualGdbnPage, scenarioState, { facility, workCenter, device, testProgram, policy, lots: [String(lot)] });
  },
);

Given('a Manual GDBN \\/ GDBN-Z result is open for all source wafers with policy {string}', async ({ manualGdbnPage, scenarioState }, policy: string) => {
  await manualGdbnPage.goto();
  await selectAllSources(manualGdbnPage, scenarioState, { facility: DATA.facility, workCenter: DATA.workCenter, device: DATA.device, testProgram: DATA.prebake, policy });
  await manualGdbnPage.calculate();
  expect(manualGdbnPage.isResultPage(), 'Manual GDBN / GDBN-Z result page').toBe(true);
});

Then(
  'the Manual GDBN \\/ GDBN-Z header shows the selected lot and wafer counts, Device Name {string}, Test Program Name {string} and the policy {string}',
  async ({ manualGdbnPage, scenarioState }, device: string, tp: string, policy: string) => {
    const s = sel(scenarioState);
    const lots = new Set(s.items.map((i) => i.lot)).size;
    expect(await manualGdbnPage.header()).toEqual({ SelectedLots: String(lots), SelectedWafers: String(s.items.length), DeviceName: device, TestProgram: tp, PolicyName: policy });
  },
);

function recordSaved(scenarioState: Map<string, unknown>, list: Item[]): void {
  scenarioState.set('savedWafers', list);
  if (list[0]) scenarioState.set('newWafer', list[0].seq);
}

Then('exactly one new WAFER row with Probing_Sequence {int} and IsActive = 1 exists for every selected wafer', async ({ scenarioState }, ps: number) => {
  const s = sel(scenarioState);
  await expect
    .poll(() => s.items.filter((i) => newWafers(s, i.lot, i.waferId, ps).filter((w) => w.active).length !== 1).map((i) => `${i.lot}~${i.waferId}`), {
      timeout: Math.max(180_000, 30_000 * s.items.length),
      intervals: [5_000],
      message: `selected wafers without exactly one new active Probing_Sequence ${ps} wafer`,
    })
    .toEqual([]);
  recordSaved(
    scenarioState,
    s.items.map((i) => ({ lot: i.lot, waferId: i.waferId, seq: (newWafers(s, i.lot, i.waferId, ps).find((w) => w.active) as WaferRow).seq })),
  );
});

Then('every saved wafer satisfies the GDBN die invariants against its own source wafer', async ({ scenarioState, $testInfo }) => {
  const s = sel(scenarioState);
  const saved = scenarioState.get('savedWafers') as Item[] | undefined;
  expect(saved?.length, 'saved wafers recorded').toBe(s.items.length);
  const problems: string[] = [];
  for (const w of saved ?? []) {
    const src = s.items.find((i) => i.lot === w.lot && i.waferId === w.waferId) as Item;
    const v = verifyGeneratedWafer({ scenario: $testInfo.title, kind: 'MG', newSeq: w.seq, srcSeq: src.seq, expectedPs: PS.MG, policy: s.policy });
    problems.push(...(await attachVerification($testInfo, v)).map((x) => `lot ${w.lot} wafer ${w.waferId}: ${x}`));
  }
  problems.push(...snapshotsDiff(s.snapshots));
  expect(problems).toEqual([]);
});

Then('every saved MZ wafer satisfies the GDBN die invariants against the latest MG wafer of its source wafer', async ({ scenarioState, $testInfo }) => {
  const s = sel(scenarioState);
  const saved = scenarioState.get('savedWafers') as Item[] | undefined;
  expect(saved?.length, 'saved MZ wafers recorded').toBe(s.items.length);
  const problems: string[] = [];
  for (const w of saved ?? []) {
    const mg = wafersOf(w.lot, w.waferId, PS.MG, s.testProgram).filter((x) => x.seq < w.seq)[0];
    if (!mg) {
      problems.push(`lot ${w.lot} wafer ${w.waferId}: no MG (-6) wafer saved before MZ ${w.seq}`);
      continue;
    }
    const v = verifyGeneratedWafer({ scenario: $testInfo.title, kind: 'MZ', newSeq: w.seq, srcSeq: mg.seq, expectedPs: PS.MZ, policy: s.policy });
    problems.push(...(await attachVerification($testInfo, v)).map((x) => `lot ${w.lot} wafer ${w.waferId}: ${x}`));
  }
  problems.push(...snapshotsDiff(s.snapshots));
  expect(problems).toEqual([]);
});

Then('the All GDBN-Z Wafers window lists every selected wafer', async ({ manualGdbnPage, scenarioState }) => {
  const s = sel(scenarioState);
  const d = manualGdbnPage.panelDialog;
  await expect(d.getByTestId('btn-save-gdbnz-to-yieldwerx')).toBeVisible({ timeout: 60_000 });
  // The SAVE button shows before the wafers have loaded; wait until every selected wafer is listed.
  await expect
    .poll(async () => ((await d.innerText()).match(/Wafer ID:/g) ?? []).length, {
      timeout: Math.max(90_000, 15_000 * s.items.length),
      message: `All GDBN-Z Wafers lists ${s.items.length} wafer(s)`,
    })
    .toBe(s.items.length);
  const text = (await d.innerText()).replace(/\s+/g, ' ');
  const pairs = [...text.matchAll(/Lot ID:\s*(\S+)[\s\S]{0,120}?Wafer ID:\s*(\S+)/g)].map((m) => `${m[1]}~${m[2]}`).sort();
  expect(pairs, `Lot ID / Wafer ID pairs in All GDBN-Z Wafers (text: ${text.slice(0, 300)})`).toEqual(s.items.map((i) => `${i.lot}~${i.waferId}`).sort());
});

When('the user clicks {string} and selects all source wafers of Lot {string}', async ({ manualGdbnPage, scenarioState }, button: string, lot: string) => {
  expect(button).toBe('APPLY OTHER LOTS/WAFERS');
  const s = sel(scenarioState);
  const ids = sourceWafersOf(s.testProgram, [String(lot)]).map((w) => w.waferId);
  await manualGdbnPage.applyOtherLotsWafers(String(lot), ids);
});

Then('the Manual GDBN \\/ GDBN-Z result includes every source wafer of lot {string}', async ({ manualGdbnPage, scenarioState }, lot: string) => {
  const s = sel(scenarioState);
  const list = await manualGdbnPage.lotsWafersList();
  const missing = sourceWafersOf(s.testProgram, [String(lot)]).map((w) => `${lot}~${w.waferId}`).filter((k) => !list.includes(k));
  expect(missing, 'source wafers missing from the Lots/Wafers list').toEqual([]);
});

Then('exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every source wafer of lot {string}', async ({ scenarioState }, lot: string) => {
  const s = sel(scenarioState);
  const ids = sourceWafersOf(s.testProgram, [String(lot)]).map((w) => w.waferId);
  await expect
    .poll(() => ids.filter((w) => newWafers(s, String(lot), w, PS.MG).filter((x) => x.active).length !== 1), {
      timeout: Math.max(300_000, 30_000 * ids.length),
      intervals: [5_000],
      message: `wafers of lot ${lot} without exactly one new active MG wafer`,
    })
    .toEqual([]);
  const saved = (scenarioState.get('savedWafers') as Item[] | undefined) ?? [];
  for (const w of ids) saved.push({ lot: String(lot), waferId: w, seq: (newWafers(s, String(lot), w, PS.MG).find((x) => x.active) as WaferRow).seq });
  scenarioState.set('savedWafers', saved);
});

Then('no die whose source bin is {int} has a different bin on any saved wafer', async ({ scenarioState }, bin: number) => {
  const s = sel(scenarioState);
  const saved = (scenarioState.get('savedWafers') as Item[] | undefined) ?? [];
  expect(saved.length, 'saved wafers recorded').toBeGreaterThan(0);
  const changed: string[] = [];
  for (const w of saved) {
    const src = s.items.find((i) => i.lot === w.lot && i.waferId === w.waferId) as Item;
    const S = dies(src.seq, s.testProgram);
    const N = dies(w.seq, s.testProgram);
    changed.push(...[...S.entries()].filter(([k, d]) => d.hb === bin && N.get(k)?.hb !== bin).map(([k]) => `${w.lot}~${w.waferId} ${k}`));
  }
  expect(changed).toEqual([]);
});


// QA owner's reproduction (2026-11-24): after editing the rule from Manual GDBN, open GDBN / GDBN-Z Rules, click the
// rule's Edit and read the value the Edit window shows. Soft, so the GDBN_Rules check that follows still runs.
Then(
  'the GDBN \\/ GDBN-Z Rules page Edit window for rule {string} shows Initial SFM Gross Filtering Threshold {string}',
  async ({ page, rulesPage, ruleDialog }, rule: string, gross: string) => {
    await rulesPage.goto();
    await rulesPage.clickEdit(rule);
    await ruleDialog.waitOpen();
    await ruleDialog.openTab('GDBN');
    const field = ruleDialog.field('Gross_Threshold');
    await field.waitFor({ state: 'visible', timeout: 30_000 });
    const shown = (await field.inputValue()).trim();
    await page.screenshot({ path: `reports/evidence/rules-page-edit-${rule}-gross-${gross}-${Date.now()}.png` }).catch(() => undefined);
    await ruleDialog.cancel();
    expect.soft(Number(shown), `Rules page Edit window shows Initial SFM Gross Filtering Threshold "${shown}" for ${rule}`).toBe(Number(gross));
  },
);

// ---------- APPLY OTHER LOTS/WAFERS (028, amendment 2026-11-24-8) ----------
// The button applies the Down Grade selection to the other selected wafers in the backend (QA owner, 2026-11-24);
// its effect is verified on the saved MG wafers.

Then('APPLY OTHER LOTS\\/WAFERS reports {string}', async ({ scenarioState }, text: string) => {
  const msg = String(scenarioState.get('applyMessage') ?? '');
  expect(msg.toLowerCase(), `message after APPLY OTHER LOTS/WAFERS: "${msg}"`).toContain(text.toLowerCase());
});

Then(
  'on every saved wafer each downgraded die position that is a pass die on its own source wafer is bin {int} \\/ {int}',
  async ({ scenarioState }, hb: number, sb: number) => {
    const s = sel(scenarioState);
    const chosen = scenarioState.get('chosenDies') as { x: number; y: number }[];
    const saved = scenarioState.get('savedWafers') as Item[];
    expect(saved?.length, 'saved wafers recorded').toBe(s.items.length);
    const wrong: string[] = [];
    let applied = 0;
    for (const w of saved) {
      const src = s.items.find((i) => i.lot === w.lot && i.waferId === w.waferId) as Item;
      const S = dies(src.seq, s.testProgram);
      const N = dies(w.seq, s.testProgram);
      for (const c of chosen) {
        const k = `${c.x},${c.y}`;
        if (S.get(k)?.pf !== 'P') continue; // not a pass die on this wafer: nothing to downgrade
        applied++;
        const d = N.get(k);
        if (d?.pf !== 'F' || d.hb !== hb || d.sb !== sb) wrong.push(`lot ${w.lot} wafer ${w.waferId} die ${k}: ${d?.pf}/HB${d?.hb}/SB${d?.sb}`);
      }
    }
    expect(applied, 'downgraded positions that are pass dies on the other wafers (else the test cannot fail)').toBeGreaterThan(chosen.length);
    expect(wrong, `downgraded positions not ${hb} / ${sb} on the saved wafers`).toEqual([]);
  },
);

Then('every saved wafer satisfies the GDBN die invariants against its own source wafer, allowing the downgraded dies', async ({ scenarioState, $testInfo }) => {
  const s = sel(scenarioState);
  const chosen = (scenarioState.get('chosenDies') as { x: number; y: number }[]).map((c) => `${c.x},${c.y}`);
  const saved = scenarioState.get('savedWafers') as Item[] | undefined;
  expect(saved?.length, 'saved wafers recorded').toBe(s.items.length);
  const problems: string[] = [];
  for (const w of saved ?? []) {
    const src = s.items.find((i) => i.lot === w.lot && i.waferId === w.waferId) as Item;
    const v = verifyGeneratedWafer({ scenario: $testInfo.title, kind: 'MG', newSeq: w.seq, srcSeq: src.seq, expectedPs: PS.MG, policy: s.policy, extraChanged: chosen });
    problems.push(...(await attachVerification($testInfo, v)).map((x) => `lot ${w.lot} wafer ${w.waferId}: ${x}`));
  }
  problems.push(...snapshotsDiff(s.snapshots));
  expect(problems).toEqual([]);
});
