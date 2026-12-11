/**
 * Manual PAT — 06-pat-manual-pat (TC-PAT-REG-024..029). Expected die counts,
 * yields and limits come from the independent oracle (src/core/oracle.ts)
 * over prebake_001; nothing expected is read from the screen under test.
 *
 * WAFER SAFETY: SAVE TO YIELDWERX and Down Grade / Scrap Die create MP wafers.
 * Those steps refuse to run when PAT_NO_WAFER_WRITES=1 (set by the
 * non-destructive runner, scripts/run-safe.mjs).
 */
import { type Page } from '@playwright/test';

import { type ManualPatPage } from '@pages/ManualPatPage';
import { ManualPatResultPage, type ResultTab } from '@pages/ManualPatResultPage';
import { one, query } from '@core/db';
import {
  policyRules,
  requireActiveRule,
  round2,
  seedOracle,
  seedWatermark,
  sourceWafer,
  waferBySeq,
  waferOracle,
  type RobustLimits,
  type WaferOracle,
  type WaferRow,
} from '@core/oracle';
import { DATA, MP_WAFER_PS } from '@core/suite';
import { pollFor } from '@core/waits';
import { expect, Given, Then, When } from './fixtures';
import { need, note } from './support';
import { expectBinSummary, expectCounts, expectDieBins } from './verify-generated';

export function assertWaferWritesAllowed(what: string): void {
  if (process.env.PAT_NO_WAFER_WRITES === '1') {
    throw new Error(`${what} creates wafers; blocked because PAT_NO_WAFER_WRITES=1 (non-destructive run)`);
  }
}

async function selectAndRun(manual: ManualPatPage, facility: string, lot: string, wafer: string, policy: string): Promise<void> {
  await manual.ensureOpen();
  await manual.selectFacility(facility);
  await manual.selectTestProgram(DATA.testProgram);
  await manual.selectLot(lot);
  await manual.selectOnlyWafer(wafer);
  await manual.selectPolicy(policy);
  await manual.runPat();
}

const yieldOf = (text: string): number => Number((text.match(/(-?[\d.]+)\s*%/) ?? [])[1]);

// ---------------------------------------------------------------- 024

When('without selecting any field the user clicks "RUN PAT"', async ({ manualPatPage }) => {
  await manualPatPage.clickRunPat();
});

Then('the banner {string} is displayed', async ({ manualPatPage }, text: string) => {
  await expect(manualPatPage.errorBanner).toBeVisible();
  await expect(manualPatPage.errorBanner).toContainText(text);
});

Then('the Wafer Map, Histogram, Trend and Summary tabs are not shown', async ({ page, resultPage }) => {
  await expect(page).toHaveURL(/ManualPatSelectionNew/);
  for (const t of ['Wafer Map', 'Histogram', 'Trend', 'Summary']) {
    await expect(resultPage.tab(t as ResultTab), `${t} tab`).toHaveCount(0);
  }
});

// ---------------------------------------------------------------- 025

/**
 * QA owner decision (2026-11-16): the TC-025 items absent on 4.2.27.22021 (GENERATE ASSEMBLY MAP hidden,
 * LOTS/Wafers/PAT Policy header, "Missing PAT Parameter(s) Information" label, PRINT MAP TO EXPORT) are
 * newer-build functionality. Steps assert what this build shows and record the rest as an annotation.
 */
/** "not present on build <live footer version> (newer-build functionality)" — the build label is read from the page footer. */
async function newerBuild(page: Page): Promise<string> {
  const footer = ((await page.getByText(/^\s*Version\s+\d+\.\d+/).first().textContent().catch(() => '')) ?? '').trim();
  return `not present on build ${footer.replace(/^Version\s+/, '') || '(unknown)'} (newer-build functionality)`;
}

Then(/^the "GENERATE ASSEMBLY MAP" button is not displayed(?: on the Manual PAT page)?$/, async ({ page }) => {
  const visible = page.getByRole('button', { name: 'GENERATE ASSEMBLY MAP', exact: true }).filter({ visible: true });
  if (!(await visible.count())) return;
  // This build shows the button, disabled; hiding it is newer-build behaviour (YWPD-TC-4265).
  await expect(visible.first(), 'GENERATE ASSEMBLY MAP is at least disabled on this build').toBeDisabled();
  note('newer-build', `GENERATE ASSEMBLY MAP hidden: ${await newerBuild(page)}; on this build it is displayed and disabled (${new URL(page.url()).pathname})`);
});

When('the user selects Facility {string}', async ({ manualPatPage, scenarioState }, facility: string) => {
  await manualPatPage.selectFacility(facility);
  scenarioState.set('facility', facility);
});

