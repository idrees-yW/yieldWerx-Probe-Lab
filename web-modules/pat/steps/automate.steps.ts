/**
 * Automate Business Rules and PAT Dashboard — 07-pat-automate-business-rules
 * and TC-PAT-REG-050. DB truth: PAT_AutomateBusinessRules (IsActive, Status
 * 'Active' = automated / 'InActive' = not automated), WAFER (P wafers,
 * Probing_Sequence -2, Policy_Name), PAT_Dashboard, BIN_SUMMARY and the die
 * tables, compared with the independent oracle.
 *
 * WAFER SAFETY: "Yes"/"No" on the AUTOMATE pop-up starts the PAT service on
 * historical / new data. Every step that presses them calls
 * assertWaferWritesAllowed() first; Cancel, un-automate and delete do not
 * create wafers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { currentUser } from '@core/currentUser';

import { type Locator } from '@playwright/test';

import { type AutomateBusinessRulesPage, type ConfirmChoice } from '@pages/AutomateBusinessRulesPage';
import { count, num, q, query, type Row } from '@core/db';
import {
  finalSourceWafers,
  generatedWafers,
  policyRules,
  round2,
  waferBySeq,
  waferOracle,
  type WaferOracle,
  type WaferRow,
} from '@core/oracle';
import { DATA, P_WAFER_PS, SUITE_PREFIX } from '@core/suite';
import { PROJECT_ROOT } from '@core/paths';
import { pollFor } from '@core/waits';
import { expect, Given, test, Then, When } from './fixtures';
import { assertWaferWritesAllowed } from './manual-pat.steps';
import { need, note, quoted } from './support';
import { expectBinSummary, expectCounts, expectDieBins } from './verify-generated';

const FACILITY = 'CUSTOMER X';
const POLL_SECONDS = Number(process.env.PAT_SERVICE_POLL_SECONDS ?? 60);
const PROCESS_MINUTES = Number(process.env.PAT_SERVICE_TIMEOUT_MINUTES ?? 45);

// ---------------------------------------------------------------- DB helpers

function automationRows(policy: string, activeOnly = true): Row[] {
  return query(
    `select a.* from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID
      where p.PolicyName=${q(policy)} and p.IsActive=1 ${activeOnly ? 'and a.IsActive=1' : ''} order by a.ID`,
  );
}

function statusOf(policy: string): string | undefined {
  const rows = automationRows(policy);
  return rows.length ? String(rows[rows.length - 1]?.Status) : undefined;
}

const AUTOMATED = 'Active';
const NOT_AUTOMATED = 'InActive';

interface Scope {
  testPrograms: string[];
  lots: string[];
}

/** "Device 4670 PREBAKE and POSTBAKE lots 73631, 73632" / "Test Program PREBAKE lots 73631, 73632". */
function parseScope(text: string): Scope {
  const lots = [...text.matchAll(/\b(7363\d)\b/g)].map((m) => m[1] as string);
  const tps = ['PREBAKE', 'POSTBAKE'].filter((tp) => text.includes(tp));
  if (!lots.length || !tps.length) throw new Error(`Cannot parse scope "${text}"`);
  return { testPrograms: tps, lots };
}

/**
 * The number of final source wafers that really exist in a scope (DB, independent of the app). A case states the
 * standard data set (e.g. 40); other real wafers in the same lots (e.g. a real-time wafer someone uploaded) are
 * processed by the policy too, so every count follows the DB and the difference is recorded as a note.
 */
function dataCount(stated: string, scope: Scope): number {
  const actual = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots).length;
  if (actual !== Number(stated)) note('data set', `${actual} final source wafers in ${scope.testPrograms.join('+')} ${scope.lots.join('+')} (the case states ${stated}; extra real wafers are present)`);
  return actual;
}

/** A policy's scope from PAT_Policies: a Device policy covers both test programs, a Test Program policy its own. */
function scopeOfPolicy(policy: string): Scope {
  const tp = query<{ Test_Program: string | null }>(`select Test_Program from PAT_Policies where PolicyName=${q(policy)} and IsActive=1`)[0]?.Test_Program;
  return { testPrograms: tp ? [tp] : ['PREBAKE', 'POSTBAKE'], lots: [...DATA.lots] };
}

function lotSequences(scope: Scope): number[] {
  return query<{ Lot_Sequence: number }>(
    `select Lot_Sequence from LOT where Facility_ID=${q(FACILITY)} and Part_Type=${q(DATA.device)}
       and Program_Name in (${scope.testPrograms.map(q).join(',')}) and Lot_ID in (${scope.lots.map(q).join(',')})`,
  ).map((r) => Number(r.Lot_Sequence));
}

function pWafersFor(scope: Scope, policy?: string): WaferRow[] {
  const rows = generatedWafers(lotSequences(scope), P_WAFER_PS);
  if (!policy) return rows;
  const names = new Map(
    query<{ s: number; p: string | null }>(`select Wafer_Sequence s, Policy_Name p from WAFER where Wafer_Sequence in (${rows.map((r) => r.Wafer_Sequence).join(',') || 0})`).map((r) => [
      Number(r.s),
      r.p,
    ]),
  );
  return rows.filter((r) => names.get(r.Wafer_Sequence) === policy);
}

/**
 * Precondition only: wafers are cleared between automation levels by scripts/run-regression.mjs, after
 * TC-034 / TC-035 / TC-042 have used them — never from inside a scenario.
 */
function ensureNoPWafers(scope: Scope, _reason: string): void {
  const left = pWafersFor(scope);
  expect(left.length, `active P wafers (-2) for ${scope.testPrograms.join('/')} lots ${scope.lots.join(', ')} (clear them first; SKIP_WAFER_CLEAR=${process.env.SKIP_WAFER_CLEAR ?? ''})`).toBe(0);
}

