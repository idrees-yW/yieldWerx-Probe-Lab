/**
 * Automate Business Rules: 08 (dialog), 09 (automate on history), 11
 * (un-automate / delete), 12 (Run on Post PAT Wafers), 14 (No option, LOT
 * Completion). Truth: GDBN_AutomateBusinessRules, GDBN_Dashboard and WAFER
 * through src/core/oracle.ts.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { lit, num, query, type Row } from '@core/db';
import { DATA, PS, TP_RULE_DEFAULTS, isSuiteName, splitList } from '@core/gdbnFixtures';
import {
  automationIds,
  automationOutputViolations,
  automationProgress,
  dashboardRows,
  dashboardRowsForPolicy,
  gdbnInvariants,
  snapshotsDiff,
  snapshotWafers,
  waferFootprint,
  type WaferSnapshot,
  lotSequence,
  maxWaferSequence,
  originalWafers,
  sourceWafersOf,
  sqlNow,
  wafer,
  wafersOf,
  isRtAlias,
  rtWaferId,
  setRtWaferId,
} from '@core/oracle';
import { type AutomateBusinessRulesPage } from '@pages/index';
import { type AutomatePolicyDialog, type ConfirmationPopup, type PolicyDialog, type RuleDialog } from '@components/index';
import { recordGeneratedWafer } from '@core/generatedWafers';
import { PROJECT_ROOT } from '@core/paths';
import { predictGdbnDies } from '@core/gdbnPrediction';
import { Given, Then, When, expect } from './fixtures';

/** Upper bound for the background service to produce 20 G + 20 Z wafers (minutes, env-overridable). */
const AUTOMATION_TIMEOUT_MS = Number(process.env.GDBN_AUTOMATION_TIMEOUT_MIN ?? 45) * 60_000;
/** How long "no wafer is created ... within the polling window" observes (minutes, env-overridable). */
const NEGATIVE_WINDOW_MS = Number(process.env.GDBN_NEGATIVE_WINDOW_MIN ?? 5) * 60_000;

const guard = (name: string): void => expect(isSuiteName(name), `"${name}" is a suite (GDBN-REG-*) policy`).toBe(true);
const activePolicyId = (name: string): number => num(query(`select ID from GDBN_Policies where PolicyName = ${lit(name)} and IsActive = 1`)[0]?.ID);
const abrRows = (policy: string): Row[] => {
  const id = activePolicyId(policy);
  return Number.isFinite(id) ? query(`select * from GDBN_AutomateBusinessRules where PolicyID = ${id} order by ID`) : [];
};
const lotSeqs = (lots: string, tp: string = DATA.prebake): number[] => splitList(lots).map((l) => lotSequence(l, tp));
const activeGzCount = (lots: string): number =>
  num(query(`select count(*) n from WAFER where IsActive = 1 and Probing_Sequence in (-3, -4) and Lot_Sequence in (${lotSeqs(lots).join(',')})`)[0]?.n);

// ---------- 08 dialog ----------

Then(
  'the {string} tab shows the selection columns {string}, {string}, {string}, {string} and {string}',
  async ({ automateDialog }, tab: string, c1: string, c2: string, c3: string, c4: string, c5: string) => {
    expect(tab).toBe('Policy Selection');
    const cols = [c1, c2, c3, c4, c5];
    await expect(automateDialog.tab('Policy Selection')).toBeVisible();
    expect(await automateDialog.selectionColumnHeaders()).toEqual(cols);
  },
);

Then(
  'the {string} checkbox is displayed below the selection columns and before the {string} and {string} buttons',
  async ({ automateDialog }, label: string, save: string, cancel: string) => {
    expect([label, save, cancel]).toEqual(['Run on Post PAT Wafers', 'Save', 'Cancel']);
    await expect(automateDialog.postPatBlock).toContainText(label);
    await expect(automateDialog.postPat).toBeVisible();
    const table = await automateDialog.selectionTable.boundingBox();
    const box = await automateDialog.postPat.boundingBox();
    const saveBox = await automateDialog.saveButton.boundingBox();
    const cancelBox = await automateDialog.cancelButton.boundingBox();
    expect(table && box && saveBox && cancelBox, 'all four elements are laid out').toBeTruthy();
    expect((box as { y: number }).y, 'checkbox below the selection columns').toBeGreaterThanOrEqual((table as { y: number; height: number }).y + (table as { height: number }).height - 1);
    expect((box as { y: number }).y, 'checkbox above Save').toBeLessThan((saveBox as { y: number }).y);
    expect((box as { y: number }).y, 'checkbox above Cancel').toBeLessThan((cancelBox as { y: number }).y);
  },
);