When('the user selects Work Center {string}, Device {string} and Test Program {string}', async ({ manualPatPage }, wc: string, device: string, tp: string) => {
  const m = manualPatPage;
  // Work Center and Device each offer a single option for CUSTOMER X; Test Program is selected explicitly.
  expect((await m.selectedTexts(m.workCenter))[0], 'Work Center').toBe(wc);
  expect((await m.selectedTexts(m.device))[0], 'Device').toBe(device);
  await m.selectTestProgram(tp);
  expect((await m.selectedTexts(m.testProgram))[0], 'Test Program').toBe(tp);
});

When(/^the user selects Lot "([^"]+)", Wafer "([^"]+)" and Policy "([^"]+)" and clicks "RUN PAT"$/, async ({ manualPatPage, scenarioState }, lot: string, wafer: string, policy: string) => {
  const m = manualPatPage;
  await m.selectLot(lot);
  await m.selectOnlyWafer(wafer);
  await m.selectPolicy(policy);
  await m.runPat();
  scenarioState.set('run', { lot, wafer, policy, facility: scenarioState.get('facility') });
});

Then(
  /^the header shows LOTS Selected "([^"]+)", Wafers Selected "([^"]+)", Device Name "([^"]+)", Test Program Name "([^"]+)" and PAT Policy Name "([^"]+)"$/,
  async ({ page, resultPage, scenarioState }, lots: string, wafers: string, device: string, tp: string, policy: string) => {
    const run = need<{ lot: string; wafer: string }>(scenarioState, 'run');
    // What this build shows: the "Facility/Work Center/Device/Test Program" header line and the result page's Lot/Wafer list.
    const line = await resultPage.headerText('Facility/Work Center/Device/Test Program');
    expect(line, 'Facility/Work Center/Device/Test Program header').toBeDefined();
    expect(line).toContain(`/${device}/${tp}`);
    const lotIds = new Set(await resultPage.wafers.cellLocator('Lot_ID').allInnerTexts());
    const waferRows = await resultPage.wafers.rowCount();
    expect(lotIds.size, 'lots on the result page').toBe(Number(lots));
    expect(waferRows, 'wafers on the result page').toBe(Number(wafers));
    expect([...lotIds].map((x) => x.trim())).toEqual([run.lot]);
    for (const [label, value] of [['LOTS Selected', lots], ['Wafers Selected', wafers], ['Device Name', device], ['Test Program Name', tp], ['PAT Policy Name', policy]] as const) {
      const text = await resultPage.headerText(label);
      if (text === undefined) note('newer-build', `header "${label}": ${await newerBuild(page)}`);
      else expect(text, `header "${label}"`).toContain(value);
    }
  },
);

Then('the label reads exactly {string}', async ({ page }, label: string) => {
  const exact = page.getByText(label, { exact: true }).filter({ visible: true });
  if (await exact.count()) {
    await expect(exact).toHaveCount(1);
    return;
  }
  const older = page.getByText(/Missing PAT Parameter/i).filter({ visible: true });
  expect(await older.count(), 'no older-wording variant of the label is shown either').toBe(0);
  note('newer-build', `label "${label}": ${await newerBuild(page)}`);
});

Then('the "PRINT MAP TO EXPORT" button is disabled', async ({ page }) => {
  const btn = page.getByRole('button', { name: 'PRINT MAP TO EXPORT', exact: true });
  if (await btn.count()) {
    await expect(btn).toBeDisabled();
    return;
  }
  note('newer-build', `PRINT MAP TO EXPORT: ${await newerBuild(page)}`);
});

// ---------------------------------------------------------------- 026 oracle + run

Given(/^the oracle for policy "([^"]+)" on Facility "([^"]+)" lot "([^"]+)" wafer "([^"]+)" is computed from (\w+)$/, async ({ scenarioState }, policy: string, facility: string, lot: string, wafer: string, table: string) => {
  const src = sourceWafer(facility, lot, wafer);
  expect(`${src.Program_Name.toLowerCase()}_001`, 'die table of the source wafer').toBe(table);
  const o = waferOracle(src, policyRules(policy));
  scenarioState.set('oracle', o);
  note('oracle', `${facility}/${lot}/${wafer} seq ${src.Wafer_Sequence}: total ${o.total}, good ${o.originalGood}->${o.good}, PAT fails ${o.fails.length} (lower ${o.lowerFails}, upper ${o.upperFails}), yield ${round2(o.yield)}%, limits ${o.rules.map((r) => `${r.rule} ${r.limits.lo}..${r.limits.hi}`).join('; ')}`);
});

Then('the oracle flags at least one PAT fail', async ({ scenarioState }) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  expect(o.fails.length, 'oracle PAT fails (a run that changes nothing proves nothing)').toBeGreaterThan(0);
});

