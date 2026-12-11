/**
 * 12-pat-from-gdbn-source.feature (YWPW-24066, open question Q4). The PAT
 * population oracle is the set of PF_Flag 'P' IncludeInYield dies of the
 * SOURCE wafer, counted from the die table.
 */
import { lit, num, query } from '@core/db';
import { DATA, GDBN_BIN, GDBNZ_BIN, PS } from '@core/gdbnFixtures';
import { dashboardRowsForPolicy, dies, lotSequence, maxWaferSequence, passDies, wafer, wafersOf, type WaferRow } from '@core/oracle';
import { Given, Then, When, expect } from './fixtures';
import fs from 'node:fs';
import path from 'node:path';
import { PROJECT_ROOT } from '@core/paths';

/**
 * Records each PAT wafer these cross-module cases create on a GDBN wafer, so the PAT suite's verifier checks it against
 * that GDBN source (not the original wafer): gdbn/reports/pat-on-gdbn-sources.json.
 */
const PAT_ON_GDBN_FILE = path.join(PROJECT_ROOT, 'reports', 'pat-on-gdbn-sources.json');
const KIND: Record<number, string> = { [PS.G]: 'G', [PS.Z]: 'Z', [PS.MG]: 'MG', [PS.MZ]: 'MZ' };
function recordPatOnGdbn(patWaferSeq: number, source: WaferRow, test: string): void {
  let all: { patWaferSeq: number; sourceWaferSeq: number; sourceKind: string; test: string }[] = [];
  try {
    if (fs.existsSync(PAT_ON_GDBN_FILE)) all = JSON.parse(fs.readFileSync(PAT_ON_GDBN_FILE, 'utf8'));
  } catch {
    all = [];
  }
  all = all.filter((x) => x.patWaferSeq !== patWaferSeq);
  all.push({ patWaferSeq, sourceWaferSeq: source.seq, sourceKind: KIND[source.ps] ?? String(source.ps), test });
  fs.mkdirSync(path.dirname(PAT_ON_GDBN_FILE), { recursive: true });
  fs.writeFileSync(PAT_ON_GDBN_FILE, JSON.stringify(all, null, 1));
}

/** The PAT regression's Manual PAT policy: env GDBN_PAT_POLICY, else the first active PAT-REG-* Test Program policy on 4670 / PREBAKE. */
function patPolicy(): string {
  if (process.env.GDBN_PAT_POLICY) return process.env.GDBN_PAT_POLICY;
  const r = query(
    `select top 1 PolicyName n from PAT_Policies where IsActive = 1 and PolicyName like 'PAT-REG-%' and Type = 'T.P' and Device = ${lit(DATA.device)} and Test_Program = ${lit(DATA.prebake)} order by ID`,
  )[0];
  if (!r) throw new Error('No active PAT-REG-* Test Program policy for 4670 / PREBAKE: run the PAT regression first (README "Ordering") or set GDBN_PAT_POLICY');
  return String(r.n);
}

function gdbnSource(source: string, lot: string, waferId: string, policy: string): WaferRow {
  const ls = lotSequence(lot);
  const g = dashboardRowsForPolicy(policy, `RecordType = 'GDBN' and Lot_Sequence = ${ls} and Wafer_ID = ${lit(waferId)} and New_Wafer_Sequence is not null`).filter(
    (r) => wafer(r.src).ps === 1 || wafer(r.src).ps === -1,
  );
  const gRow = g[g.length - 1];
  if (!gRow) throw new Error(`No G wafer of lot ${lot} wafer ${waferId} built by ${policy} from the original wafer (09 must have run)`);
  if (source === 'GDBN') return wafer(gRow.nw as number);
  const z = wafersOf(lot, waferId, PS.Z).find((w) => w.active);
  if (!z) throw new Error(`No active Z wafer of lot ${lot} wafer ${waferId}`);
  return z;
}

Given(
  /^the (G|GDBN|GDBN-Z) wafer of lot "([^"]+)" wafer "([^"]+)" created by policy "([^"]+)" from the original wafer is selected as the PAT source$/,
  async ({ scenarioState }, kind: string, lot: string, waferId: string, policy: string) => {
    // The automation writes its GDBN_Dashboard rows a little after the wafers (TC-GDBN-REG-039 failed on a lookup
    // that TC-040 passed a minute later, 2026-11-25): wait for them, bounded.
    let src: WaferRow | undefined;
    await expect
      .poll(
        () => {
          try {
            src = gdbnSource(kind === 'GDBN-Z' ? 'GDBN-Z' : 'GDBN', lot, waferId, policy);
            return true;
          } catch {
            return false;
          }
        },
        { timeout: 180_000, intervals: [5_000], message: `${kind} wafer of lot ${lot} wafer ${waferId} by ${policy}` },
      )
      .toBe(true);
    scenarioState.set('patSource', src);
    scenarioState.set('patMaxBefore', maxWaferSequence());
  },
);