Then('the {string} checkbox is unchecked', async ({ automateDialog }, label: string) => {
  expect(label).toBe('Run on Post PAT Wafers');
  await expect(automateDialog.postPat).not.toBeChecked();
});

When('the user opens the {string} tab', async ({ automateDialog }, tab: string) => {
  await automateDialog.tab(tab as 'E-mail Notifications').click();
  await expect(automateDialog.errorEmails).toBeVisible();
});

Then('the {string} field contains {string}', async ({ automateDialog }, field: string, value: string) => {
  expect(field).toBe('Error Email Addresses');
  await expect(automateDialog.errorEmails).toHaveValue(value);
});

Then('the {string} field is empty', async ({ automateDialog }, field: string) => {
  expect(field).toBe('Success Email Addresses');
  await expect(automateDialog.successEmails).toHaveValue('');
});

Then(/^the "([^"]+)" and "([^"]+)" fields each show the note "(.+)"$/, async ({ automateDialog }, a: string, b: string, note: string) => {
  expect([a, b]).toEqual(['Error Email Addresses', 'Success Email Addresses']);
  const text = await automateDialog.emailTabText();
  expect(text).toContain(a);
  expect(text).toContain(b);
  expect(text, 'the 500-character note').toContain(note.replace(/\s+/g, ' '));
  // The note states a 500-character limit; both fields must enforce it.
  for (const f of [automateDialog.errorEmails, automateDialog.successEmails]) await expect(f).toHaveAttribute('maxlength', '500');
});

Given('the count of GDBN_AutomateBusinessRules rows is read as the baseline', async ({ scenarioState }) => {
  scenarioState.set('abrCount', num(query('select count(*) n from GDBN_AutomateBusinessRules')[0]?.n));
});

When('the user leaves Facility, Work Center, Device, Test Program and Policies unselected', async ({ page }) => {
  for (const id of ['Facility', 'WorkCenter', 'DeviceName', 'TestProgram'])
    expect(await page.getByTestId('created-rule').getByTestId(id).evaluate((s: HTMLSelectElement) => s.selectedOptions.length), id).toBe(0);
});

When('the user clicks {string} on the Create Automate Business Policy Rule window', async ({ automateDialog }, button: string) => {
  expect(button).toBe('Save');
  await automateDialog.save();
});

Then('a validation message is shown', async ({ notifications, dialogLog }) => {
  await expect.poll(async () => [...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 15_000 }).toMatch(/\S/);
  expect([...(await notifications.texts()), ...dialogLog].join(' | ')).toMatch(/select|required/i);
});

Then('the Create Automate Business Policy Rule window stays open', async ({ automateDialog }) => {
  expect(await automateDialog.isOpen()).toBe(true);
});

Then('the count of GDBN_AutomateBusinessRules rows equals the baseline', async ({ scenarioState }) => {
  expect(num(query('select count(*) n from GDBN_AutomateBusinessRules')[0]?.n)).toBe(scenarioState.get('abrCount'));
});

// ---------- 09 / 12 create + automate ----------

When(
  'the user selects Facility {string}, Work Center {string}, Device {string}, Test Program {string} and Policy {string}',
  async ({ automateDialog }, facility: string, wc: string, device: string, tp: string, policy: string) => {
    guard(policy);
    await automateDialog.select(facility, wc, device, tp);
    await automateDialog.selectPolicy(policy);
  },
);

When('the {string} checkbox is left unchecked', async ({ automateDialog }, label: string) => {
  expect(label).toBe('Run on Post PAT Wafers');
  await expect(automateDialog.postPat).not.toBeChecked();
});

When('the user checks {string}', async ({ automateDialog, gdbnzDashboard }, label: string) => {
  if (label === 'Run on Post PAT Wafers') await automateDialog.postPat.check();
  else if (label === 'Show Inactive Wafers') await gdbnzDashboard.setShowInactive(true);
  else throw new Error(`No checkbox bound to "${label}"`);
});

Then(
  'the Automate Business Policy Rule for {string} appears in the Automate Business Rules list with its checkbox unticked',
  async ({ automatePage, automateDialog, notifications, dialogLog }, policy: string) => {
    const closed = await automateDialog.saveButton
      .waitFor({ state: 'hidden', timeout: 60_000 })
      .then(() => true)
      .catch(() => false);
    if (!closed)
      throw new Error(`Create Automate Business Policy Rule stayed open after Save: ${[...(await notifications.texts()), ...dialogLog, ...(await notifications.modalTexts()).filter((t) => /error|already|exist|automat/i.test(t)).map((t) => t.slice(0, 200))].join(' | ')}`);
    await automatePage.reload();
    await expect(automatePage.row(policy).first()).toBeVisible();
    expect(await automatePage.isTicked(policy)).toBe(false);
  },
);

Then(
  'GDBN_AutomateBusinessRules has exactly one row for policy {string} with IsActive = 1 and IsPatRequired = 0',
  async ({}, policy: string) => {
    const rows = abrRows(policy);
    expect(rows.length).toBe(1);
    expect([rows[0]?.IsActive, rows[0]?.IsPatRequired]).toEqual([true, false]);
  },
);

Then('the active GDBN_AutomateBusinessRules row for policy {string} has IsPatRequired = 1', async ({}, policy: string) => {
  const rows = abrRows(policy).filter((r) => r.IsActive === true);
  expect(rows.length).toBe(1);
  expect(rows[0]?.IsPatRequired).toBe(true);
});

When('the user ticks the checkbox for {string}', async ({ automatePage, confirmationPopup, scenarioState }, policy: string) => {
  guard(policy);
  if (!automatePage.url().includes('GDBNAutomate')) await automatePage.reload();
  scenarioState.set('automationTimestamp', scenarioState.get('automationTimestamp') ?? sqlNow());
  // source wafers must not change: fingerprint them before the automation can run
  scenarioState.set('sourceSnapshots', snapshotWafers(DATA.lots.flatMap((l) => originalWafers(l)).map((w) => w.seq)));
  expect(await automatePage.isTicked(policy), 'checkbox starts unticked').toBe(false);
  await automatePage.toggle(policy);
  await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
});

When('the user unticks the checkbox for {string}', async ({ automatePage, confirmationPopup }, policy: string) => {
  guard(policy);
  expect(await automatePage.isTicked(policy), 'checkbox starts ticked').toBe(true);
  await automatePage.toggle(policy);
  await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
});

Then(
  'a {string} popup offers {string}, {string} and {string} with their explanations of historical-wafer processing',
  async ({ confirmationPopup }, title: string, a: string, b: string, c: string) => {
    expect(title).toBe('Confirmation Required');
    // "offers": the set of choices (the app lays them out Cancel, No, Yes)
    expect((await confirmationPopup.buttonNames()).sort()).toEqual([a, b, c].sort());
    expect(await confirmationPopup.text()).toMatch(/historical/i);
  },
);

Then('a {string} popup offers {string} and {string}', async ({ confirmationPopup }, title: string, a: string, b: string) => {
  expect(title).toBe('Confirmation Required');
  await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
  expect((await confirmationPopup.buttonNames()).sort()).toEqual([a, b].sort());
});

Then('the checkbox for {string} is unticked', async ({ automatePage }, policy: string) => {
  await automatePage.reload();
  expect(await automatePage.isTicked(policy)).toBe(false);
});

Then(/^the checkbox for "([^"]+)" is (ticked|unticked) after the window refreshes$/, async ({ automatePage }, policy: string, state: string) => {
  await automatePage.reload();
  expect(await automatePage.isTicked(policy)).toBe(state === 'ticked');
});