When(/^the user selects Facility "([^"]+)", Lot "([^"]+)", Wafer "([^"]+)" and Policy "([^"]+)" and clicks "RUN PAT"$/, async ({ manualPatPage, scenarioState }, facility: string, lot: string, wafer: string, policy: string) => {
  await selectAndRun(manualPatPage, facility, lot, wafer, policy);
  scenarioState.set('run', { lot, wafer, policy, facility });
});

Then('the Wafer Map, Histogram, Trend and Summary tabs are displayed', async ({ resultPage }) => {
  for (const t of ['Wafer Map', 'Histogram', 'Trend', 'Summary'] as ResultTab[]) await expect(resultPage.tab(t), `${t} tab`).toBeVisible();
});

Then('"Total Dies" at the top left equals the oracle count of dies with IncludeInYield = 1', async ({ resultPage, scenarioState }) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  await resultPage.openTab('Wafer Map');
  expect(await resultPage.totalDies()).toBe(o.total);
});

async function yieldOnTab(result: ManualPatResultPage, tab: ResultTab): Promise<number | undefined> {
  await result.openTab(tab);
  if (tab === 'Wafer Map') {
    await result.waitForWaferMapYields();
    return yieldOf((await result.postPatYieldLabel.textContent()) ?? '');
  }
  if (tab === 'Summary') {
    const rows = await result.summaryPassPercent();
    const total = rows.find((r) => /^Total\b/.test(r) || /\bTotal\s+\d/.test(r));
    if (!total) return undefined;
    const nums = (total.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    return nums[2];
  }
  const texts = await result.yieldTextsIn(tab);
  return texts.length ? yieldOf(texts[texts.length - 1] as string) : undefined;
}

Then(/^the Yield on the "(Wafer Map|Histogram|Trend|Summary)" tab equals the oracle yield to 2 decimals$/, async ({ resultPage, scenarioState }, tab: ResultTab) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  const shown = await yieldOnTab(resultPage, tab);
  expect(shown, `a Yield is displayed on the "${tab}" tab`).toBeDefined();
  expect(round2(shown as number), `${tab} yield vs oracle`).toBe(round2(o.yield));
});

// QA owner 2026-11-18: Histogram and Trend show their charts only after a parameter is ticked in PAT LIMITS.
When(/^on the "(Histogram|Trend)" tab the user ticks test "([^"]+)" in PAT LIMITS$/, async ({ resultPage }, tab: 'Histogram' | 'Trend', testNumber: string) => {
  await resultPage.tickParameter(tab, testNumber);
  await expect(resultPage.limitsCheckbox(tab, testNumber)).toBeChecked();
});

/**
 * Histogram / Trend POST PAT BIN DISTRIBUTION (YWPD-27058 declined 2026-11-30 as intended): Pass counts only the
 * passed dies that HAVE a value for the PAT test, minus PAT fails; the % is over all dies (oracle valueGood /
 * valueYield). Wafer Map and Summary keep counting by bin (oracle good / yield) - checked in their own steps.
 */
Then(
  /^the POST PAT BIN DISTRIBUTION on the "(Histogram|Trend)" tab shows the oracle Good_Count as Pass and the oracle yield to 2 decimals$/,
  async ({ resultPage, scenarioState }, tab: ResultTab) => {
    const o = need<WaferOracle>(scenarioState, 'oracle');
    const pass = await resultPage.postPatPass(tab);
    expect(pass.count, `${tab} POST PAT BIN DISTRIBUTION Pass count vs oracle (passed dies with a test value - PAT fails)`).toBe(o.valueGood);
    expect(round2(pass.pct), `${tab} POST PAT BIN DISTRIBUTION Pass % vs oracle valueYield`).toBe(round2(o.valueYield));
  },
);

When('the user opens the "Wafer Map" tab and clicks "SAVE TO YIELDWERX"', async ({ resultPage, scenarioState }) => {
  assertWaferWritesAllowed('SAVE TO YIELDWERX');
  scenarioState.set('maxWaferSeq', Number(one<{ m: number }>('select max(Wafer_Sequence) m from WAFER')?.m ?? 0));
  scenarioState.set('saveToast', await resultPage.saveToYieldwerx());
});

Then('a success message confirms the wafer was saved', async ({ scenarioState }) => {
  expect(need<string>(scenarioState, 'saveToast')).toMatch(/success/i);
});

function newMpWafers(scenarioState: Map<string, unknown>, lot: string, wafer: string): WaferRow[] {
  const after = need<number>(scenarioState, 'maxWaferSeq');
  return query<{ s: number }>(
    `select w.Wafer_Sequence s from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence
      where w.Wafer_Sequence > ${after} and l.Lot_ID='${lot}' and w.Wafer_ID='${wafer}' and w.Probing_Sequence=${MP_WAFER_PS} and isnull(w.IsActive,1)=1`,
  ).map((r) => waferBySeq(Number(r.s)));
}