// ---------------------------------------------------------------- confirmation plumbing

/** Registers what the generic `the user clicks "Yes|No|Cancel"` step does for the pop-up just opened. */
function armConfirm(state: Map<string, unknown>, page: AutomateBusinessRulesPage, kind: 'automate' | 'unautomate' | 'delete', names: string[]): void {
  state.set('confirmKind', kind);
  state.set('onConfirm', async (choice: string) => {
    if (kind === 'automate' && choice !== 'Cancel') assertWaferWritesAllowed(`"${choice}" on the automate pop-up`);
    await page.confirm(choice as ConfirmChoice);
    if (kind === 'delete' && choice === 'Yes') {
      // TC-PAT-REG-050: the same Delete -> Yes for every remaining suite entry.
      for (const n of names.slice(1)) {
        await page.goto();
        const dlg = await page.clickDelete(n);
        expect(await page.dialogs.dialogButtons(dlg)).toEqual(expect.arrayContaining(['Yes', 'No']));
        await page.confirm('Yes');
      }
    }
    state.set('clickedAt', new Date());
  });
}

async function popupButtons(page: AutomateBusinessRulesPage): Promise<string[]> {
  const dlg: Locator = page.dialogs.dialog(/Confirmation Required|Are you sure/i);
  await expect(dlg).toBeVisible();
  return page.dialogs.dialogButtons(dlg);
}

// ---------------------------------------------------------------- 030 / 031 create

When('the user clicks "Create Automate Business Policy Rule", selects no Policy and clicks "Save"', async ({ automatePage, scenarioState }) => {
  await automatePage.openCreate();
  const selected = await automatePage.selectedPolicies();
  if (selected.length) {
    await automatePage.cancelCreate();
    throw new Error(`A policy is pre-selected (${selected.join(', ')}); refusing to Save an automation the case does not intend`);
  }
  await automatePage.saveButton.click();
  scenarioState.set('toast', await automatePage.dialogs.waitForToast(/success|error/i, 20_000));
});

Then('the toast {string} is displayed', async ({ scenarioState }, text: string) => {
  expect(need<string>(scenarioState, 'toast')).toContain(text);
});

When(
  /^the user selects Data Set Size "([^"]+)", Facility "([^"]+)", Test Program "([^"]+)" and Policy "([^"]+)"$/,
  async ({ automatePage }, dataSetSize: string, facility: string, tp: string, policy: string) => {
    const dss = automatePage.dialog.getByLabel(/Data Set Size/i);
    if (await dss.count()) await dss.selectOption({ label: dataSetSize });
    else if (/^DEFAULT/i.test(dataSetSize)) note('case-vs-app', `No "Data Set Size" control in Create Automate Business Policy Rule on this build; "${dataSetSize}" = left at default`);
    else throw new Error(`No "Data Set Size" control to set "${dataSetSize}"`);
    await automatePage.selectFacility(facility);
    await automatePage.selectTestProgram(tp);
    await automatePage.selectPolicy(policy);
  },
);

When(/^on the "Email Notification" tab the user enters the current user's e-mail in "Error Email Addresses \(If an error occurs\.\)" and "Success Email Addresses \(If PAT wafer generated successfully\.\)"$/, async ({ automatePage }) => {
  const { email } = currentUser();
  await automatePage.dialogTab('E-mail Notifications').click();
  await automatePage.errorEmails.fill(email);
  await automatePage.successEmails.fill(email);
});

Then(/^"([^"]+)" appears in the Automate Business Rules grid with its checkbox unticked$/, async ({ automatePage }, policy: string) => {
  await automatePage.goto();
  expect(await automatePage.exists(policy, 15_000), `${policy} in the grid`).toBe(true);
  expect(await automatePage.isTicked(policy), 'checkbox ticked').toBe(false);
});

Then(/^PAT_AutomateBusinessRules holds one row for "([^"]+)" with IsActive = 1 and a not-automated Status$/, async ({}, policy: string) => {
  const rows = automationRows(policy);
  expect(rows.length, `active PAT_AutomateBusinessRules rows for ${policy}`).toBe(1);
  expect(rows[0]?.IsActive).toBe(true);
  expect(rows[0]?.Status).toBe(NOT_AUTOMATED);
});

Then(/^no WAFER row with Probing_Sequence -2 references "([^"]+)" in PAT_Dashboard$/, async ({}, policy: string) => {
  const n = count(
    `from PAT_Dashboard d join WAFER w on w.Wafer_Sequence=d.PAT_Wafer_Sequence join PAT_AutomateBusinessRules a on a.ID=d.Automated_Policy_ID
      join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName=${q(policy)} and w.Probing_Sequence=${P_WAFER_PS}`,
  );
  expect(n).toBe(0);
});

// ---------------------------------------------------------------- 032 Cancel / 041 un-automate pop-ups

When('the user ticks the checkbox of {string}', async ({ automatePage, scenarioState }, policy: string) => {
  await automatePage.goto();
  expect(await automatePage.isTicked(policy), `${policy} starts unticked`).toBe(false);
  await automatePage.toggle(policy);
  armConfirm(scenarioState, automatePage, 'automate', [policy]);
});

Then(/^the "Confirmation Required" pop-up offers (.+)$/, async ({ automatePage }, list: string) => {
  const buttons = await popupButtons(automatePage);
  expect(buttons.sort()).toEqual(quoted(list).sort());
});

Then('the checkbox of {string} is unticked', async ({ automatePage }, policy: string) => {
  expect(await automatePage.isTicked(policy), 'checkbox right after Cancel').toBe(false);
  await automatePage.goto();
  expect(await automatePage.isTicked(policy), 'checkbox after reload').toBe(false);
});