Then('no GDBN_Dashboard row exists for policy {string}', async ({}, policy: string) => {
  const ids = abrRows(policy).map((r) => num(r.ID));
  expect(ids.length).toBeGreaterThan(0);
  expect(dashboardRows(`Automated_Policy_ID in (${ids.join(',')})`).length).toBe(0);
});

Then(/^a success message confirms the policy has been (automated|un-automated)$/, async ({ notifications, dialogLog }, what: string) => {
  await expect
    .poll(async () => [...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 60_000 })
    .toMatch(what === 'automated' ? /success[^|]*\bautomated/i : /success[^|]*un-?automated/i);
});

When(
  'the automation for policy {string} has produced a G and an active Z wafer for every source wafer of lots {string}',
  async ({ $testInfo }, policy: string, lots: string) => {
    $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
    const list = splitList(lots);
    await expect
      .poll(() => {
        const p = automationProgress(policy, list);
        return p.total > 0 && p.g === p.total && p.z === p.total ? 'done' : JSON.stringify(p);
      }, { timeout: AUTOMATION_TIMEOUT_MS, intervals: [30_000] })
      .toBe('done');
  },
);

Then(/^the automation output for policy "([^"]+)" is complete and correct for (\d+|every) source wafers?$/, async ({ scenarioState, $testInfo }, policy: string, count: string) => {
  const r = automationOutputViolations(policy, DATA.lots.slice());
  // "every": the source-wafer count is read from the database, never hard-coded (QA owner, 2026-11-24).
  const n = count === 'every' ? sourceWafersOf(DATA.prebake, DATA.lots.slice()).length : Number(count);
  expect(r.sourceWafers).toBe(n);
  const snaps = (scenarioState.get('sourceSnapshots') as WaferSnapshot[] | undefined) ?? [];
  expect(snaps.length, 'source wafers fingerprinted before automating').toBeGreaterThan(0);
  const unchanged = snapshotsDiff(snaps);
  // record generated wafers + table matrix (first G / Z pair as the representative footprint)
  const rows = dashboardRowsForPolicy(policy, 'New_Wafer_Sequence is not null');
  for (const d of rows) {
    const w = wafer(d.nw as number);
    recordGeneratedWafer({ scenario: $testInfo.title, kind: d.recordType === 'GDBN' ? 'G' : 'Z', waferSequence: w.seq, probingSequence: w.ps, lotId: w.lotId, waferId: w.waferId, sourceWaferSequence: d.src, policy: w.policy });
  }
  const g = rows.find((d) => d.recordType === 'GDBN');
  const z = rows.find((d) => d.recordType === 'GDBNZ' && d.nw !== null && wafer(d.nw).active);
  const matrix = [g, z].filter(Boolean).map((d) => ({ wafer: d?.nw, footprint: waferFootprint(d?.nw as number, d?.src as number, wafer(d?.nw as number).program) }));
  await $testInfo.attach('table verification matrix', { body: JSON.stringify(matrix, null, 1), contentType: 'application/json' });
  // which dies: every G wafer's re-binned dies = the SFM oracle's prediction on its source
  const whichDie: string[] = [];
  for (const d of rows.filter((x) => x.recordType === 'GDBN' && x.nw !== null && wafer(x.nw).active)) {
    const pred = predictGdbnDies(policy, d.src);
    const changed = gdbnInvariants(d.nw as number, d.src, PS.G, { policy, kind: 'GDBN' }).changed;
    if (!pred) whichDie.push(`G ${d.nw}: no rule for the prediction`);
    else {
      const extra = changed.filter((k) => !pred.gdbnDies.has(k));
      const missing = [...pred.gdbnDies].filter((k) => !changed.includes(k));
      if (extra.length || missing.length) whichDie.push(`G ${d.nw} vs source ${d.src}: oracle mismatch, re-binned not predicted [${extra.slice(0, 10).join(' ')}], predicted not re-binned [${missing.slice(0, 10).join(' ')}]`);
    }
  }
  expect([...r.violations, ...unchanged, ...whichDie]).toEqual([]);
});