Then(/^exactly one new active WAFER row exists for lot "([^"]+)" wafer "([^"]+)" with Probing_Sequence -5$/, async ({ scenarioState }, lot: string, wafer: string) => {
  const rows = await pollFor(async () => {
    const r = newMpWafers(scenarioState, lot, wafer);
    return r.length ? r : undefined;
  }, { timeout: 120_000, message: 'the saved MP wafer row' });
  expect(rows.length, 'new MP wafers').toBe(1);
  scenarioState.set('generated', rows[0]);
});

Then("that MP row's Total_Unique_Dies equals the source wafer's Total_Unique_Dies", async ({ scenarioState }) => {
  const g = need<WaferRow>(scenarioState, 'generated');
  const o = need<WaferOracle>(scenarioState, 'oracle');
  expect(Number(g.Total_Unique_Dies)).toBe(Number(o.source.Total_Unique_Dies));
});

Then("that MP row's Good_Count equals the oracle Good_Count and its Yield equals the oracle yield", async ({ scenarioState }) => {
  expectCounts(need<WaferRow>(scenarioState, 'generated'), need<WaferOracle>(scenarioState, 'oracle'), 'MP wafer');
});

Then('BIN_SUMMARY for the MP wafer holds bin 61 = oracle lower fails, bin 62 = oracle upper fails, and every other bin = source count minus the PAT fails taken from it', async ({ scenarioState }) => {
  expectBinSummary(need<WaferRow>(scenarioState, 'generated'), need<WaferOracle>(scenarioState, 'oracle'), 'MP wafer');
});

Then(/^in (\w+) every MP die the oracle flags carries bin 61 or 62 and every other die carries its source bin$/, async ({ scenarioState }, table: string) => {
  const g = need<WaferRow>(scenarioState, 'generated');
  expect(`${g.Program_Name.toLowerCase()}_001`).toBe(table);
  expectDieBins(g, need<WaferOracle>(scenarioState, 'oracle'), 'MP wafer');
});

// ---------------------------------------------------------------- 027 / 028

Given(/^Manual PAT has run policy "([^"]+)" on Facility "([^"]+)" lot "([^"]+)" wafer "([^"]+)" and "EXECUTE" was clicked$/, async ({ manualPatPage, resultPage, scenarioState }, policy: string, facility: string, lot: string, wafer: string) => {
  await selectAndRun(manualPatPage, facility, lot, wafer, policy);
  await resultPage.execute();
  scenarioState.set('run', { lot, wafer, policy, facility });
});

Then('the "PAT Rules Details" list shows {string}', async ({ resultPage }, rule: string) => {
  expect(await resultPage.ruleNames()).toContain(rule);
});

When(/^the user (disables|enables) "([^"]+)" and clicks "EXECUTE"$/, async ({ resultPage }, action: string, rule: string) => {
  await resultPage.setRuleEnabled(rule, action === 'enables');
  await expect(resultPage.ruleEnabledCheckbox(rule)).toBeChecked({ checked: action === 'enables' });
  if ((await resultPage.enabledRuleCount()) === 0) await resultPage.executeWithNoRule();
  else await resultPage.execute();
});

// QA owner 2026-11-18: EXECUTE with the only rule disabled leaves the chart empty; that is correct.
Then('the chart is empty when no rule is enabled', async ({ resultPage }) => {
  expect(await resultPage.enabledRuleCount(), 'enabled rules').toBe(0);
  await expect(resultPage.waferMapChartTitles(), 'PRE/POST PAT WAFER charts after EXECUTE with no rule').toHaveCount(0);
});

type Run = { lot: string; wafer: string; policy: string; facility: string };

/**
 * Known defect YWPD-27067 (QA owner 2026-11-18): Manual PAT judges an edited static rule with its old limits. For a
 * scenario carrying that tag (TC-027) every comparison of the run's PAT fails with the oracle — yield, legend bin
 * counts, tooltip bin, Die Loss count — is soft, so the later chart/export steps still run and the scenario still
 * fails at the end. TC-029 keeps its own hard checks.
 */
function knownOldLimits(tags: readonly string[]): typeof expect.soft {
  return tags.includes('@known-defect:YWPD-27067') ? expect.soft : expect;
}

Then("the generated wafer map's Yield equals the source wafer's Yield", async ({ resultPage, scenarioState }) => {
  const run = need<Run>(scenarioState, 'run');
  const src = sourceWafer(run.facility, run.lot, run.wafer);
  await resultPage.openTab('Wafer Map');
  await resultPage.waitForWaferMapYields();
  expect(round2(yieldOf((await resultPage.postPatYieldLabel.textContent()) ?? ''))).toBe(round2(Number(src.Yield)));
});

