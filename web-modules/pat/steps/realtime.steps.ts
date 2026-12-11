/**
 * Real-time upload — 08-pat-realtime-upload (TC-PAT-REG-043..047, tag
 * @realtime-upload, run separately with `npm run pat:realtime`).
 *
 * Loading new wafer data, re-probing a wafer and hard-deleting enqueued
 * wafers are done outside the web app (desktop loader / real-time loader /
 * desktop Delete Data), so each is an environment hook (README "Real-time
 * upload hooks"):
 *   PAT_UPLOAD_CMD <kind> [args]  — kind: new-lot | same-parameters |
 *     additional-parameters | reprobe <lot> <wafer> | large ; prints the
 *     affected Lot_ID on its last stdout line
 *   PAT_HARD_DELETE_CMD <lot>     — desktop hard delete of the lot's wafers
 *   PAT_SERVICE_LOG_DIR / GDBN_SERVICE_LOG_DIR / WEB_LOG_DIR — log folders
 *   PAT_047_GDBN_POLICY           — the GDBN suite's GDBN-REG-* policy to automate
 */
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { q, query } from '@core/db';
import { clearWebWafers, errorLines, runHook, serviceLogLines } from '@core/environment-hooks';
import { finalSourceWafers, generatedWafers, policyRules, waferOracle, type WaferRow } from '@core/oracle';
import { DATA, P_WAFER_PS } from '@core/suite';
import { pollFor } from '@core/waits';
import { expect, Given, test, Then, When } from './fixtures';
import { assertWaferWritesAllowed } from './manual-pat.steps';
import { need } from './support';

const FACILITY = 'CUSTOMER X';
const MINUTES = Number(process.env.PAT_SERVICE_TIMEOUT_MINUTES ?? 45);

function lotSeqs(lots: readonly string[], tps: readonly string[] = [DATA.testProgram]): number[] {
  return query<{ s: number }>(
    `select Lot_Sequence s from LOT where Facility_ID=${q(FACILITY)} and Part_Type=${q(DATA.device)} and Program_Name in (${tps.map(q).join(',')}) and Lot_ID in (${lots.map(q).join(',')})`,
  ).map((r) => Number(r.s));
}

function lastLine(out: string): string {
  const lines = out.trim().split(/\r?\n/);
  return (lines[lines.length - 1] ?? '').trim();
}

async function ensureAutomated(automatePage: import('@pages/AutomateBusinessRulesPage').AutomateBusinessRulesPage, policy: string, choice: 'Yes' | 'No'): Promise<void> {
  assertWaferWritesAllowed(`automating ${policy} with "${choice}"`);
  const has = query(`select a.ID from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName=${q(policy)} and a.IsActive=1`).length;
  await automatePage.goto();
  if (!has) {
    await automatePage.openCreate();
    await automatePage.selectFacility(FACILITY);
    await automatePage.selectTestProgram(DATA.testProgram);
    await automatePage.selectPolicy(policy);
    await automatePage.save();
    await automatePage.goto();
  }
  if (!(await automatePage.isTicked(policy))) {
    const dlg = await automatePage.toggle(policy);
    await expect(dlg).toContainText('historical');
    await automatePage.confirm(choice);
    await automatePage.dialogs.waitForToast(/automated/i, 30_000);
  }
}

function pCount(lots: readonly string[], tps?: readonly string[]): number {
  return generatedWafers(lotSeqs(lots, tps), P_WAFER_PS).length;
}

/** Active P wafers generated from one source wafer (same lot and Wafer_ID). */
const pOf = (w: WaferRow): WaferRow[] => generatedWafers([w.Lot_Sequence], P_WAFER_PS).filter((p) => p.Wafer_ID === w.Wafer_ID);

/** Every test-uploaded wafer is recorded so the final cleanup deletes it (clear-web-wafers.mjs --uploads). */
function recordUpload(seq: number): void {
  const file = path.join(process.cwd(), 'reports', 'realtime-uploads.json');
  const all: number[] = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as number[]) : [];
  if (!all.includes(seq)) all.push(seq);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(all));
}