Then(/^PAT_AutomateBusinessRules for "([^"]+)" keeps a not-automated Status$/, async ({}, policy: string) => {
  expect(statusOf(policy)).toBe(NOT_AUTOMATED);
});

Then(/^after (one|two) PAT service polling intervals? the count of WAFER rows with Probing_Sequence -2 is unchanged$/, async ({ scenarioState }, n: string) => {
  const before = need<number>(scenarioState, 'count:WAFER:-2');
  const ms = (n === 'two' ? 2 : 1) * POLL_SECONDS * 1000;
  test.info().setTimeout(test.info().timeout + ms);
  const end = Date.now() + ms;
  while (Date.now() < end) {
    expect(count(`from WAFER where Probing_Sequence=${P_WAFER_PS}`), 'P wafer count during the polling interval').toBe(before);
    await new Promise((r) => setTimeout(r, Math.min(10_000, Math.max(0, end - Date.now()))));
  }
  expect(count(`from WAFER where Probing_Sequence=${P_WAFER_PS}`)).toBe(before);
});

// ---------------------------------------------------------------- 033 Yes / 040 No

Given(/^no active WAFER row with Probing_Sequence -2 exists for (?:Facility "CUSTOMER X" Device "4670"|Test Program "PREBAKE") lots 73631 and 73632$/, async ({}) => {
  ensureNoPWafers({ testPrograms: ['PREBAKE', 'POSTBAKE'], lots: [...DATA.lots] }, 'PAT: before an automation level');
});

Given(/^the oracle for "([^"]+)" is computed for every final source wafer of (.+)$/, async ({ scenarioState }, policy: string, scopeText: string) => {
  const scope = parseScope(scopeText);
  const rules = policyRules(policy);
  const sources = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots);
  const oracles = sources.map((s) => waferOracle(s, rules));
  scenarioState.set('scope', scope);
  scenarioState.set('oracles', oracles);
  note('oracle', `${policy}: ${sources.length} final source wafers, ${oracles.reduce((a, o) => a + o.fails.length, 0)} PAT fails in all`);
});

When(/^the user ticks the checkbox of "([^"]+)" and clicks "(Yes|No)"$/, async ({ automatePage, scenarioState }, policy: string, choice: 'Yes' | 'No') => {
  assertWaferWritesAllowed(`"${choice}" on the automate pop-up`);
  await automatePage.goto();
  const dlg = await automatePage.toggle(policy);
  await expect(dlg).toContainText('historical');
  scenarioState.set('clickedAt', new Date());
  scenarioState.set('policy', policy);
  if (choice === 'Yes') recordAutomationWatermark(policy);
  await automatePage.confirm(choice);
  scenarioState.set('toast', await automatePage.dialogs.waitForToast(/automated|success|error/i, 30_000));
});

Then(/^a success message confirms the rule is automated and (?:the grid refreshes with the checkbox ticked|the checkbox stays ticked)$/, async ({ automatePage, scenarioState }) => {
  expect(need<string>(scenarioState, 'toast')).toMatch(/success.*automated/i);
  await automatePage.goto();
  expect(await automatePage.isTicked(need<string>(scenarioState, 'policy')), 'automate checkbox ticked').toBe(true);
});

Then(/^PAT_AutomateBusinessRules for "([^"]+)" has IsActive = 1 and an? (automated|not-automated) Status$/, async ({ automatePage }, policy: string, kind: string) => {
  const rows = automationRows(policy);
  expect(rows.length).toBe(1);
  expect(rows[0]?.IsActive).toBe(true);
  expect(rows[0]?.Status).toBe(kind === 'automated' ? AUTOMATED : NOT_AUTOMATED);
  await automatePage.goto();
  expect(await automatePage.isTicked(policy), 'grid checkbox').toBe(kind === 'automated');
});

async function waitProcessed(policies: string[], scope: Scope, expected: number): Promise<void> {
  test.info().setTimeout(test.info().timeout + PROCESS_MINUTES * 60_000);
  let last = -1;
  let stableSince = Date.now();
  await pollFor(
    () => {
      const n = policies.reduce((a, p) => a + pWafersFor(scope, p).length, 0);
      if (n !== last) {
        last = n;
        stableSince = Date.now();
      }
      return n >= expected && Date.now() - stableSince > 30_000 ? true : undefined;
    },
    { timeout: PROCESS_MINUTES * 60_000, interval: 15_000, message: `${expected} P wafers for ${policies.join(' + ')}` },
  );
}

When(/^the PAT service has finished processing "([^"]+)"$/, async ({ scenarioState }, policy: string) => {
  // TC-033 computes the oracle (and its scope) first; TC-036 automates a Test Program level policy on PREBAKE.
  const scope = (scenarioState.get('scope') as Scope | undefined) ?? { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
  const oracles = scenarioState.get('oracles') as WaferOracle[] | undefined;
  const expected = oracles?.length ?? finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots).length;
  await waitProcessed([policy], scope, expected);
  scenarioState.set('scope', scope);
  scenarioState.set('policy', policy);
});

function matchP(scope: Scope, policy: string, oracles: WaferOracle[]): [WaferRow, WaferOracle][] {
  const ps = pWafersFor(scope, policy);
  return oracles.map((o) => {
    const p = ps.find((w) => w.Lot_Sequence === o.source.Lot_Sequence && w.Wafer_ID === o.source.Wafer_ID);
    if (!p) throw new Error(`No P wafer for source ${o.source.Lot_ID}/${o.source.Program_Name}/${o.source.Wafer_ID}`);
    return [p, o];
  });
}