Then(/^the generated wafer map's Yield equals the oracle yield for "([^"]+)" on lot (\d+) wafer (\d+)$/, async ({ resultPage, scenarioState, $tags }, rule: string, lot: string | number, wafer: string | number) => {
  const run = need<Run>(scenarioState, 'run');
  // Regex (\d+) groups arrive as numbers; Lot_ID and Wafer_ID are compared as text.
  const o = waferOracle(sourceWafer(run.facility, String(lot), String(wafer)), [requireActiveRule(rule)]);
  scenarioState.set('oracle', o);
  await resultPage.openTab('Wafer Map');
  await resultPage.waitForWaferMapYields();
  // Known defect YWPD-27067 (QA owner 2026-11-18): the edited static rule is judged with its old limits. For a
  // scenario carrying that tag (TC-027) only this comparison is soft, so the later chart/export steps still run
  // and the scenario still fails at the end. TC-029 keeps its own hard checks.
  const e = knownOldLimits($tags);
  e(round2(yieldOf((await resultPage.postPatYieldLabel.textContent()) ?? '')), `POST PAT yield vs oracle (${o.fails.length} PAT fails)`).toBe(round2(o.yield));
});

When('the user clicks "edit" in the Actions column of {string}', async ({ resultPage, rulesPage }, rule: string) => {
  await resultPage.ruleEditButton(rule).click();
  await rulesPage.dialog.waitOpen();
  await rulesPage.dialog.detectKind();
});

Then('the rule opens with Value of K {string}', async ({ rulesPage }, k: string) => {
  const d = rulesPage.dialog;
  await d.openTab(d.currentKind === 'static' ? 'Static Limits' : 'Dynamic Limits');
  await expect(d.valueOfK).toHaveValue(k);
});

Then('the user closes it without saving', async ({ rulesPage }) => {
  await rulesPage.dialog.close();
});

When('the user toggles "Enable Multi Site DPAT Functionality" on and off', async ({ resultPage, scenarioState }) => {
  const cb = resultPage.multiSiteToggle;
  const states: boolean[] = [await cb.isChecked()];
  await cb.click();
  states.push(await cb.isChecked());
  await cb.click();
  states.push(await cb.isChecked());
  scenarioState.set('toggleStates', states);
});

Then('the toggle state follows each click', async ({ scenarioState }) => {
  const [a, b, c] = need<boolean[]>(scenarioState, 'toggleStates');
  expect(b).toBe(!a);
  expect(c).toBe(a);
});

When('the user clicks "Legend" below the generated chart', async ({ resultPage }) => {
  await resultPage.openTab('Wafer Map');
  await resultPage.legendLink(1).click();
  await expect(resultPage.legendDialog).toBeVisible();
});

Then('the legend lists bins 61 "PAT_LOW" and 62 "PAT_HIGH" with counts equal to the oracle lower and upper fails', async ({ resultPage, scenarioState, $tags }) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  const rows = await resultPage.legendRows();
  const countOf = (bin: string): number => rows.find((r) => r.bin === bin)?.count ?? 0;
  const e = knownOldLimits($tags);
  e(countOf('61'), 'legend bin 61 count = oracle lower fails').toBe(o.lowerFails);
  e(countOf('62'), 'legend bin 62 count = oracle upper fails').toBe(o.upperFails);
  const text = (await resultPage.legendDialog.textContent()) ?? '';
  for (const n of ['PAT_LOW', 'PAT_HIGH']) expect.soft(text, `legend shows bin name ${n}`).toContain(n);
  await resultPage.closeTopModal();
});

// QA owner 2026-11-19: Zoom opens the chart in a new tab (drag die selection is a separate bug, not checked here).
When('the user clicks "Zoom" below the generated chart', async ({ resultPage, scenarioState }) => {
  scenarioState.set('zoomTab', await resultPage.openPostPatZoom());
});

Then('the chart opens in a new tab', async ({ page, scenarioState }) => {
  const zoom = need<Page>(scenarioState, 'zoomTab');
  await expect(zoom.getByText('POST PAT WAFER', { exact: true }).first(), 'zoomed POST PAT WAFER chart').toBeVisible();
  await zoom.close();
  await page.bringToFront();
});