// ---- 043
Given(/^"([^"]+)" is automated with "No" and no P wafer exists for lots 73631 and 73632$/, async ({ automatePage, scenarioState }, policy: string) => {
  if (pCount(DATA.lots, ['PREBAKE', 'POSTBAKE'])) clearWebWafers('PAT realtime: before 043');
  expect(pCount(DATA.lots, ['PREBAKE', 'POSTBAKE'])).toBe(0);
  await ensureAutomated(automatePage, policy, 'No');
  scenarioState.set('policy', policy);
  scenarioState.set('runStart', new Date());
});

// Same-lot real-time rule (QA owner 2026-11-24; amendment 2026-11-26): an existing wafer re-uploaded under a new id.
When(
  /^CUSTOMER X \/ WAFER SORT \/ 4670 \/ PREBAKE wafer "([^"]+)" of lot "([^"]+)" is uploaded again under the new wafer id "([^"]+)"$/,
  async ({ scenarioState }, src: string, lot: string, newId: string) => {
    expect(lastLine(runHook('PAT_UPLOAD_CMD', ['rewafer', lot, src, newId]))).toBe(lot);
    const up = finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], [lot]).find((w) => w.Wafer_ID === newId);
    expect(up, `uploaded wafer ${lot}/${newId} in WAFER`).toBeDefined();
    scenarioState.set('newLot', lot);
    scenarioState.set('uploaded', up);
    recordUpload((up as WaferRow).Wafer_Sequence);
  },
);

When('the PAT service has finished processing the uploaded wafer', async ({ scenarioState }) => {
  const up = need<WaferRow>(scenarioState, 'uploaded');
  test.info().setTimeout(test.info().timeout + MINUTES * 60_000);
  await pollFor(() => (pOf(up).length >= 1 ? true : undefined), { timeout: MINUTES * 60_000, interval: 15_000, message: `P wafer for uploaded ${up.Lot_ID}/${up.Wafer_ID}` });
});

Then(/^exactly one new P wafer \(Probing_Sequence -2\) exists, for lot "([^"]+)" wafer "([^"]+)"$/, async ({ scenarioState }, lot: string, wid: string) => {
  const up = need<WaferRow>(scenarioState, 'uploaded');
  expect([up.Lot_ID, up.Wafer_ID]).toEqual([lot, wid]);
  expect(pOf(up).length).toBe(1);
});

Then('its Good_Count and Yield equal the static-seed oracle for the uploaded wafer', async ({ scenarioState }) => {
  const up = need<WaferRow>(scenarioState, 'uploaded');
  const p = pOf(up)[0] as WaferRow;
  const o = waferOracle(up, policyRules(need<string>(scenarioState, 'policy')));
  expect.soft(Number(p.Good_Count), 'P Good_Count').toBe(o.good);
  expect.soft(Math.round(Number(p.Yield) * 100) / 100, 'P Yield').toBe(Math.round(o.yield * 100) / 100);
});

/** Real-time uploads of this scenario (QA owner 2026-11-30: real-time = automate "No"; only these may get P/G/Z wafers). */
const rtList = (scenarioState: Map<string, unknown>): WaferRow[] => [
  ...((scenarioState.get('uploaded') ? [scenarioState.get('uploaded')] : []) as WaferRow[]),
  ...((scenarioState.get('rtUploads') as WaferRow[] | undefined) ?? []),
];

Then('no P wafer exists for any historical wafer of lots 73631 and 73632', async ({ scenarioState }) => {
  const ups = rtList(scenarioState);
  const ps = generatedWafers(lotSeqs(DATA.lots, ['PREBAKE', 'POSTBAKE']), P_WAFER_PS).filter((p) => !ups.some((u) => p.Lot_Sequence === u.Lot_Sequence && p.Wafer_ID === u.Wafer_ID));
  expect(ps.map((p) => `${p.Lot_ID}/${p.Wafer_ID}`)).toEqual([]);
});

/** next free numeric wafer ids in lot 73631 PREBAKE (real-time data = an existing wafer re-uploaded under a new id) */
function nextWaferIds(n: number): string[] {
  const used = new Set(finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], ['73631']).map((w) => String(w.Wafer_ID)));
  const out: string[] = [];
  for (let k = 61; out.length < n; k++) if (!used.has(String(k))) out.push(String(k));
  return out;
}