Then(/^exactly (\d+) active WAFER rows with Probing_Sequence -2 exist for (.+), one per final source wafer$/, async ({ scenarioState }, n: string, scopeText: string) => {
  const scope = parseScope(scopeText);
  const policy = need<string>(scenarioState, 'policy');
  const ps = pWafersFor(scope, policy);
  const oracles = need<WaferOracle[]>(scenarioState, 'oracles');
  const want = dataCount(n, scope);
  expect(oracles.length, 'final source wafers (oracle)').toBe(want);
  expect(ps.length, `P wafers of ${policy}`).toBe(want);
  const keys = new Set(ps.map((p) => `${p.Lot_Sequence}|${p.Wafer_ID}`));
  expect(keys.size, 'one P wafer per source').toBe(ps.length);
  scenarioState.set('pairs', matchP(scope, policy, oracles));
});

Then("each P wafer's Total_Unique_Dies equals its source wafer's Total_Unique_Dies", async ({ scenarioState }) => {
  for (const [p, o] of need<[WaferRow, WaferOracle][]>(scenarioState, 'pairs')) {
    expect.soft(Number(p.Total_Unique_Dies), `P ${p.Wafer_Sequence}`).toBe(Number(o.source.Total_Unique_Dies));
  }
});

Then("each P wafer's Good_Count and Yield equal the oracle for that source wafer", async ({ scenarioState }) => {
  for (const [p, o] of need<[WaferRow, WaferOracle][]>(scenarioState, 'pairs')) expectCounts(p, o, `P ${p.Wafer_Sequence} (${o.source.Lot_ID}/${o.source.Wafer_ID})`);
});

Then("each P wafer's BIN_SUMMARY holds bin 61 = oracle lower fails, bin 62 = oracle upper fails and every other bin = source count minus the PAT fails taken from it", async ({ scenarioState }) => {
  for (const [p, o] of need<[WaferRow, WaferOracle][]>(scenarioState, 'pairs')) expectBinSummary(p, o, `P ${p.Wafer_Sequence}`);
});

Then(/^each P wafer's dies in (.+) carry bin 61\/62 exactly where the oracle flags them and the source bin elsewhere$/, async ({ scenarioState }, tables: string) => {
  const allowed = tables.split(/,\s*/).map((t) => t.trim());
  for (const [p, o] of need<[WaferRow, WaferOracle][]>(scenarioState, 'pairs')) {
    expect(allowed).toContain(`${p.Program_Name.toLowerCase()}_001`);
    expectDieBins(p, o, `P ${p.Wafer_Sequence}`);
  }
});

Then(
  'PAT_Dashboard holds one row per P wafer with PAT_Wafer_Sequence = the P wafer\'s Wafer_Sequence, Bin_Yield = the source wafer\'s Yield, DPAT_Yield = the P wafer\'s Yield and Status "WAFER_CREATED"',
  async ({ scenarioState }) => {
    for (const [p, o] of need<[WaferRow, WaferOracle][]>(scenarioState, 'pairs')) {
      const rows = query(`select * from PAT_Dashboard where PAT_Wafer_Sequence=${p.Wafer_Sequence} and isnull(IsActive,1)=1`);
      expect.soft(rows.length, `PAT_Dashboard rows for P ${p.Wafer_Sequence}`).toBe(1);
      const d = rows[0];
      if (!d) continue;
      expect.soft(round2(Number(d.Bin_Yield)), `Bin_Yield P ${p.Wafer_Sequence}`).toBe(round2(Number(o.source.Yield)));
      expect.soft(round2(Number(d.DPAT_Yield)), `DPAT_Yield P ${p.Wafer_Sequence}`).toBe(round2(Number(p.Yield)));
      expect.soft(d.Status, `Status P ${p.Wafer_Sequence}`).toBe('WAFER_CREATED');
    }
  },
);

When(/^the user unticks the checkbox of "([^"]+)" and confirms "Yes"$/, async ({ automatePage }, policy: string) => {
  await automatePage.goto();
  expect(await automatePage.unautomateIfAutomated(policy), `${policy} was automated`).toBe(true);
});

Then(/^PAT_AutomateBusinessRules for "([^"]+)" has a not-automated Status(?: before the next row starts)?$/, async ({}, policy: string) => {
  await pollFor(() => (statusOf(policy) === NOT_AUTOMATED ? true : undefined), { timeout: 30_000, message: `${policy} not automated` });
});

Then(/^"([^"]+)" has a not-automated Status$/, async ({}, policy: string) => {
  expect(statusOf(policy)).toBe(NOT_AUTOMATED);
});

// ---------------------------------------------------------------- 034 grid counts (0 / 0 after historical "Yes" is intended, QA owner 2026-12-07)

Given(/^TC-PAT-REG-033 produced (\d+) P wafers in (\d+) lot\/test-program groups for "([^"]+)"$/, async ({ scenarioState }, n: string, groups: string, policy: string) => {
  const ps = pWafersFor({ testPrograms: ['PREBAKE', 'POSTBAKE'], lots: [...DATA.lots] }, policy);
  expect(ps.length, `P wafers of ${policy} still present (033 clears each level before the next)`).toBe(dataCount(n, scopeOfPolicy(policy)));
  expect(new Set(ps.map((p) => p.Lot_Sequence)).size).toBe(Number(groups));
  scenarioState.set('policy', policy);
});

Then(/^the "(Lot Processed|Wafer Processed)" cell of "([^"]+)" shows "(\d+)"$/, async ({ automatePage }, column: string, policy: string, value: string) => {
  await automatePage.goto();
  const col = column === 'Lot Processed' ? 'LotProcessed' : 'WaferProcessed';
  expect(await automatePage.grid.cellText(automatePage.row(policy), col)).toBe(String(value));
});

// ---------------------------------------------------------------- 035 dashboard