Given("its Good_Count and the original wafer's Good_Count are read and differ", async ({ scenarioState }) => {
  const g = scenarioState.get('patSource') as WaferRow;
  const row = dashboardRowsForPolicy('GDBN-REG-Policy-TP', `New_Wafer_Sequence = ${g.seq}`)[0];
  expect(row, 'GDBN_Dashboard row of the G wafer').toBeDefined();
  const original = wafer(row?.src as number);
  expect(g.good, `G Good_Count ${g.good} vs original ${original.good} (a G wafer with no bin-111 die cannot test the exclusion)`).not.toBe(original.good);
});

async function runPat(manualPatPage: import('@pages/index').ManualPatPage, src: WaferRow): Promise<void> {
  await manualPatPage.goto();
  await manualPatPage.select(DATA.facility, DATA.device, src.program, src.lotId);
  await manualPatPage.selectOnlyWafer(src.seq);
  await manualPatPage.selectPolicy(patPolicy());
  await manualPatPage.runAndExecute();
}

When("the user calculates Manual PAT on that G wafer with the PAT regression's Manual PAT policy", async ({ manualPatPage, scenarioState }) => {
  await runPat(manualPatPage, scenarioState.get('patSource') as WaferRow);
});

Then("the PAT population count shown equals the G wafer's Good_Count", async ({ manualPatPage, scenarioState }) => {
  const g = scenarioState.get('patSource') as WaferRow;
  expect(await manualPatPage.populationCount()).toBe(g.good);
});

Then('no die that is bin 111 on the G wafer is counted in the PAT population', async ({ manualPatPage, scenarioState }) => {
  const g = scenarioState.get('patSource') as WaferRow;
  const d = [...dies(g.seq, g.program).values()];
  const bin111 = d.filter((x) => x.hb === GDBN_BIN);
  expect(bin111.length, 'the G wafer has bin-111 dies').toBeGreaterThan(0);
  expect(bin111.filter((x) => x.pf === 'P').length, 'no bin-111 die is a pass die').toBe(0);
  expect(await manualPatPage.populationCount()).toBe(passDies(g.seq, g.program).length);
});

When("the user calculates Manual PAT on that wafer with the PAT regression's Manual PAT policy and saves it", async ({ manualPatPage, scenarioState }) => {
  await runPat(manualPatPage, scenarioState.get('patSource') as WaferRow);
  await manualPatPage.save();
});

const newPatWafers = (lot: string, waferId: string, after: number): WaferRow[] => {
  const ls = lotSequence(lot);
  return query(`select Wafer_Sequence s from WAFER where Lot_Sequence = ${ls} and Wafer_ID = ${lit(waferId)} and Wafer_Sequence > ${after} and Probing_Sequence not in (-3, -4, -6, -7)`).map(
    (r) => wafer(num(r.s)),
  );
};

Then('a new WAFER row with the Manual PAT probing sequence exists for lot {string} wafer {string}', async ({ scenarioState }, lot: string, waferId: string) => {
  const after = scenarioState.get('patMaxBefore') as number;
  await expect.poll(() => newPatWafers(lot, waferId, after).length, { timeout: 180_000, intervals: [5_000] }).toBe(1);
  const pw = newPatWafers(lot, waferId, after)[0] as WaferRow;
  scenarioState.set('patWafer', pw);
  recordPatOnGdbn(pw.seq, scenarioState.get('patSource') as WaferRow, 'TC-GDBN-REG-039/040');
});

Then(/^every die changed by PAT was a pass die on the (?:GDBN|GDBN-Z) wafer$/, async ({ scenarioState }) => {
  const src = scenarioState.get('patSource') as WaferRow;
  const pw = scenarioState.get('patWafer') as WaferRow;
  const S = dies(src.seq, src.program);
  const N = dies(pw.seq, pw.program);
  const bad = [...S.entries()].filter(([k, a]) => {
    const b = N.get(k);
    return b && (a.hb !== b.hb || a.pf !== b.pf) && a.pf !== 'P';
  });
  expect(bad.map(([k]) => k)).toEqual([]);
});