/** re-wafer n CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafers of lot 73631 through the Upload Service (PAT_UPLOAD_CMD rewafer) */
function rtUpload(scenarioState: Map<string, unknown>, n: number, srcStart = 1): WaferRow[] {
  const rows: WaferRow[] = [];
  nextWaferIds(n).forEach((id, i) => {
    const src = String(((srcStart - 1 + i) % 10) + 1);
    expect(lastLine(runHook('PAT_UPLOAD_CMD', ['rewafer', '73631', src, id]))).toBe('73631');
    const up = finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], ['73631']).find((w) => String(w.Wafer_ID) === id);
    expect(up, `uploaded wafer 73631/${id} in WAFER`).toBeDefined();
    recordUpload((up as WaferRow).Wafer_Sequence);
    rows.push(up as WaferRow);
  });
  scenarioState.set('rtUploads', [...((scenarioState.get('rtUploads') as WaferRow[] | undefined) ?? []), ...rows]);
  return rows;
}

async function waitRt(ups: WaferRow[], ps: number[] = [P_WAFER_PS]): Promise<void> {
  test.info().setTimeout(test.info().timeout + MINUTES * 60_000);
  await pollFor(
    () => (ups.every((u) => ps.every((x) => generatedWafers([u.Lot_Sequence], x).some((g) => g.Wafer_ID === u.Wafer_ID))) ? true : undefined),
    { timeout: MINUTES * 60_000, interval: 15_000, message: `generated wafers (${ps.join(',')}) of ${ups.length} real-time upload(s)` },
  );
}

When(/^the PAT service has finished processing(?: it)?$/, async ({ scenarioState }) => {
  await waitRt(rtList(scenarioState));
});


// ---- real-time on the basis of historical data (QA owner 2026-12-01): automate "Yes", the historical wafers get their
// web wafers, then new data is uploaded; historical AND real-time wafers must have web wafers.
// Multi-probe rule (QA owner 2026-12-01, all web modules): the web wafer is built on the FINAL probe, i.e. the merged
// wafer "M" (Probing_Sequence -1) of a multi-probed wafer, probe 1 otherwise; it is a normal P / G / Z wafer either way
// (MP / MG / MZ are Manual PAT / GDBN wafers). A later probe recreates the web wafer on it; the earlier one goes inactive.
// Automated web wafers carry no WAFER.SourceWaferSequence: the link to the source is the module's dashboard row.
type Kind = 'P' | 'G' | 'Z';
const KIND: Record<Kind, { ps: number; table: string; col: string }> = {
  P: { ps: -2, table: 'PAT_Dashboard', col: 'PAT_Wafer_Sequence' },
  G: { ps: -3, table: 'GDBN_Dashboard', col: 'New_Wafer_Sequence' },
  Z: { ps: -4, table: 'GDBN_Dashboard', col: 'New_Wafer_Sequence' },
};

/** Source wafer of an automated web wafer, from its dashboard row (null when no row names it). */
function dashboardSource(k: Kind, webSeq: number): number | null {
  const r = query<{ s: number }>(`select top 1 Wafer_Sequence s from ${KIND[k].table} where ${KIND[k].col}=${webSeq} order by ID desc`)[0];
  return r ? Number(r.s) : null;
}

/** Problems with the web wafers of one (final) source wafer: exactly one active web wafer per kind, built on it. */
function webProblems(w: WaferRow, kinds: readonly Kind[]): string[] {
  const out: string[] = [];
  for (const k of kinds) {
    const rows = query<{ s: number }>(
      `select Wafer_Sequence s from WAFER where Lot_Sequence=${w.Lot_Sequence} and Wafer_ID=${q(String(w.Wafer_ID))} and Probing_Sequence=${KIND[k].ps} and isnull(IsActive,1)=1`,
    );
    const tag = `${w.Lot_ID}/${w.Wafer_ID} ${k}`;
    if (rows.length !== 1) out.push(`${tag}: ${rows.length} active web wafers (${rows.map((r) => r.s).join(' ')})`);
    else if (k !== 'Z') {
      const src = dashboardSource(k, Number(rows[0]?.s));
      if (src !== Number(w.Wafer_Sequence)) out.push(`${tag}: web wafer ${rows[0]?.s} built from ${src ?? 'no dashboard row'}, final probe is ${w.Wafer_Sequence} (Probing_Sequence ${w.Probing_Sequence})`);
    }
  }
  return out;
}