Then('every superseded Probing_Sequence -4 wafer of lots {string} has IsActive = 0', async ({}, lots: string) => {
  const problems: string[] = [];
  for (const lot of splitList(lots))
    for (const o of originalWafers(lot)) {
      const z = wafersOf(lot, o.waferId, PS.Z);
      const active = z.filter((w) => w.active);
      if (z.length && active.length !== 1) problems.push(`lot ${lot} wafer ${o.waferId}: ${active.length} active of ${z.length} Z wafers`);
    }
  expect(problems).toEqual([]);
});

// ---------- 11 un-automate / delete ----------

Given('the count of active Probing_Sequence -3 and -4 wafers of lots {string} is read as the baseline', async ({ scenarioState }, lots: string) => {
  scenarioState.set('gzBaseline', activeGzCount(lots));
});

Then('GDBN_AutomateBusinessRules still has one row for policy {string} with IsActive = 1', async ({}, policy: string) => {
  expect(abrRows(policy).filter((r) => r.IsActive === true).length).toBe(1);
});

Then('the count of active Probing_Sequence -3 and -4 wafers of lots {string} equals the baseline', async ({ scenarioState }, lots: string) => {
  expect(activeGzCount(lots)).toBe(scenarioState.get('gzBaseline'));
});

When('the user clicks {string} for {string}', async ({ automatePage }, button: string, policy: string) => {
  guard(policy);
  expect(button).toBe('Delete');
  await automatePage.reload();
  await automatePage.clickDelete(policy);
});

Then('{string} no longer appears in the Automate Business Rules list', async ({ automatePage }, policy: string) => {
  await expect.poll(async () => (await automatePage.reload(), (await automatePage.names()).includes(policy)), { timeout: 60_000 }).toBe(false);
});

Then('the GDBN_AutomateBusinessRules row for policy {string} has IsActive = 0', async ({}, policy: string) => {
  const rows = abrRows(policy);
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.filter((r) => r.IsActive === true).length).toBe(0);
});