Then(/^the "(Policies not Created\/Automated|Policies Executed|Wafer Processed List)" grid shows columns (.+?)(?: and lists "([^"]+)")?(?: with a "Show Inactive Wafers" checkbox)?$/, async ({ dashboardPage }, grid: 'Policies not Created/Automated' | 'Policies Executed' | 'Wafer Processed List', cols: string, lists: string | undefined) => {
  const g = dashboardPage.grid(grid);
  const headers = await g.visibleHeaders();
  for (const c of quoted(cols.replace(/ and lists "[^"]+"$/, ''))) expect.soft(headers, `${grid} columns`).toContain(c);
  if (lists) {
    await dashboardPage.showAllRows(grid);
    expect(await g.hasRow(lists, 15_000), `${grid} lists ${lists}`).toBe(true);
  }
  if (grid === 'Wafer Processed List') await expect(dashboardPage.showInactive).toBeVisible();
});

When('the user filters the "Wafer Processed List" by Policy Name {string}', async ({ dashboardPage, scenarioState }, policy: string) => {
  await dashboardPage.filterWaferList('PolicyName', policy);
  await dashboardPage.showAllRows('Wafer Processed List');
  scenarioState.set('policy', policy);
});

async function dashboardRows(dashboardPage: import('@pages/PatDashboardPage').PatDashboardPage): Promise<Record<string, string>[]> {
  const g = dashboardPage.grid('Wafer Processed List');
  const n = await g.rowCount();
  const out: Record<string, string>[] = [];
  for (let i = 0; i < n; i++) {
    const row = g.rows().nth(i);
    out.push({
      lot: await g.cellText(row, 'Lot_ID'),
      wafer: await g.cellText(row, 'Wafer_ID'),
      bin: await g.cellText(row, 'Bin_YieldDisplay'),
      pat: await g.cellText(row, 'DPAT_YieldDisplay'),
      loss: await g.cellText(row, 'Yield_Loss'),
      status: await g.cellText(row, 'Status'),
      tp: await g.cellText(row, 'Test_Program'),
    });
  }
  return out;
}

Then(/^it lists (\d+) rows$/, async ({ dashboardPage, scenarioState }, n: string) => {
  const rows = await dashboardRows(dashboardPage);
  scenarioState.set('dashRows', rows);
  const policy = scenarioState.get('policy') as string | undefined;
  expect(rows.length).toBe(policy ? dataCount(n, scopeOfPolicy(policy)) : Number(n));
});

function dbDashboard(policy: string, activeOnly: boolean): Row[] {
  return query(
    `select d.*, l.Lot_ID LotId, l.Program_Name Tp from PAT_Dashboard d join PAT_AutomateBusinessRules a on a.ID=d.Automated_Policy_ID
       join PAT_Policies p on p.ID=a.PolicyID join LOT l on l.Lot_Sequence=d.Lot_Sequence
      where p.PolicyName=${q(policy)} ${activeOnly ? 'and isnull(d.IsActive,1)=1' : ''}`,
  );
}

const pct = (s: string): number => Number(s.replace(/[^0-9.-]/g, ''));

Then('each row\'s "Bin Yield" equals PAT_Dashboard.Bin_Yield and the source wafer\'s WAFER.Yield to 2 decimals', async ({ scenarioState }) => {
  const policy = need<string>(scenarioState, 'policy');
  const db = dbDashboard(policy, true);
  for (const r of need<Record<string, string>[]>(scenarioState, 'dashRows')) {
    const d = db.find((x) => x.LotId === r.lot && String(x.Wafer_ID) === r.wafer && x.Tp === r.tp);
    expect.soft(d, `PAT_Dashboard row for ${r.lot}/${r.wafer}`).toBeDefined();
    if (!d) continue;
    expect.soft(round2(pct(r.bin as string)), `Bin Yield ${r.lot}/${r.wafer}`).toBe(round2(Number(d.Bin_Yield)));
    const src = waferBySeq(Number(d.Wafer_Sequence));
    expect.soft(round2(Number(d.Bin_Yield)), `Bin_Yield = source WAFER.Yield ${r.lot}/${r.wafer}`).toBe(round2(Number(src.Yield)));
  }
});

Then('each row\'s "PAT Yield" equals PAT_Dashboard.DPAT_Yield and the oracle yield to 2 decimals', async ({ scenarioState }) => {
  const policy = need<string>(scenarioState, 'policy');
  const db = dbDashboard(policy, true);
  const rules = policyRules(policy);
  for (const r of need<Record<string, string>[]>(scenarioState, 'dashRows')) {
    const d = db.find((x) => x.LotId === r.lot && String(x.Wafer_ID) === r.wafer && x.Tp === r.tp);
    if (!d) {
      expect.soft(d, `PAT_Dashboard row for ${r.lot}/${r.wafer}`).toBeDefined();
      continue;
    }
    // The screen shows DPAT_Yield rounded half-up to 2 decimals; a stored x.xx5 is a binary float just below or above
    // the boundary, so Math.round may land on the other side (44.265 -> 44.26 vs the app's 44.27). A displayed value is
    // correct when it is within half a hundredth of the stored value.
    const shownGap = Math.abs(pct(r.pat as string) - Number(d.DPAT_Yield));
    expect.soft(shownGap, `PAT Yield ${r.lot}/${r.wafer}: shown ${r.pat} vs stored ${d.DPAT_Yield}`).toBeLessThanOrEqual(0.005 + 1e-9);
    const o = waferOracle(waferBySeq(Number(d.Wafer_Sequence)), rules);
    expect.soft(round2(Number(d.DPAT_Yield)), `DPAT_Yield = oracle ${r.lot}/${r.wafer}`).toBe(round2(o.yield));
  }
});