const historicalPrebake = (): WaferRow[] => finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], DATA.lots);

async function waitWeb(ws: WaferRow[], kinds: readonly Kind[], label: string, minutes = MINUTES): Promise<void> {
  test.info().setTimeout(test.info().timeout + minutes * 60_000);
  await pollFor(() => (ws.every((w) => webProblems(w, kinds).every((p) => !/: 0 active web wafers/.test(p))) ? true : undefined), {
    timeout: minutes * 60_000,
    interval: 15_000,
    message: `${kinds.join('/')} web wafers for ${ws.length} ${label} wafer(s)`,
  });
}

/** Records every WAFER row of a lot / Wafer_ID (all probes and the merged wafer) for the cleanup pass. */
function recordAllOf(w: WaferRow): void {
  for (const r of query<{ s: number }>(`select Wafer_Sequence s from WAFER where Lot_Sequence=${w.Lot_Sequence} and Wafer_ID=${q(String(w.Wafer_ID))} and Probing_Sequence>=-1`))
    recordUpload(Number(r.s));
}

Given(/^"([^"]+)" is automated with "Yes" and every historical PREBAKE wafer of lots 73631 and 73632 has its PAT wafer$/, async ({ automatePage, scenarioState }, policy: string) => {
  await ensureAutomated(automatePage, policy, 'Yes');
  scenarioState.set('policy', policy);
  scenarioState.set('runStart', new Date());
  const hist = historicalPrebake();
  scenarioState.set('historical', hist);
  await waitWeb(hist, ['P'], 'historical PREBAKE');
});

Then('every historical PREBAKE wafer of lots 73631 and 73632 still has exactly one active PAT wafer on its final probe', async ({ scenarioState }) => {
  await waitWeb(need<WaferRow[]>(scenarioState, 'historical'), ['P'], 'historical PREBAKE');
  expect(need<WaferRow[]>(scenarioState, 'historical').flatMap((w) => webProblems(w, ['P']))).toEqual([]);
});

// ---- 044
Given('a first real-time upload into lot 73631 is still being processed', async ({ scenarioState }) => {
  const first = rtUpload(scenarioState, 3, 1);
  expect.soft(first.filter((u) => pOf(u).length > 0).length, 'first upload still processing (not every P wafer yet)').toBeLessThan(first.length);
});

When(/^a CUSTOMER X \/ 4670 \/ PREBAKE file (with the same parameters as lots 73631\/73632|that adds parameters not present in lots 73631\/73632) is uploaded into lot 73631 under a new wafer id$/, async ({ scenarioState }, variant: string) => {
  // TODO(data): no STDF adding parameters absent from lots 73631/73632 is staged yet; that variant fails here explicitly
  if (!variant.startsWith('with the same')) throw new Error('TODO(data): no CUSTOMER X / 4670 / PREBAKE STDF with additional parameters is available for the real-time upload');
  const [up] = rtUpload(scenarioState, 1, 4);
  scenarioState.set('uploaded', up);
  scenarioState.set('newLot', '73631');
});

Then('every wafer uploaded in real time, including the one uploaded during processing, has exactly one P wafer', async ({ scenarioState }) => {
  for (const u of rtList(scenarioState)) expect.soft(pOf(u).length, `P wafer for uploaded ${u.Lot_ID}/${u.Wafer_ID}`).toBe(1);
});

Then("the uploaded wafer's P wafer Good_Count equals the per-wafer dynamic oracle for T1", async ({ scenarioState }) => {
  const up = need<WaferRow>(scenarioState, 'uploaded');
  const p = pOf(up)[0];
  expect(p, `P wafer for uploaded ${up.Lot_ID}/${up.Wafer_ID}`).toBeDefined();
  expect(Number((p as WaferRow).Good_Count)).toBe(waferOracle(up, policyRules(need<string>(scenarioState, 'policy'))).good);
});