// ---------- 12 post PAT ----------

Given(
  'the number N of active Probing_Sequence -2 wafers of lots {string} for Test Program {string} is read and is greater than 0',
  async ({ scenarioState }, lots: string, tp: string) => {
    const n = num(query(`select count(*) n from WAFER where IsActive = 1 and Probing_Sequence = -2 and Lot_Sequence in (${lotSeqs(lots, tp).join(',')})`)[0]?.n);
    expect(n, 'active P (-2) wafers produced by the PAT regression (run it before this suite, README "Ordering")').toBeGreaterThan(0);
    scenarioState.set('N', n);
  },
);

Given('the automation timestamp is recorded', async ({ scenarioState }) => {
  scenarioState.set('automationTimestamp', sqlNow());
});

const gRowsSince = (policy: string, ts: string): ReturnType<typeof dashboardRowsForPolicy> =>
  dashboardRowsForPolicy(policy, `RecordType = 'GDBN' and New_Wafer_Sequence is not null and Date_Modified >= ${lit(ts)}`);

When(
  'the automation for policy {string} has produced N G wafers after the automation timestamp',
  async ({ scenarioState, $testInfo }, policy: string) => {
    $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
    const n = scenarioState.get('N') as number;
    const ts = scenarioState.get('automationTimestamp') as string;
    await expect.poll(() => gRowsSince(policy, ts).length, { timeout: AUTOMATION_TIMEOUT_MS, intervals: [30_000] }).toBe(n);
  },
);

Then(
  'every GDBN_Dashboard row with RecordType {string} for the policy after the automation timestamp has a source wafer with Probing_Sequence -2',
  async ({ scenarioState }, rt: string) => {
    expect(rt).toBe('GDBN');
    const rows = gRowsSince('GDBN-REG-Policy-TP', scenarioState.get('automationTimestamp') as string);
    expect(rows.length).toBe(scenarioState.get('N'));
    expect(rows.filter((r) => wafer(r.src).ps !== PS.P).map((r) => `${r.id}: source ${r.src} ps ${wafer(r.src).ps}`)).toEqual([]);
  },
);

Then('each of those G wafers satisfies the GDBN die invariants against its P source wafer', async ({ scenarioState }) => {
  const rows = gRowsSince('GDBN-REG-Policy-TP', scenarioState.get('automationTimestamp') as string);
  const v = rows.flatMap((r) => gdbnInvariants(r.nw as number, r.src, PS.G, { policy: 'GDBN-REG-Policy-TP', kind: 'GDBN' }).violations.map((x) => `G ${r.nw} vs P ${r.src}: ${x}`));
  expect(v).toEqual([]);
});

Then("each of those rows has Bin_Yield equal to its P source wafer's Yield and GdbnYield equal to its G wafer's Yield", async ({ scenarioState }) => {
  const rows = gRowsSince('GDBN-REG-Policy-TP', scenarioState.get('automationTimestamp') as string);
  const close = (a: number | null, b: number): boolean => a !== null && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
  const bad = rows
    .filter((r) => !close(r.binYield, wafer(r.src).yield) || !close(r.gdbnYield, wafer(r.nw as number).yield))
    .map((r) => `row ${r.id}: Bin_Yield ${r.binYield} vs P ${wafer(r.src).yield}; GdbnYield ${r.gdbnYield} vs G ${wafer(r.nw as number).yield}`);
  expect(bad).toEqual([]);
});

async function unautomateAndDelete(automatePage: AutomateBusinessRulesPage, popup: ConfirmationPopup, policy: string): Promise<void> {
  await automatePage.reload();
  if (await automatePage.isTicked(policy)) {
    await automatePage.toggle(policy);
    await popup.choose('Yes', false);
    await automatePage.reload();
  }
  await automatePage.clickDelete(policy);
  await popup.choose('Yes', false);
}

When(
  'the user un-automates and deletes the Automate Business Policy Rule for {string}',
  async ({ automatePage, confirmationPopup }, policy: string) => {
    guard(policy);
    await unautomateAndDelete(automatePage, confirmationPopup, policy);
  },
);

Then('no active GDBN_AutomateBusinessRules row exists for policy {string}', async ({}, policy: string) => {
  await expect.poll(() => abrRows(policy).filter((r) => r.IsActive === true).length, { timeout: 30_000 }).toBe(0);
});

// ---------- 14: No option and LOT Completion ----------