When('the user hovers a die flagged by the oracle', async ({ page, scenarioState }) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  const die = o.fails[0];
  if (!die) throw new Error('the oracle flags no die to hover');
  scenarioState.set('hoverDie', die);
  const pos = await page.evaluate(
    ({ x, y }) => {
      type HPoint = { x: number; y: number; plotX: number; plotY: number; series: { chart: { plotLeft: number; plotTop: number; container: HTMLElement } } };
      const charts = ((window as unknown as { Highcharts?: { charts: ({ series: { points: HPoint[] }[]; renderTo: HTMLElement } | undefined)[] } }).Highcharts?.charts ?? []).filter(Boolean);
      for (const c of charts) {
        if (!c || !c.renderTo.offsetWidth) continue;
        for (const s of c.series) {
          const p = s.points?.find((pt) => pt.x === x && pt.y === y);
          if (p) {
            const r = p.series.chart.container.getBoundingClientRect();
            return { px: r.left + p.series.chart.plotLeft + p.plotX, py: r.top + p.series.chart.plotTop + p.plotY };
          }
        }
      }
      return null;
    },
    { x: die.X, y: die.Y },
  );
  if (!pos) throw new Error(`die (${die.X},${die.Y}) not found on a visible wafer map chart`);
  await page.mouse.move(pos.px, pos.py);
});

Then("the tooltip shows that die's X, Y and bin 61 or 62", async ({ resultPage, scenarioState, $tags }) => {
  const die = need<{ X: number; Y: number; hb: number }>(scenarioState, 'hoverDie');
  const tip = resultPage.chartTooltip;
  await expect(tip).toBeVisible();
  const text = (await tip.textContent()) ?? '';
  expect(text).toContain(String(die.X));
  expect(text).toContain(String(die.Y));
  knownOldLimits($tags)(text, 'tooltip bin 61 or 62 for an oracle-flagged die').toMatch(/\b6[12]\b/);
});

When('the user opens the "Chart context menu"', async ({ resultPage }) => {
  expect(await resultPage.openChartContextMenu(), '"Chart context menu" control on the result page').toBe(true);
});

// QA owner 2026-11-18: the context menu is on the zoomed POST PAT WAFER chart (the tab charts draw none on 22022+).
When('the user clicks Zoom below the POST PAT WAFER chart and opens its Chart context menu', async ({ resultPage, scenarioState }) => {
  const zoom = await resultPage.openPostPatZoom();
  scenarioState.set('zoomTab', zoom);
  await expect.poll(() => ManualPatResultPage.hasContextMenu(zoom), { message: '"Chart context menu" in the zoom tab', timeout: 15_000 }).toBe(true);
  expect(await resultPage.openChartContextMenu(zoom), '"Chart context menu" opened').toBe(true);
});

Then('the menu lists its export options', async ({ page, scenarioState }) => {
  const zoom = need<Page>(scenarioState, 'zoomTab');
  await expect(zoom.getByText(/Download PNG|Download JPEG|Download PDF|Print chart/i).filter({ visible: true }).first()).toBeVisible();
  await zoom.close();
  await page.bringToFront();
});

Then(/^the right column shows (.+)$/, async ({ page }, list: string) => {
  for (const title of [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1] as string)) {
    await expect(page.getByText(title, { exact: true }).filter({ visible: true }), `chart "${title}"`).toHaveCount(1);
  }
});

Then('the "Die Loss" PAT fail count equals the oracle PAT fail count', async ({ resultPage, scenarioState, $tags }) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  const text = await resultPage.chartPanelText('Die Loss');
  knownOldLimits($tags)(text, 'Die Loss chart text').toMatch(new RegExp(`\\b${o.fails.length}\\b`));
});

When('the user clicks "Zoom" below each of those three charts', async ({ page, resultPage, scenarioState }) => {
  const titles = ['Die Loss', 'BY Wafer, Pass and Fail Count (Fail By Failure Type) Multiple Rules', 'BY Lot, Pass and Fail Count (Fail By Failure Type) Multiple Rules'];
  const opened: string[] = [];
  for (const t of titles) {
    // Each chart's Zoom opens a new tab, like the wafer-map Zoom.
    const tab = await resultPage.openZoomTab(resultPage.zoomButtonUnder(t));
    opened.push(t);
    await tab.close();
    await page.bringToFront();
  }
  scenarioState.set('zoomed', opened);
});

Then('each opens in the zoom window', async ({ scenarioState }) => {
  expect(need<string[]>(scenarioState, 'zoomed').length).toBe(3);
});

Then('every chart on the page downloads as a PNG file', async ({ page, scenarioState }) => {
  const downloads = need<string[]>(scenarioState, 'downloads');
  const charts = await page.evaluate(() => ((window as unknown as { Highcharts?: { charts: ({ renderTo: HTMLElement } | undefined)[] } }).Highcharts?.charts ?? []).filter((c) => c && c.renderTo.offsetWidth).length);
  expect(downloads.every((d) => d.toLowerCase().endsWith('.png')), `PNG downloads ${downloads.join(', ')}`).toBe(true);
  expect(downloads.length, 'one PNG per visible chart').toBe(charts);
});

Given('the oracle Good_Count for that run is recorded', async ({ scenarioState }) => {
  const run = need<Run>(scenarioState, 'run');
  const o = waferOracle(sourceWafer(run.facility, run.lot, run.wafer), policyRules(run.policy));
  scenarioState.set('oracle', o);
  scenarioState.set('oracleGood', o.good);
});

