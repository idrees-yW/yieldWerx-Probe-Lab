/**
 * Real-time GDBN / GDBN-Z on the basis of historical data (14, TC-GDBN-REG-064 / 065; QA owner 2026-12-01):
 * the policy is automated with "Yes" (historical G / Z wafers first), then new data is uploaded into the same facility.
 * Multi-probe rule (QA owner 2026-12-01, all web modules): the web wafer is built on the FINAL probe; a multi-probed
 * wafer gets MG (-6) / MZ (-7), a single-probe wafer G (-3) / Z (-4); a later probe recreates the web wafer on it and
 * the earlier one is deleted or deactivated.
 */
import fs from 'node:fs';
import path from 'node:path';

import { lit, num, query } from '@core/db';
import { DATA, PS, splitList } from '@core/gdbnFixtures';
import { automationProgress, lotSequence, originalWafers, rtWaferId, rtWaferIds, type WaferRow } from '@core/oracle';
import { PROJECT_ROOT } from '@core/paths';
import { createAutomation, uploadWafer } from './automate.steps';
import { Given, Then, When, expect } from './fixtures';

const AUTOMATION_TIMEOUT_MS = Number(process.env.GDBN_AUTOMATION_TIMEOUT_MIN ?? 45) * 60_000;

const activeOf = (lot: string, waferId: string, ps: number): { seq: number; source: number | null }[] =>
  query(
    `select Wafer_Sequence s, SourceWaferSequence src from WAFER where Lot_Sequence = ${lotSequence(lot)} and Wafer_ID = ${lit(rtWaferId(waferId))} and Probing_Sequence = ${ps} and isnull(IsActive, 1) = 1`,
  ).map((r) => ({ seq: num(r.s), source: r.src === null ? null : num(r.src) }));

/** Source wafer of an automated G / Z wafer, from its GDBN_Dashboard row (WAFER.SourceWaferSequence stays NULL). */
const dashboardSource = (webSeq: number): number | null => {
  const r = query(`select top 1 Wafer_Sequence s from GDBN_Dashboard where New_Wafer_Sequence = ${webSeq} order by ID desc`)[0];
  return r ? num(r.s) : null;
};

/** Records every WAFER row of a lot / Wafer_ID (all probes and the merged wafer) for the cleanup pass. */
function recordAllOf(lot: string, waferId: string): void {
  const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
  const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as { waferSequence: number }[]) : [];
  for (const r of query(`select Wafer_Sequence s from WAFER where Lot_Sequence = ${lotSequence(lot)} and Wafer_ID = ${lit(rtWaferId(waferId))} and Probing_Sequence >= -1`)) {
    if (!list.some((x) => x.waferSequence === num(r.s))) list.push({ waferSequence: num(r.s), lot, newWafer: waferId, at: new Date().toISOString() } as never);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list, null, 1));
}

Given(
  'the Automate Business Policy Rule for {string} is automated with {string} and every source wafer of lots {string} has a G and an active Z wafer',
  async ({ $testInfo, automatePage, automateDialog, confirmationPopup }, policy: string, choice: string, lots: string) => {
    expect(choice).toBe('Yes');
    $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 20 * 60_000);
    const active = (): number =>
      query(`select a.ID from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = ${lit(policy)} and p.IsActive = 1 and a.IsActive = 1`).length;
    // run 2026-12-09: TC-042 (No option) removes the policy's automation at its end, so TC-033's "Yes" automation is gone
    // by the time this case runs. The precondition is established here instead of assumed: automate with "Yes".
    if (active() === 0) {
      await createAutomation(automatePage, automateDialog, policy, DATA.prebake);
      await automatePage.reload();
      if (!(await automatePage.isTicked(policy))) {
        await automatePage.toggle(policy);
        await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
        await confirmationPopup.choose('Yes', true);
        await automatePage.reload();
      }
    }
    expect(active(), `active automation for ${policy} (automated with Yes)`).toBe(1);
    expect(await automatePage.isTicked(policy), `${policy} automated`).toBe(true);
    await expect
      .poll(() => {
        const p = automationProgress(policy, splitList(lots));
        return p.total > 0 && p.g === p.total && p.z === p.total ? 'done' : JSON.stringify(p);
      }, { timeout: AUTOMATION_TIMEOUT_MS, intervals: [30_000] })
      .toBe('done');
  },
);

Then('exactly one active Probing_Sequence -4 wafer is created for lot {string} wafer {string}', async ({ $testInfo }, lot: string, waferId: string) => {
  $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
  await expect.poll(() => activeOf(lot, waferId, PS.Z).length, { timeout: AUTOMATION_TIMEOUT_MS, intervals: [30_000] }).toBe(1);
});