export async function createAutomation(
  automatePage: AutomateBusinessRulesPage,
  automateDialog: AutomatePolicyDialog,
  policy: string,
  tp: string,
): Promise<void> {
  await automatePage.reload();
  await automatePage.createButton.click();
  await automateDialog.waitOpen();
  await automateDialog.select(DATA.facility, DATA.workCenter, DATA.device, tp);
  await automateDialog.selectPolicy(policy);
  await automateDialog.save();
  await expect(automateDialog.saveButton).toBeHidden({ timeout: 60_000 });
}

Given(
  'the Automate Business Policy Rule for {string} exists unautomated',
  async ({ automatePage, automateDialog, confirmationPopup }, policy: string) => {
    guard(policy);
    expect(activePolicyId(policy), `active policy ${policy}`).toBeGreaterThan(0);
    if (!abrRows(policy).some((r) => r.IsActive === true)) await createAutomation(automatePage, automateDialog, policy, DATA.prebake);
    await automatePage.reload();
    if (await automatePage.isTicked(policy)) {
      await automatePage.toggle(policy);
      await confirmationPopup.choose('Yes', false);
      await automatePage.reload();
    }
    expect(await automatePage.isTicked(policy)).toBe(false);
  },
);

When(
  'the user ticks its checkbox and clicks {string} on the {string} popup',
  async ({ automatePage, confirmationPopup, scenarioState }, button: string, title: string) => {
    expect(title).toBe('Confirmation Required');
    scenarioState.set('automationTimestamp', sqlNow());
    await automatePage.toggle('GDBN-REG-Policy-TP');
    await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
    await confirmationPopup.choose(button as 'No', true);
  },
);

Then(
  'no new Probing_Sequence -3 wafer is created for lots {string} after the automation timestamp within the polling window',
  async ({ scenarioState, $testInfo }, lots: string) => {
    $testInfo.setTimeout(NEGATIVE_WINDOW_MS + 10 * 60_000);
    const before = num(query(`select max(Wafer_Sequence) m from WAFER`)[0]?.m);
    const deadline = Date.now() + NEGATIVE_WINDOW_MS;
    const count = (): number =>
      num(query(`select count(*) n from WAFER where Probing_Sequence = -3 and Wafer_Sequence > ${before} and Lot_Sequence in (${lotSeqs(lots).join(',')})`)[0]?.n);
    // Observes the whole window; any G wafer appearing fails immediately.
    await expect.poll(() => (count() > 0 ? 'created' : Date.now() >= deadline ? 'window over' : 'watching'), { timeout: NEGATIVE_WINDOW_MS + 60_000, intervals: [15_000] }).toBe('window over');
    expect(count()).toBe(0);
    scenarioState.set('noneBefore', before);
  },
);

// ---------- real-time upload (14, TC-GDBN-REG-042) ----------
// QA owner (2026-11-24): real-time data = an existing CUSTOMER X wafer re-uploaded under a NEW wafer id, in the same
// facility / work center / device / test program / lot; the policy is automated with "No" first, then the upload.
// The upload happens outside the web app (desktop upload) through the command in GDBN_UPLOAD_CMD
// (web-modules/shared/realtime/upload.mjs): `--tp <tp> --lot <lot> --src-wafer <n> --new-wafer <id>`; it prints the
// new wafer's Wafer_Sequence on its last stdout line. Uploaded wafers are listed in reports/realtime-uploads.json for
// the cleanup (they are real wafers, not web wafers).

/** Source wafer that is re-uploaded; new wafer ids 51-59 cannot collide with lots 73631/73632 (wafers 1-10). */
const UPLOAD_SOURCE_WAFER = '1';