Then('the wafer map window opens with a "Chart context menu"', async ({ resultPage }) => {
  await expect(resultPage.downgradeWindow, 'the "Wafer Map" window').toBeVisible();
  await expect.poll(() => resultPage.downgradeChartHasContextMenu(), { message: '"Chart context menu" in the Wafer Map window', timeout: 15_000 }).toBe(true);
});

When('the user selects 2 dies that the oracle rates good', async ({ page, scenarioState }) => {
  assertWaferWritesAllowed('Down Grade / Scrap Die');
  const o = need<WaferOracle>(scenarioState, 'oracle');
  const run = need<Run>(scenarioState, 'run');
  const failed = new Set(o.fails.map((f) => `${f.X},${f.Y}`));
  const src = sourceWafer(run.facility, run.lot, run.wafer);
  const col = o.rules[0]?.column ?? DATA.parameter.column;
  const good = query<{ X: number; Y: number }>(
    `select top 50 X, Y from ${src.Program_Name.toLowerCase()}_001 where Wafer_Sequence=${src.Wafer_Sequence} and PF_Flag='P' and IsIncludeInYield=1 and ${col} is not null order by X, Y`,
  ).filter((d) => !failed.has(`${d.X},${d.Y}`)).slice(0, 2);
  expect(good.length, 'two oracle-good dies').toBe(2);
  for (const d of good) {
    const ok = await page.evaluate(
      ({ x, y }) => {
        type HPoint = { x: number; y: number; select: (s: boolean, acc: boolean) => void };
        const charts = ((window as unknown as { Highcharts?: { charts: ({ series: { points: HPoint[] }[]; renderTo: HTMLElement } | undefined)[] } }).Highcharts?.charts ?? []).filter(Boolean);
        for (const c of charts.reverse()) {
          if (!c || !c.renderTo.offsetWidth) continue;
          for (const s of c.series) {
            const p = s.points?.find((pt) => pt.x === x && pt.y === y);
            if (p) {
              p.select(true, true);
              return true;
            }
          }
        }
        return false;
      },
      { x: d.X, y: d.Y },
    );
    expect(ok, `die (${d.X},${d.Y}) selectable on the wafer map window`).toBe(true);
  }
  scenarioState.set('downgraded', good);
});

When('the user sets Hard Bin Number {string} and Soft Bin Number {string} and clicks "Down Grade \\/ Scrape Die"', async ({ resultPage }, hb: string, sb: string) => {
  assertWaferWritesAllowed('Down Grade / Scrap Die');
  await resultPage.downgradeHardBin.fill(hb);
  await resultPage.downgradeSoftBin.fill(sb);
  await expect(resultPage.downgradeHardBin).toHaveValue(hb);
  await expect(resultPage.downgradeSoftBin).toHaveValue(sb);
  await resultPage.downgradeConfirmButton.click();
});

Then('a success message is shown and the Manual PAT main window is displayed', async ({ resultPage }) => {
  expect(await resultPage.dialogs.waitForToast(/success/i, 60_000)).toMatch(/success/i);
  await expect(resultPage.executeButton).toBeVisible();
});