Then(
  'every historical source wafer of lots {string} still has exactly one active GDBN and GDBN-Z wafer on its final probe',
  async ({}, lots: string) => {
    // final probe = the merged wafer "M" (-1) of a multi-probed wafer, else probe 1 (QA owner 2026-12-01); G / Z either way
    const problems: string[] = [];
    for (const lot of splitList(lots))
      for (const o of originalWafers(lot)) {
        if (rtWaferIds().includes(o.waferId)) continue; // real-time uploads of this run (alias map), checked by their own steps
        for (const [kind, ps] of [['G', PS.G], ['Z', PS.Z]] as const) {
          const rows = activeOf(lot, o.waferId, ps);
          if (rows.length !== 1) problems.push(`${lot}/${o.waferId} ${kind}: ${rows.length} active web wafers`);
          else if (kind === 'G' && dashboardSource(rows[0]?.seq as number) !== o.seq)
            problems.push(`${lot}/${o.waferId} G: wafer ${rows[0]?.seq} built from ${dashboardSource(rows[0]?.seq as number)}, final probe is ${o.seq} (Probing_Sequence ${o.ps})`);
        }
      }
    expect(problems).toEqual([]);
  },
);

// ---- 065
Given('the real-time uploaded wafer {string} of lot {string} has an active Probing_Sequence -3 wafer', async ({ scenarioState }, waferId: string, lot: string) => {
  const g = activeOf(lot, waferId, PS.G);
  expect(g.length, `active G wafer for ${lot}/${waferId} (TC-GDBN-REG-064)`).toBe(1);
  scenarioState.set('firstG', g[0]);
});

When('a re-probe of lot {string} wafer {string} is uploaded', async ({}, lot: string, waferId: string) => {
  // a different source file than the first upload (source wafer 1): the Upload Service skips a file name it has loaded
  uploadWafer(DATA.prebake, lot, waferId, '3', true);
  // the script returns as soon as ANY row of the wafer id exists: wait for the new probe and its merged (-1) wafer
  await expect
    .poll(() => num(query(`select count(*) n from WAFER where Lot_Sequence = ${lotSequence(lot)} and Wafer_ID = ${lit(rtWaferId(waferId))} and Probing_Sequence = -1`)[0]?.n), {
      timeout: 10 * 60_000,
      intervals: [5_000],
      message: `re-probe (merged wafer) of ${lot}/${waferId} in WAFER`,
    })
    .toBeGreaterThan(0);
  recordAllOf(lot, waferId);
});

Then(
  'exactly one active Probing_Sequence -3 wafer exists for lot {string} wafer {string}, built from its merged final probe',
  async ({ $testInfo }, lot: string, waferId: string) => {
    $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
    const fin = (): WaferRow => originalWafers(lot).find((w: WaferRow) => w.waferId === rtWaferId(waferId)) as WaferRow;
    await expect
      .poll(() => (fin().ps === -1 && activeOf(lot, waferId, PS.G).some((g) => dashboardSource(g.seq) === fin().seq) ? 'done' : 'waiting'), {
        timeout: 20 * 60_000,
        intervals: [15_000],
        message: `G wafer on the merged final probe of ${lot}/${waferId}`,
      })
      .toBe('done');
    recordAllOf(lot, waferId);
    expect(activeOf(lot, waferId, PS.G).length, `active G wafers for ${lot}/${waferId}`).toBe(1);
  },
);

Then('the Probing_Sequence -3 wafer created from its first probe is no longer active', async ({ scenarioState }) => {
  const first = scenarioState.get('firstG') as { seq: number };
  expect(num(query(`select count(*) n from WAFER where Wafer_Sequence = ${first.seq} and isnull(IsActive, 1) = 1`)[0]?.n), `first-probe G wafer ${first.seq} still active`).toBe(0);
});

Then(
  'exactly one active Probing_Sequence -4 wafer exists for lot {string} wafer {string}, built from its recreated Probing_Sequence -3 wafer',
  async ({ $testInfo }, lot: string, waferId: string) => {
    // GDBN-Z is recalculated a few minutes after the recreated G (2026-12-01: G 7014 at 12:26, Z 7025 later)
    $testInfo.setTimeout(AUTOMATION_TIMEOUT_MS + 10 * 60_000);
    const g = (): number | undefined => activeOf(lot, waferId, PS.G)[0]?.seq;
    await expect
      .poll(() => {
        const z = activeOf(lot, waferId, PS.Z);
        return z.length === 1 && g() !== undefined && dashboardSource(z[0]?.seq as number) === g() ? 'done' : JSON.stringify({ g: g(), z: z.map((x) => x.seq) });
      }, { timeout: 30 * 60_000, intervals: [20_000], message: `Z wafer built from the recreated G of ${lot}/${waferId}` })
      .toBe('done');
  },
);

Then('GDBN_AutomateBusinessRules still has an active row for policy {string}', async ({}, policy: string) => {
  expect(query(`select a.ID from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = ${lit(policy)} and p.IsActive = 1 and a.IsActive = 1`).length).toBe(1);
});