export function uploadWafer(tp: string, lot: string, newWaferId: string, sourceWafer: string = UPLOAD_SOURCE_WAFER, reprobe = false): number {
  const cmd = process.env.GDBN_UPLOAD_CMD;
  if (!cmd) throw new Error('set GDBN_UPLOAD_CMD to the real-time upload command (node web-modules/shared/realtime/upload.mjs); this step uploads a wafer');
  // an alias ("RT1") takes the lot's next free wafer id in the lot's own format; a re-probe re-uses the alias's id
  const alias = isRtAlias(newWaferId) ? newWaferId : null;
  const idArg = alias && !reprobe ? 'auto' : rtWaferId(newWaferId);
  const out = execFileSync(cmd, ['--tp', tp.toLowerCase(), '--lot', lot, '--src-wafer', sourceWafer, '--new-wafer', idArg, ...(reprobe ? ['--reprobe'] : [])], {
    encoding: 'utf8',
    shell: true,
    timeout: 30 * 60_000,
  });
  const actualId = (out.match(/^WAFER_ID=(.+?)\s*$/m)?.[1] ?? idArg).trim();
  if (alias && !reprobe) setRtWaferId(alias, actualId);
  const last = out.trim().split(/\r?\n/).pop() ?? '';
  // run 2026-12-08 (TC-042): the last line looked like "9042" but did not parse inside the Playwright worker (invisible
  // characters), so the upload was neither used nor recorded. Strip control/escape characters and take the trailing
  // number; if that still fails, read the new wafer's Wafer_Sequence from the database (lot + new wafer id).
  // eslint-disable-next-line no-control-regex
  const digits = last.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/[^\x20-\x7e]/g, '').match(/(\d+)\s*$/)?.[1];
  let seq = Number(digits ?? NaN);
  if (!Number.isInteger(seq) || seq <= 0) {
    const row = query(
      `select max(w.Wafer_Sequence) s from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
        where l.Facility_ID = 'CUSTOMER X' and l.Lot_ID = '${lot.replace(/'/g, "''")}' and l.Program_Name = '${tp.toUpperCase().replace(/'/g, "''")}' and w.Wafer_ID = '${actualId.replace(/'/g, "''")}'`,
    )[0];
    seq = Number(row?.s ?? NaN);
  }
  if (!Number.isInteger(seq) || seq <= 0) throw new Error(`GDBN_UPLOAD_CMD did not print a Wafer_Sequence on its last line: ${JSON.stringify(last)}`);
  const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
  const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
  list.push({ at: new Date().toISOString(), tp, lot, sourceWafer, newWafer: actualId, alias, reprobe, waferSequence: seq });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list, null, 1));
  return seq;
}

When(
  'one CUSTOMER X \\/ WAFER SORT \\/ 4670 \\/ PREBAKE wafer of lot {string} is uploaded again under the new wafer id {string}',
  async ({ scenarioState }, lot: string, newWaferId: string) => {
    const seq = uploadWafer(DATA.prebake, String(lot), String(newWaferId));
    const w = wafer(seq);
    expect([w.lotId, w.waferId, w.program], `uploaded wafer ${seq}`).toEqual([String(lot), rtWaferId(String(newWaferId)), DATA.prebake]);
    scenarioState.set('uploadedSeq', seq);
  },
);

Then('exactly one active Probing_Sequence -3 wafer is created for lot {string} wafer {string}', async ({ scenarioState, $testInfo }, lot: string, waferId: string) => {
  $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
  await expect
    .poll(() => wafersOf(String(lot), String(waferId), PS.G).filter((w) => w.active).length, { timeout: AUTOMATION_TIMEOUT_MS, intervals: [30_000] })
    .toBe(1);
  scenarioState.set('uploadedG', (wafersOf(String(lot), String(waferId), PS.G).find((w) => w.active) as { seq: number }).seq);
});

Then('it satisfies the GDBN die invariants against the uploaded wafer', async ({ scenarioState }) => {
  const g = scenarioState.get('uploadedG') as number;
  const src = scenarioState.get('uploadedSeq') as number;
  // Automated G / Z wafers are saved with WAFER.SourceWaferSequence NULL (every automated G and Z wafer, runs 2026-12-01
  // and 2026-12-09; Manual MG / MZ wafers carry it). The link to the source is the GDBN_Dashboard row
  // (New_Wafer_Sequence -> Wafer_Sequence), the same truth TC-033 uses.
  const link = dashboardRows(`New_Wafer_Sequence = ${g} and RecordType = 'GDBN'`);
  console.log(`[realtime] G wafer ${g}: WAFER.SourceWaferSequence=${String(wafer(g).source)}, GDBN_Dashboard source=${link.map((d) => d.src).join(',')}`);
  expect(link.map((d) => d.src), `G wafer ${g} is built from the uploaded wafer ${src} (GDBN_Dashboard)`).toEqual([src]);
  expect(gdbnInvariants(g, src, PS.G, { policy: 'GDBN-REG-Policy-TP', kind: 'GDBN' }).violations).toEqual([]);
});

Given('LOT.WIP is 0 for CUSTOMER X lots {string}', async ({}, lots: string) => {
  for (const tp of [DATA.prebake, DATA.postbake])
    for (const ls of lotSeqs(lots, tp)) expect(num(query(`select WIP w from LOT where Lot_Sequence = ${ls}`)[0]?.w), `LOT ${ls} (${tp}) WIP`).toBe(0);
});