Then(/^every GDBN or GDBN-Z bin die of the (?:GDBN|GDBN-Z) wafer keeps its bin$/, async ({ scenarioState }) => {
  const src = scenarioState.get('patSource') as WaferRow;
  const pw = scenarioState.get('patWafer') as WaferRow;
  const N = dies(pw.seq, pw.program);
  // A Z wafer carries the G wafer's GDBN dies (111) plus its own GDBN-Z dies (113); PAT must leave both as they are.
  const gdbnDies = [...dies(src.seq, src.program).entries()].filter(([, a]) => a.hb === GDBN_BIN || a.hb === GDBNZ_BIN);
  expect(gdbnDies.length, 'the source wafer has GDBN / GDBN-Z bin dies').toBeGreaterThan(0);
  const bad = gdbnDies.filter(([k, a]) => N.get(k)?.hb !== a.hb).map(([k, a]) => `${k} ${a.hb}->${N.get(k)?.hb}`);
  expect(bad).toEqual([]);
});

// ---------- 041 ----------

const patBuiltOn = (seq: number): WaferRow[] =>
  query(`select Wafer_Sequence s from WAFER where SourceWaferSequence = ${seq} and Probing_Sequence not in (-3, -4, -6, -7)`).map((r) => wafer(num(r.s)));

Given(
  'a Manual PAT wafer built on the latest MG wafer of lot {string} wafer {string} exists',
  async ({ manualPatPage, scenarioState }, lot: string, waferId: string) => {
    const mg = wafersOf(lot, waferId, PS.MG).find((w) => w.active) ?? wafersOf(lot, waferId, PS.MG)[0];
    expect(mg, `an MG wafer of lot ${lot} wafer ${waferId}`).toBeDefined();
    scenarioState.set('prevMg', (mg as WaferRow).seq);
    if (!patBuiltOn((mg as WaferRow).seq).length) {
      const before = maxWaferSequence();
      await runPat(manualPatPage, mg as WaferRow);
      await manualPatPage.save();
      // Record the new PAT wafer against its MG source even if WAFER.SourceWaferSequence is not filled.
      await expect.poll(() => newPatWafers(lot, waferId, before).length, { timeout: 180_000, intervals: [5_000] }).toBeGreaterThan(0).catch(() => undefined);
      for (const w of newPatWafers(lot, waferId, before)) recordPatOnGdbn(w.seq, mg as WaferRow, 'TC-GDBN-REG-041');
      await expect.poll(() => patBuiltOn((mg as WaferRow).seq).length, { timeout: 180_000, intervals: [5_000] }).toBeGreaterThan(0);
    }
    scenarioState.set('prevPat', (patBuiltOn((mg as WaferRow).seq)[0] as WaferRow).seq);
  },
);

When(
  'the user saves Manual GDBN again for lot {string} wafer {string} with policy {string}',
  async ({ manualGdbnPage, scenarioState }, lot: string, waferId: string, policy: string) => {
    const before = maxWaferSequence();
    await manualGdbnPage.goto();
    await manualGdbnPage.selectHeader(DATA.facility, DATA.workCenter, DATA.device, DATA.prebake);
    await manualGdbnPage.selectLots([lot]);
    await manualGdbnPage.selectWafers([waferId]);
    await manualGdbnPage.selectPolicy(policy);
    await manualGdbnPage.calculate();
    await manualGdbnPage.saveToYieldwerx();
    await expect.poll(() => wafersOf(lot, waferId, PS.MG).filter((w) => w.seq > before).length, { timeout: 180_000, intervals: [3_000] }).toBe(1);
    scenarioState.set('newMg', (wafersOf(lot, waferId, PS.MG)[0] as WaferRow).seq);
  },
);

Then('a PAT wafer whose source is the new MG wafer exists for lot {string} wafer {string}', async ({ scenarioState }, lot: string, waferId: string) => {
  expect(wafer(scenarioState.get('newMg') as number)).toMatchObject({ lotId: lot, waferId });
  const mg = scenarioState.get('newMg') as number;
  await expect.poll(() => patBuiltOn(mg).filter((w) => w.active).length, { timeout: 600_000, intervals: [10_000] }).toBe(1);
  for (const w of patBuiltOn(mg).filter((x) => x.active)) recordPatOnGdbn(w.seq, wafer(mg), 'TC-GDBN-REG-041 (regenerated)');
});

Then('the PAT wafer built on the previous MG wafer has IsActive = 0', async ({ scenarioState }) => {
  expect(wafer(scenarioState.get('prevPat') as number).active).toBe(false);
});