// The app shows round2(PAT Yield - Bin Yield) of the unrounded yields (e.g. -0.405 -> -0.40), not the difference of
// the two rounded numbers on screen (-0.41). Compare with the difference of the unrounded values: the oracle yield
// minus the source WAFER.Yield (TC-PAT-REG-035 run of 2026-11-19: 10 rows off by 0.01 from on-screen rounding only).
Then('each row\'s "Yield Loss\\/gain" equals "PAT Yield" minus "Bin Yield"', async ({ scenarioState }) => {
  const policy = need<string>(scenarioState, 'policy');
  const db = dbDashboard(policy, true);
  const rules = policyRules(policy);
  for (const r of need<Record<string, string>[]>(scenarioState, 'dashRows')) {
    const d = db.find((x) => x.LotId === r.lot && String(x.Wafer_ID) === r.wafer && x.Tp === r.tp);
    if (!d) {
      expect.soft(d, `PAT_Dashboard row for ${r.lot}/${r.wafer}`).toBeDefined();
      continue;
    }
    const src = waferBySeq(Number(d.Wafer_Sequence));
    const expected = round2(waferOracle(src, rules).yield - Number(src.Yield));
    expect.soft(round2(pct(r.loss as string)), `Yield Loss/gain ${r.lot}/${r.wafer}`).toBe(expected);
  }
});

Then('each row\'s "Wafer Status" is {string}', async ({ scenarioState }, status: string) => {
  for (const r of need<Record<string, string>[]>(scenarioState, 'dashRows')) expect.soft(r.status, `${r.lot}/${r.wafer}`).toBe(status);
});

Then(/^the row count for "([^"]+)" becomes (\d+) plus the number of inactive PAT_Dashboard rows for "([^"]+)"$/, async ({ dashboardPage }, policy: string, n: string, _same: string) => {
  const inactive = dbDashboard(policy, false).filter((d) => d.IsActive === false).length;
  await dashboardPage.showAllRows('Wafer Processed List');
  expect(await dashboardPage.grid('Wafer Processed List').rowCount()).toBe(dataCount(n, scopeOfPolicy(policy)) + inactive);
});

// ---------------------------------------------------------------- 036 two policies

Given('an Automate Business Policy Rule exists for {string}', async ({ automatePage }, policy: string) => {
  if (automationRows(policy).length) return;
  await automatePage.goto();
  await automatePage.openCreate();
  await automatePage.selectFacility(FACILITY);
  await automatePage.selectTestProgram(DATA.testProgram);
  await automatePage.selectPolicy(policy);
  expect(await automatePage.save()).toMatch(/success/i);
  expect(automationRows(policy).length).toBe(1);
});

When(/^the user ticks "([^"]+)" and clicks "Yes", then ticks "([^"]+)" and clicks "Yes"$/, async ({ automatePage, scenarioState }, a: string, b: string) => {
  assertWaferWritesAllowed('"Yes" on the automate pop-up');
  scenarioState.set('runStart', new Date());
  for (const p of [a, b]) {
    await automatePage.goto();
    const dlg = await automatePage.toggle(p);
    await expect(dlg).toContainText('historical');
    await automatePage.confirm('Yes');
    await automatePage.dialogs.waitForToast(/automated/i, 30_000);
  }
  scenarioState.set('policies', [a, b]);
});

When('the PAT service has finished processing both', async ({ scenarioState }) => {
  const [a, b] = need<string[]>(scenarioState, 'policies');
  const scope: Scope = { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
  scenarioState.set('scope', scope);
  const n = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots).length;
  await waitProcessed([a as string, b as string], scope, 2 * n);
});

Then(/^PAT_Dashboard holds (\d+) rows with Status "WAFER_CREATED" for "([^"]+)" and (\d+) for "([^"]+)"$/, async ({}, na: string, a: string, nb: string, b: string) => {
  for (const [n, p] of [[na, a], [nb, b]] as const) {
    expect.soft(dbDashboard(p, true).filter((d) => d.Status === 'WAFER_CREATED').length, `PAT_Dashboard WAFER_CREATED rows for ${p}`).toBe(dataCount(n, scopeOfPolicy(p)));
  }
});

Then("each P wafer's Good_Count equals the oracle for its own policy", async ({ scenarioState }) => {
  const scope = need<Scope>(scenarioState, 'scope');
  for (const policy of need<string[]>(scenarioState, 'policies')) {
    const rules = policyRules(policy);
    for (const p of pWafersFor(scope, policy)) {
      const src = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots).find((s) => s.Lot_Sequence === p.Lot_Sequence && s.Wafer_ID === p.Wafer_ID);
      if (!src) continue;
      expect.soft(Number(p.Good_Count), `${policy} P ${p.Wafer_Sequence}`).toBe(waferOracle(src, rules).good);
    }
  }
});

Then(/^the PAT service log (?:written during the run|for the run) contains no error entry$/, async ({ scenarioState }) => {
  const { errorLines, serviceLogLines } = await import('@core/environment-hooks');
  const since = (scenarioState.get('runStart') as Date | undefined) ?? (scenarioState.get('clickedAt') as Date | undefined) ?? new Date(Date.now() - 3600_000);
  expect(errorLines(serviceLogLines('PAT_SERVICE_LOG_DIR', since)).slice(0, 20)).toEqual([]);
});

// ---- TC-036, one Examples row per runner phase (QA owner 2026-11-18): the runner verifies the DB, pauses for the
// desktop checks, clears the P wafers, and TC-050 in the next phase un-automates and deletes the entry.

Then(/^PAT_Dashboard holds (\d+) rows with Status "WAFER_CREATED" for "([^"]+)"$/, async ({}, n: string, policy: string) => {
  expect(dbDashboard(policy, true).filter((d) => d.Status === 'WAFER_CREATED').length, `PAT_Dashboard WAFER_CREATED rows for ${policy}`).toBe(dataCount(n, scopeOfPolicy(policy)));
});