Given(
  'the rule {string} with GDBN-Z trigger {string} and policy {string} exist for Test Program {string}',
  async ({ rulesPage, ruleDialog, policiesPage, policyDialog }, rule: string, trigger: string, policy: string, tp: string) => {
    guard(rule);
    guard(policy);
    if (!query(`select ID from GDBN_Rules where Rule_Name = ${lit(rule)} and IsActive = 1`).length) {
      await rulesPage.goto();
      await rulesPage.newRuleButton.click();
      await ruleDialog.waitOpen();
      await ruleDialog.fill({ ...TP_RULE_DEFAULTS, name: rule, testProgram: tp, gdbnzTrigger: trigger });
      await (ruleDialog as RuleDialog).waitForBinLookups();
      await ruleDialog.save();
      await expect.poll(() => query(`select ID from GDBN_Rules where Rule_Name = ${lit(rule)} and IsActive = 1`).length, { timeout: 60_000 }).toBe(1);
    }
    const r = query(`select IsGDBNZAfterLotComplete l, Test_Program tp from GDBN_Rules where Rule_Name = ${lit(rule)} and IsActive = 1`)[0] as Row;
    expect([r.l, r.tp]).toEqual([/LOT Completion/i.test(trigger), tp]);
    if (!Number.isFinite(activePolicyId(policy))) {
      await policiesPage.goto();
      await policiesPage.newPolicyButton.click();
      await (policyDialog as PolicyDialog).waitOpen();
      await policyDialog.setName(policy);
      await policyDialog.setType('Test Program');
      await policyDialog.setDevice(DATA.device);
      await policyDialog.setTestProgram(tp);
      await policyDialog.setBinType('Hard Bin');
      await policyDialog.selectRule(rule);
      await policyDialog.save();
      await expect.poll(() => activePolicyId(policy), { timeout: 60_000 }).toBeGreaterThan(0);
    }
  },
);

When(
  'the user automates {string} for Facility {string}, Work Center {string}, Device {string}, Test Program {string} with {string}',
  async ({ automatePage, automateDialog, confirmationPopup, scenarioState }, policy: string, facility: string, wc: string, device: string, tp: string, choice: string) => {
    guard(policy);
    expect([facility, wc, device]).toEqual([DATA.facility, DATA.workCenter, DATA.device]);
    await createAutomation(automatePage, automateDialog, policy, tp);
    await automatePage.reload();
    scenarioState.set('automationTimestamp', sqlNow());
    scenarioState.set('maxBefore', maxWaferSequence());
    await automatePage.toggle(policy);
    await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
    await confirmationPopup.choose(choice as 'Yes', true);
  },
);

Then(
  'each of the {int} POSTBAKE source wafers of lots {string} gets exactly one active Probing_Sequence -3 wafer',
  async ({ $testInfo }, n: number, lots: string) => {
    $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
    const list = splitList(lots);
    const sources = list.flatMap((l) => originalWafers(l, DATA.postbake));
    expect(sources.length).toBe(n);
    const perWafer = (): string =>
      sources.map((s) => wafersOf(s.lotId, s.waferId, PS.G, DATA.postbake).filter((w) => w.active).length).join(',');
    await expect.poll(perWafer, { timeout: AUTOMATION_TIMEOUT_MS, intervals: [30_000] }).toBe(sources.map(() => '1').join(','));
  },
);

Then(
  'no Probing_Sequence -4 wafer is created for the POSTBAKE wafers of lots {string} within the polling window',
  async ({ scenarioState, $testInfo }, lots: string) => {
    $testInfo.setTimeout(NEGATIVE_WINDOW_MS + 10 * 60_000);
    const before = scenarioState.get('maxBefore') as number;
    const ls = lotSeqs(lots, DATA.postbake);
    const deadline = Date.now() + NEGATIVE_WINDOW_MS;
    const z = (): number =>
      num(query(`select count(*) n from WAFER where Probing_Sequence = -4 and Lot_Sequence in (${ls.join(',')}) and Wafer_Sequence > ${before}`)[0]?.n);
    await expect.poll(() => (z() > 0 ? 'created' : Date.now() >= deadline ? 'window over' : 'watching'), { timeout: NEGATIVE_WINDOW_MS + 60_000, intervals: [15_000] }).toBe('window over');
  },
);

Then(
  'no GDBN_Dashboard row with RecordType {string} and Status {string} exists for policy {string}',
  async ({}, rt: string, status: string, policy: string) => {
    const ids = automationIds(policy);
    expect(ids.length).toBeGreaterThan(0);
    expect(dashboardRows(`Automated_Policy_ID in (${ids.join(',')}) and RecordType = ${lit(rt)} and Status = ${lit(status)}`).length).toBe(0);
  },
);