// ---- 045
Given('a real-time uploaded wafer X of lot 73631 has its P wafer', async ({ scenarioState }) => {
  const [x] = rtUpload(scenarioState, 1, 2);
  await waitRt([x as WaferRow]);
  scenarioState.set('waferX', x);
  scenarioState.set('waferXFirstP', pOf(x as WaferRow));
});

When('a re-probe of wafer X is uploaded', async ({ scenarioState }) => {
  const x = need<WaferRow>(scenarioState, 'waferX');
  // a re-probe = the same lot / wafer id uploaded again (a second probe of wafer X)
  runHook('PAT_UPLOAD_CMD', ['reprobe', x.Lot_ID, '3', String(x.Wafer_ID)]);
  await pollFor(
    () => (finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], [x.Lot_ID]).find((w) => w.Wafer_ID === x.Wafer_ID && w.Wafer_Sequence !== x.Wafer_Sequence) ? true : undefined),
    { timeout: 10 * 60_000, interval: 5_000, message: `re-probe of ${x.Lot_ID}/${x.Wafer_ID} in WAFER` },
  );
  recordAllOf(x);
});

When('the PAT service has finished processing the re-probe', async ({ scenarioState }) => {
  const x = need<WaferRow>(scenarioState, 'waferX');
  test.info().setTimeout(test.info().timeout + 20 * 60_000);
  const fin = await pollFor(
    () => {
      const f = finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], [x.Lot_ID]).find((w) => w.Wafer_ID === x.Wafer_ID) as WaferRow;
      return f.Wafer_Sequence !== x.Wafer_Sequence && pOf(x).some((p) => dashboardSource('P', p.Wafer_Sequence) === f.Wafer_Sequence) ? f : undefined;
    },
    { timeout: 20 * 60_000, interval: 15_000, message: `P wafer on the final probe of ${x.Lot_ID}/${x.Wafer_ID}` },
  );
  scenarioState.set('waferXFinal', fin);
  recordAllOf(x);
});

Then(/^wafer X has exactly one active P wafer \(Probing_Sequence -2\), built from its merged final probe$/, async ({ scenarioState }) => {
  const fin = need<WaferRow>(scenarioState, 'waferXFinal');
  expect(fin.Probing_Sequence, `final probe of ${fin.Lot_ID}/${fin.Wafer_ID} is the merged wafer`).toBe(-1);
  expect(webProblems(fin, ['P'])).toEqual([]);
});

Then('the P wafer created from its first probe is no longer active', async ({ scenarioState }) => {
  const x = need<WaferRow>(scenarioState, 'waferX');
  const first = need<WaferRow[]>(scenarioState, 'waferXFirstP').map((p) => p.Wafer_Sequence);
  expect(first.length, 'P wafer of the first probe recorded').toBeGreaterThan(0);
  expect(pOf(x).filter((p) => first.includes(p.Wafer_Sequence)).map((p) => p.Wafer_Sequence), 'first-probe P wafer still active').toEqual([]);
});

Then(/^PAT_AutomateBusinessRules for "([^"]+)" keeps an automated Status$/, async ({}, policy: string) => {
  const rows = query(`select a.Status from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName=${q(policy)} and a.IsActive=1`);
  expect(rows[0]?.Status).toBe('Active');
});

// ---- 046 (QA owner 2026-12-01: automated; minimize the deletion time)
// A lone upload is picked up within about 1 s, so the uploads are queued behind the historical backlog of a device-level
// "Yes" automation (both test programs, ~2.3 s per wafer). The Delete Data dialog is opened and filled BEFORE that, so
// the hard delete is only DB mark + Search + Delete + Yes (clear-web-wafers.mjs --prepare / --prepared --uploads-only).
const CLEAR = (): string => path.join(process.cwd(), '..', 'shared', 'clear-web-wafers.mjs');
const UPLOAD_SERVICE = (): string => path.join(process.cwd(), '..', 'shared', 'realtime', 'upload-service.mjs');