Then(/^each P wafer's Good_Count equals the oracle for "([^"]+)"$/, async ({}, policy: string) => {
  const scope: Scope = { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
  const rules = policyRules(policy);
  const sources = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots);
  const ps = pWafersFor(scope, policy);
  expect(ps.length, `P wafers of ${policy}`).toBe(sources.length);
  for (const p of ps) {
    const src = sources.find((s) => s.Lot_Sequence === p.Lot_Sequence && s.Wafer_ID === p.Wafer_ID);
    expect.soft(src, `source of P ${p.Wafer_Sequence}`).toBeDefined();
    if (src) expect.soft(Number(p.Good_Count), `${policy} P ${p.Wafer_Sequence} (${src.Lot_ID}/${src.Wafer_ID})`).toBe(waferOracle(src, rules).good);
  }
});

// ---------------------------------------------------------------- 040 No (historical untouched)

Then(
  /^after two PAT service polling intervals no WAFER row with Probing_Sequence -2 exists for lots 73631 and 73632 and PAT_Dashboard has no row for "([^"]+)" newer than the click$/,
  async ({ scenarioState }, policy: string) => {
    const ms = 2 * POLL_SECONDS * 1000;
    test.info().setTimeout(test.info().timeout + ms);
    const scope: Scope = { testPrograms: ['PREBAKE', 'POSTBAKE'], lots: [...DATA.lots] };
    const end = Date.now() + ms;
    while (Date.now() < end) {
      expect(pWafersFor(scope).length, 'P wafers for lots 73631/73632').toBe(0);
      await new Promise((r) => setTimeout(r, 10_000));
    }
    const clicked = need<Date>(scenarioState, 'clickedAt');
    const newer = dbDashboard(policy, false).filter((d) => {
      const m = String(d.Date_Modified ?? '').match(/\d+/);
      return m ? new Date(Number(m[0])) > clicked : false;
    });
    expect(newer.length, `PAT_Dashboard rows for ${policy} after the click`).toBe(0);
  },
);

// ---------------------------------------------------------------- 041 un-automate No / Yes

When('the user unticks the checkbox of {string}', async ({ automatePage, scenarioState }, policy: string) => {
  await automatePage.goto();
  expect(await automatePage.isTicked(policy), `${policy} starts ticked`).toBe(true);
  const dlg = await automatePage.toggle(policy);
  await expect(dlg).not.toContainText('historical');
  armConfirm(scenarioState, automatePage, 'unautomate', [policy]);
  scenarioState.set('policy', policy);
});

Then(/^the checkbox stays ticked and PAT_AutomateBusinessRules for "([^"]+)" keeps an automated Status$/, async ({ automatePage }, policy: string) => {
  await automatePage.goto();
  expect(await automatePage.isTicked(policy)).toBe(true);
  expect(statusOf(policy)).toBe(AUTOMATED);
});

When('the user unticks the checkbox again and clicks "Yes"', async ({ automatePage, scenarioState }) => {
  const policy = need<string>(scenarioState, 'policy');
  await automatePage.goto();
  expect(await automatePage.unautomateIfAutomated(policy)).toBe(true);
});

Then('the grid refreshes with the checkbox unticked', async ({ automatePage, scenarioState }) => {
  await automatePage.goto();
  expect(await automatePage.isTicked(need<string>(scenarioState, 'policy'))).toBe(false);
});

// ---------------------------------------------------------------- 042 stored limits

Given(/^the P wafers of "([^"]+)" from TC-PAT-REG-033$/, async ({ scenarioState }, policy: string) => {
  const scope: Scope = { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
  const ps = pWafersFor(scope, policy);
  expect(ps.length, `P wafers of ${policy} still present (033 clears each level before the next)`).toBeGreaterThan(0);
  scenarioState.set('pWafers', ps);
  scenarioState.set('policy', policy);
});

Then(/^each P wafer has a stored PAT limit row for test 800\.1 whose low and high limits equal the oracle per-wafer dynamic limits within 1e-4 relative$/, async ({ scenarioState }) => {
  const rules = policyRules(need<string>(scenarioState, 'policy'));
  const scope: Scope = { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
  const sources = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots);
  for (const p of need<WaferRow[]>(scenarioState, 'pWafers')) {
    const src = sources.find((s) => s.Lot_Sequence === p.Lot_Sequence && s.Wafer_ID === p.Wafer_ID);
    if (!src) continue;
    const o = waferOracle(src, rules);
    const lim = query(`select * from PAT_RulesWithLimits where DynamicWaferSequence=${p.Wafer_Sequence}`);
    expect.soft(lim.length, `PAT limit rows for P ${p.Wafer_Sequence}`).toBeGreaterThan(0);
    const l = lim[0];
    const ol = o.rules[0]?.limits;
    if (!l || !ol) continue;
    const rel = (a: number, b: number): number => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
    expect.soft(rel(Number(num(l.LowerPatLimit)), ol.lo), `low limit P ${p.Wafer_Sequence}`).toBeLessThanOrEqual(1e-4);
    expect.soft(rel(Number(num(l.UpperPatLimit)), ol.hi), `high limit P ${p.Wafer_Sequence}`).toBeLessThanOrEqual(1e-4);
  }
});

/**
 * TC-042 scope (QA owner 2026-11-18): only rows of the policy's own rule(s) written AFTER its automation started
 * count (ID above the max(PAT_RulesWithLimits.ID) recorded when "Yes" was clicked). Both conditions together:
 * rows from earlier runs' inactive rules and from Manual PAT on the same dynamic rule (written before the click) are
 * normal and must not count; the table has no timestamp, so the ID watermark stands in for "written after".
 */