Then(/^the new MP WAFER row for lot "([^"]+)" wafer "([^"]+)" has Probing_Sequence -5 and Good_Count = recorded oracle Good_Count - (\d+)$/, async ({ scenarioState }, lot: string, wafer: string, n: string) => {
  const rows = await pollFor(async () => {
    const r = newMpWafers(scenarioState, lot, wafer);
    return r.length ? r : undefined;
  }, { timeout: 120_000, message: 'the saved MP wafer row' });
  expect(rows.length).toBe(1);
  const g = rows[0] as WaferRow;
  scenarioState.set('generated', g);
  expect(Number(g.Probing_Sequence)).toBe(MP_WAFER_PS);
  expect(Number(g.Good_Count)).toBe(need<number>(scenarioState, 'oracleGood') - Number(n));
});

Then(/^BIN_SUMMARY for that MP wafer holds bin (\d+) = (\d+)$/, async ({ scenarioState }, bin: string, n: string) => {
  const g = need<WaferRow>(scenarioState, 'generated');
  const r = one<{ n: number }>(`select sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=${g.Wafer_Sequence} and upper(left(BinRecordType,1))='H' and HeadNumber=255 and BinNumber=${Number(bin)}`);
  expect(Number(r?.n ?? 0)).toBe(Number(n));
});

Then(/^the 2 selected dies carry Hard Bin (\d+) and Soft Bin (\d+) in (\w+)$/, async ({ scenarioState }, hb: string, sb: string, table: string) => {
  const g = need<WaferRow>(scenarioState, 'generated');
  for (const d of need<{ X: number; Y: number }[]>(scenarioState, 'downgraded')) {
    const r = one<{ hb: number; sb: number }>(`select HBin_Number hb, SBin_Number sb from ${table} where Wafer_Sequence=${g.Wafer_Sequence} and X=${d.X} and Y=${d.Y}`);
    expect(Number(r?.hb), `die (${d.X},${d.Y}) hard bin`).toBe(Number(hb));
    expect(Number(r?.sb), `die (${d.X},${d.Y}) soft bin`).toBe(Number(sb));
  }
});

// ---------------------------------------------------------------- 029

Given(/^the oracle for rule "([^"]+)" with its K-(\d+) seed limits on lot "([^"]+)" wafer "([^"]+)" is computed$/, async ({ scenarioState }, rule: string, k: string, lot: string, wafer: string) => {
  const r = requireActiveRule(rule);
  expect(Number(r.Static_Val_K), `${rule} stores K ${k}`).toBe(Number(k));
  // TC-PAT-REG-010 calculated the K-2 seed over lots 73631 and 73632. The oracle recomputes it independently over
  // exactly the wafers that existed then (watermark recorded by TC-010), not the MP wafers saved since.
  const maxWaferSequence = seedWatermark(r.Facility, DATA.lots, Number(k));
  const seed = seedOracle({ facility: r.Facility, device: DATA.device, testProgram: DATA.testProgram, lots: DATA.lots, k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName, maxWaferSequence });
  const o = waferOracle(sourceWafer(r.Facility, lot, wafer), [r], new Map([[rule, { lo: seed.lo, hi: seed.hi }]]));
  scenarioState.set('seedNew', seed);
  scenarioState.set('oracle', o);
  scenarioState.set('ruleUnderTest', r);
  note('oracle', `K${k} seed ${seed.lo}..${seed.hi}: ${o.fails.length} PAT fail(s) on ${lot}/${wafer}`);
});

Given(/^the oracle with its former K-(\d+) seed limits gives a different PAT fail count$/, async ({ scenarioState }, k: string) => {
  const r = need<{ Facility: string; Rule_Name: string } & Record<string, unknown>>(scenarioState, 'ruleUnderTest');
  const o = need<WaferOracle>(scenarioState, 'oracle');
  // TC-PAT-REG-008 calculated the K-4 seed over lot 73631 only; pinned to the wafers present then.
  const oldMax = seedWatermark(r.Facility, ['73631'], Number(k));
  const old: RobustLimits = seedOracle({ facility: r.Facility, device: DATA.device, testProgram: DATA.testProgram, lots: ['73631'], k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName, maxWaferSequence: oldMax });
  const oldO = waferOracle(o.source, [requireActiveRule(r.Rule_Name)], new Map([[r.Rule_Name, { lo: old.lo, hi: old.hi }]]));
  note('oracle', `former K${k} seed ${old.lo}..${old.hi}: ${oldO.fails.length} PAT fail(s)`);
  expect(oldO.fails.length, 'K-4 and K-5 PAT fail counts differ (the case discriminates)').not.toBe(o.fails.length);
});

When(/^the user runs Manual PAT with policy "([^"]+)" on Facility "([^"]+)" lot "([^"]+)" wafer "([^"]+)" and clicks "EXECUTE"$/, async ({ manualPatPage, resultPage, scenarioState }, policy: string, facility: string, lot: string, wafer: string) => {
  await selectAndRun(manualPatPage, facility, lot, wafer, policy);
  await resultPage.execute();
  scenarioState.set('run', { lot, wafer, policy, facility });
});

Then(/^the low and high limits shown for "([^"]+)" equal the K-(\d+) seed limits$/, async ({ resultPage, scenarioState }, rule: string, _k: string) => {
  const seed = need<RobustLimits>(scenarioState, 'seedNew');
  const lo = Number(await resultPage.ruleCell(rule, 'seedLow'));
  const hi = Number(await resultPage.ruleCell(rule, 'seedHigh'));
  expect(Math.abs(lo - seed.lo), `shown low ${lo} vs K-5 seed ${seed.lo}`).toBeLessThanOrEqual(1e-6);
  expect(Math.abs(hi - seed.hi), `shown high ${hi} vs K-5 seed ${seed.hi}`).toBeLessThanOrEqual(1e-6);
});

Then(/^the generated wafer's PAT fail count equals the K-(\d+) oracle count$/, async ({ resultPage, scenarioState }, _k: string) => {
  const o = need<WaferOracle>(scenarioState, 'oracle');
  const r = need<{ Rule_Name: string }>(scenarioState, 'ruleUnderTest');
  expect(Number(await resultPage.ruleCell(r.Rule_Name, 'patFailCount')), 'PAT Fail Count vs oracle').toBe(o.fails.length);
});