Given('the desktop Delete Data dialog is open and prepared for a hard delete', async () => {
  execFileSync(process.execPath, [CLEAR(), '--prepare', '--reason', 'TC-PAT-REG-046 prepare'], { stdio: 'inherit' });
});

Given(
  /^"([^"]+)" is automated with "Yes" and the PAT service is processing the historical wafers of lots 73631 and 73632$/,
  async ({ automatePage, scenarioState }, policy: string) => {
    await ensureAutomated(automatePage, policy, 'Yes');
    scenarioState.set('policy', policy);
    scenarioState.set('runStart', new Date());
    scenarioState.set('historical', historicalPrebake());
  },
);

Given('wafers of a new real-time upload are enqueued behind the historical wafers', async ({ scenarioState }) => {
  // drop the files in PARALLEL (one after another costs ~20 s each and the backlog would be gone)
  const ids = nextWaferIds(3);
  const run = (id: string, src: number): Promise<string> =>
    new Promise((resolve, reject) =>
      execFile(process.execPath, [UPLOAD_SERVICE(), '--tp', 'prebake', '--lot', '73631', '--src-wafer', String(src), '--new-wafer', id], { encoding: 'utf8' }, (e, out) =>
        e ? reject(e) : resolve(out),
      ),
    );
  await Promise.all(ids.map((id, i) => run(id, i + 1)));
  const rows = ids.map((id) => finalSourceWafers(FACILITY, DATA.device, [DATA.testProgram], ['73631']).find((w) => String(w.Wafer_ID) === id) as WaferRow);
  for (const r of rows) {
    expect(r, 'uploaded wafer in WAFER').toBeDefined();
    recordAllOf(r);
  }
  // enqueued = loaded but not processed yet: no P wafer for any of them at this moment
  expect(rows.filter((r) => pOf(r).length > 0).map((r) => r.Wafer_ID), 'uploads already processed (not enqueued)').toEqual([]);
  scenarioState.set('enqueued', rows);
});

When('those enqueued wafers are hard-deleted', async ({ scenarioState }) => {
  const seqs = need<WaferRow[]>(scenarioState, 'enqueued').map((w) => w.Wafer_Sequence).join(',');
  const t = Date.now();
  execFileSync(process.execPath, [CLEAR(), '--prepared', '--uploads-only', '--reason', 'TC-PAT-REG-046 hard delete of enqueued wafers', '--uploads', seqs], { stdio: 'inherit' });
  await test.info().attach('hard delete duration', { body: `${Math.round((Date.now() - t) / 1000)} s (mark + Search + Delete + Yes + gone from WAFER)`, contentType: 'text/plain' });
});

Then('the PAT service log records an error for each deleted wafer', async ({ scenarioState }) => {
  const errs = errorLines(serviceLogLines('PAT_SERVICE_LOG_DIR', need<Date>(scenarioState, 'runStart')));
  for (const w of need<WaferRow[]>(scenarioState, 'enqueued')) {
    expect.soft(errs.some((l) => l.includes(String(w.Wafer_Sequence))), `error for deleted wafer ${w.Wafer_Sequence}`).toBe(true);
  }
});

Then('no P wafer exists for any deleted wafer', async ({ scenarioState }) => {
  for (const w of need<WaferRow[]>(scenarioState, 'enqueued')) expect.soft(pOf(w).length, `P wafer for deleted ${w.Wafer_ID}`).toBe(0);
});

// ---- 047
Given(/^"([^"]+)" is automated with "Yes"$/, async ({ automatePage, scenarioState }, policy: string) => {
  await ensureAutomated(automatePage, policy, 'Yes');
  scenarioState.set('policy', policy);
  scenarioState.set('runStart', new Date());
});