const AUTOMATION_WATERMARKS = path.join(PROJECT_ROOT, 'reports', 'state', 'automation-watermarks.json');
function recordAutomationWatermark(policy: string): void {
  const all = fs.existsSync(AUTOMATION_WATERMARKS) ? (JSON.parse(fs.readFileSync(AUTOMATION_WATERMARKS, 'utf8')) as Record<string, number>) : {};
  all[policy] = Number(query<{ m: number }>('select max(ID) m from PAT_RulesWithLimits')[0]?.m ?? 0);
  fs.mkdirSync(path.dirname(AUTOMATION_WATERMARKS), { recursive: true });
  fs.writeFileSync(AUTOMATION_WATERMARKS, JSON.stringify(all, null, 1));
}
function automationWatermark(policy: string): number {
  const all = fs.existsSync(AUTOMATION_WATERMARKS) ? (JSON.parse(fs.readFileSync(AUTOMATION_WATERMARKS, 'utf8')) as Record<string, number>) : {};
  const v = all[policy];
  if (v === undefined) throw new Error(`No automation watermark for ${policy}: TC-PAT-REG-033 must automate it with "Yes" first`);
  return v;
}

Then('no source wafer of those P wafers has a stored PAT limit row written by its automation', async ({ scenarioState }) => {
  const policy = need<string>(scenarioState, 'policy');
  const ruleIds = policyRules(policy).map((r) => Number(r.ID));
  const since = automationWatermark(policy);
  const scope: Scope = { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
  const sources = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots);
  for (const p of need<WaferRow[]>(scenarioState, 'pWafers')) {
    const src = sources.find((s) => s.Lot_Sequence === p.Lot_Sequence && s.Wafer_ID === p.Wafer_ID);
    if (!src) continue;
    expect
      .soft(
        count(`from PAT_RulesWithLimits where DynamicWaferSequence=${src.Wafer_Sequence} and RuleId in (${ruleIds.join(',')}) and ID > ${since}`),
        `limit rows of source ${src.Wafer_Sequence} written by ${policy}'s automation (rules ${ruleIds.join(',')}, ID > ${since})`,
      )
      .toBe(0);
  }
});

// ---------------------------------------------------------------- 050 delete automations

When('for each PAT-REG-* entry the user clicks "Delete" at the end of its row', async ({ automatePage, scenarioState }) => {
  await automatePage.goto();
  const names = await automatePage.suiteEntries();
  expect(names.length, 'PAT-REG-* automation entries to delete').toBeGreaterThan(0);
  for (const n of names) await automatePage.unautomateIfAutomated(n).then(() => automatePage.goto());
  scenarioState.set('deletedEntries', names);
  await automatePage.clickDelete(names[0] as string);
  armConfirm(scenarioState, automatePage, 'delete', names);
});

Then('the entry no longer appears in the Automate Business Rules grid', async ({ automatePage, scenarioState }) => {
  await automatePage.goto();
  for (const n of need<string[]>(scenarioState, 'deletedEntries')) expect(await automatePage.exists(n, 2_000), `${n} gone`).toBe(false);
});

Then('PAT_AutomateBusinessRules stores IsActive = 0 for every PAT-REG-* entry', async () => {
  const left = query(
    `select p.PolicyName from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where a.IsActive=1 and p.PolicyName like '${SUITE_PREFIX}%'`,
  );
  expect(left.map((r) => r.PolicyName)).toEqual([]);
});

// ---------------------------------------------------------------- 042 (amendment 2026-11-25-1)
// PAT limits are keyed to the SOURCE wafers (QA owner decision; observed: P wafers 0 rows, sources carry rows).

Then(
  /^each source wafer of those P wafers has a stored PAT limit row for the policy's rule for test 800\.1 whose low and high limits equal the oracle per-wafer dynamic limits within 1e-4 relative$/,
  async ({ scenarioState }) => {
    const policy = need<string>(scenarioState, 'policy');
    const rules = policyRules(policy);
    const ruleIds = rules.map((r) => Number(r.ID));
    // No "written after the automation" filter: the automation reuses a limit row Manual PAT already stored for the same
    // wafer and rule (YWPD-28472), so the latest row of the policy's rule is the one in force.
    const scope: Scope = { testPrograms: [DATA.testProgram], lots: [...DATA.lots] };
    const sources = finalSourceWafers(FACILITY, DATA.device, scope.testPrograms, scope.lots);
    const rel = (a: number, b: number): number => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
    for (const p of need<WaferRow[]>(scenarioState, 'pWafers')) {
      const src = sources.find((s) => s.Lot_Sequence === p.Lot_Sequence && s.Wafer_ID === p.Wafer_ID);
      if (!src) continue;
      const lim = query(
        `select * from PAT_RulesWithLimits where DynamicWaferSequence=${src.Wafer_Sequence} and RuleId in (${ruleIds.join(',')}) order by ID desc`,
      );
      expect.soft(lim.length, `PAT limit rows of source ${src.Wafer_Sequence} for ${policy}'s rule`).toBeGreaterThan(0);
      const l = lim[0];
      const ol = waferOracle(src, rules).rules[0]?.limits;
      if (!l || !ol) continue;
      expect.soft(rel(Number(num(l.LowerPatLimit)), ol.lo), `low limit, source ${src.Wafer_Sequence}`).toBeLessThanOrEqual(1e-4);
      expect.soft(rel(Number(num(l.UpperPatLimit)), ol.hi), `high limit, source ${src.Wafer_Sequence}`).toBeLessThanOrEqual(1e-4);
    }
  },
);

Then('no P wafer has a stored PAT limit row', async ({ scenarioState }) => {
  for (const p of need<WaferRow[]>(scenarioState, 'pWafers'))
    expect.soft(count(`from PAT_RulesWithLimits where DynamicWaferSequence=${p.Wafer_Sequence}`), `PAT limit rows for P ${p.Wafer_Sequence}`).toBe(0);
});