Given('a suite GDBN\\/GDBN-Z policy for the same facility is automated with "Yes"', async ({ page }) => {
  const policy = process.env.PAT_047_GDBN_POLICY;
  if (!policy || !policy.startsWith('GDBN-REG-')) throw new Error("PAT_047_GDBN_POLICY must name the GDBN suite's GDBN-REG-* policy");
  assertWaferWritesAllowed(`automating ${policy}`);
  await page.goto('/AutomateBusinessRules/GDBNAutomate');
  const row = page.getByRole('row').filter({ has: page.getByRole('gridcell', { name: policy, exact: true }) }).first();
  await expect(row, `${policy} automation entry (created by the GDBN suite)`).toBeVisible();
  const cb = row.getByRole('checkbox').first();
  if (!(await cb.isChecked())) {
    await cb.click();
    // real-time on the basis of historical data: historical wafers are processed too (QA owner 2026-12-01)
    await page.getByRole('button', { name: 'Yes', exact: true }).filter({ visible: true }).click();
  }
});

Given('every historical PREBAKE wafer of lots 73631 and 73632 has its PAT, GDBN and GDBN-Z wafers', async ({ scenarioState }) => {
  const hist = historicalPrebake();
  scenarioState.set('historical', hist);
  await waitWeb(hist, ['P', 'G', 'Z'], 'historical PREBAKE');
});

When(/^a large data set for CUSTOMER X \/ 4670 is loaded through the real-time upload process$/, async ({ scenarioState }) => {
  rtUpload(scenarioState, Number(process.env.PAT_047_WAFERS ?? 10), 1);
  scenarioState.set('newLot', '73631');
});

When('both services have finished processing', async ({ scenarioState }) => {
  await waitRt(rtList(scenarioState), [-2, -3, -4]);
});

Then(/^every wafer of the real-time load has one P wafer \(-2\), one G wafer \(-3\) and one active Z wafer \(-4\)$/, async ({ scenarioState }) => {
  expect(rtList(scenarioState).flatMap((u) => webProblems(u, ['P', 'G', 'Z']))).toEqual([]);
});

Then('every historical PREBAKE wafer of lots 73631 and 73632 still has exactly one active PAT, GDBN and GDBN-Z wafer on its final probe', async ({ scenarioState }) => {
  expect(need<WaferRow[]>(scenarioState, 'historical').flatMap((w) => webProblems(w, ['P', 'G', 'Z']))).toEqual([]);
});

Then('PAT_Dashboard and GDBN_Dashboard hold one "WAFER_CREATED" row per generated wafer', async ({ scenarioState }) => {
  const all = [...rtList(scenarioState), ...((scenarioState.get('historical') as WaferRow[] | undefined) ?? [])];
  const lots = [...new Set(all.map((u) => u.Lot_Sequence))].join(',');
  // one dashboard row per ACTIVE generated wafer: PAT (P/MP) in PAT_Dashboard, GDBN (G/MG) and GDBN-Z (Z/MZ) in GDBN_Dashboard
  const wrong = (table: string, col: string, ps: string): string[] =>
    query<{ s: number; n: number }>(
      `select w.Wafer_Sequence s, (select count(*) from ${table} d where d.${col}=w.Wafer_Sequence and d.Status in ('WAFER_CREATED','GDBNZ_WAFER_CREATED')) n
         from WAFER w where w.Lot_Sequence in (${lots}) and w.Probing_Sequence in (${ps}) and isnull(w.IsActive,1)=1`,
    )
      .filter((r) => Number(r.n) !== 1)
      .map((r) => `${table} ${r.s}: ${r.n} rows`);
  expect.soft(wrong('PAT_Dashboard', 'PAT_Wafer_Sequence', '-2,-5'), 'PAT_Dashboard').toEqual([]);
  expect.soft(wrong('GDBN_Dashboard', 'New_Wafer_Sequence', '-3,-6,-4,-7'), 'GDBN_Dashboard').toEqual([]);
});

Then('the web, PAT and GDBN log files written during the load contain no exception', async ({ scenarioState }) => {
  const since = need<Date>(scenarioState, 'runStart');
  for (const v of ['WEB_LOG_DIR', 'PAT_SERVICE_LOG_DIR', 'GDBN_SERVICE_LOG_DIR'] as const) {
    expect.soft(serviceLogLines(v, since).filter((l) => /exception/i.test(l)).slice(0, 10), `${v} exceptions`).toEqual([]);
  }
});
