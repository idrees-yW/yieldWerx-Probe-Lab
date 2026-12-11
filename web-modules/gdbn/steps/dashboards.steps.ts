/**
 * 10-gdbn-dashboards.feature. Counts and yields are compared with
 * GDBN_Dashboard / WAFER rows queried for the policy — never with another part
 * of the same screen.
 */
import { DATA, PS, splitList } from '@core/gdbnFixtures';
import { dashboardRowsForPolicy, lotSequence, sourceWafersOf, wafer, wafersOf, type DashboardRow } from '@core/oracle';
import { WAFER_LIST_COLUMN, type GdbnDashboardPage } from '@pages/index';
import { Then, When, expect } from './fixtures';

const board = (s: Map<string, unknown>, g: GdbnDashboardPage, z: GdbnDashboardPage): GdbnDashboardPage =>
  (s.get('dashboard') as 'GDBN' | 'GDBN-Z' | undefined) === 'GDBN-Z' ? z : g;

const num = (t: string | undefined): number => Number(String(t ?? '').replace(/[%,\s]/g, ''));
const close = (shown: string | undefined, value: number | null): boolean => {
  if (value === null) return false;
  const t = String(shown ?? '').replace(/[%,\s]/g, '');
  const decimals = (t.split('.')[1] ?? '').length;
  return Math.abs(Number(t) - value) <= 0.5 * 10 ** -decimals + 1e-9;
};

Then('the dashboard shows the tables {string}, {string} and {string}', async ({ gdbnDashboard, scenarioState }, a: string, b: string, c: string) => {
  scenarioState.set('dashboard', 'GDBN');
  for (const t of [a, b, c]) await expect(gdbnDashboard.caption(t), t).toBeVisible();
});

Then(
  '{string} shows the columns {string}, {string}, {string}, {string}, {string} and a total that equals its row count',
  async ({ gdbnDashboard }, table: string, c1: string, c2: string, c3: string, c4: string, c5: string) => {
    const cols = [c1, c2, c3, c4, c5];
    const grid = gdbnDashboard.table(table);
    expect(await grid.headers()).toEqual(cols);
    await grid.setPageSize('105');
    expect(await gdbnDashboard.captionTotal(table)).toBe(await grid.rows.count());
  },
);

Then(
  /^"Policies Executed" contains "([^"]+)" with Device "([^"]+)", Test Program "([^"]+)", Lot Count "(\d+)" and Wafer Count (?:"(\d+)"|equal to the number of source wafers)$/,
  async ({ page, gdbnDashboard, gdbnzDashboard, scenarioState }, policy: string, device: string, tp: string, lots: string, given: string | undefined) => {
    // The source-wafer count is read from the database, never hard-coded (QA owner, 2026-11-24).
    const wafers = given ?? String(sourceWafersOf(tp, DATA.lots.slice()).length);
    // Decide the dashboard from the page itself: this step can run right after opening a dashboard, before any later
    // step records which one is open (the two dashboards use different grid ids for "Policies Executed").
    if (/GDBNZDashboard/i.test(page.url())) scenarioState.set('dashboard', 'GDBN-Z');
    else if (/GdbnDashboard/i.test(page.url())) scenarioState.set('dashboard', 'GDBN');
    const d = board(scenarioState, gdbnDashboard, gdbnzDashboard);
    const grid = d.table('Policies Executed');
    await grid.waitLoaded();
    // An empty grid also counts as "loaded"; the rows arrive by a later request, so wait (bounded) for the policy row.
    let rows: Record<string, string>[] = [];
    await expect
      .poll(async () => (rows = (await grid.read(['PolicyName', 'Device', 'Test_Program', 'Lot_Count', 'Wafer_Count'])).filter((r) => r.PolicyName === policy)).length, {
        timeout: 60_000,
        message: `"Policies Executed" row for ${policy}`,
      })
      .toBeGreaterThan(0)
      .catch(() => undefined);
    // Grid cells are text; Cucumber may hand the counts over as numbers.
    expect(rows).toEqual([{ PolicyName: policy, Device: device, Test_Program: tp, Lot_Count: String(lots), Wafer_Count: String(wafers) }]);
  },
);

Then('{string} does not contain {string}', async ({ gdbnDashboard }, table: string, policy: string) => {
  const grid = gdbnDashboard.table(table);
  await grid.setPageSize('105');
  expect(await grid.column('PolicyName')).not.toContain(policy);
});

const LIST_COLUMNS = ['Policy Name', 'Device', 'Test Program', 'Lot ID', 'Wafer ID', 'Bin Yield', 'PAT Yield', 'GDBN Yield', 'Yield Loss/Gain', 'Wafer Status', 'Description', 'Wafer Active Status'];

Then(
  /^"Wafer Processed List" shows the columns "Policy Name", "Device", "Test Program", "Lot ID", "Wafer ID", "Bin Yield", "PAT Yield", "GDBN Yield", "Yield Loss\/Gain", "Wafer Status", "Description" and "Wafer Active Status"$/,
  async ({ gdbnDashboard }) => {
    expect(await gdbnDashboard.table('Wafer Processed List').headers()).toEqual(LIST_COLUMNS);
  },
);

Then('{string} shows the column {string} in addition to the GDBN Dashboard columns', async ({ gdbnzDashboard }, table: string, column: string) => {
  const headers = await gdbnzDashboard.table(table).headers();
  for (const c of LIST_COLUMNS) expect(headers, c).toContain(c);
  expect(headers).toContain(column);
});

When('the user filters {string} to policy {string}', async ({ gdbnDashboard, scenarioState }, table: string, policy: string) => {
  expect(table).toBe('Wafer Processed List');
  scenarioState.set('dashboard', 'GDBN');
  await gdbnDashboard.filterWaferListToPolicy(policy);
  await gdbnDashboard.table(table).setPageSize('105');
  scenarioState.set('policy', policy);
});

When(
  'the user filters {string} to policy {string} with {string} unchecked',
  async ({ gdbnzDashboard, scenarioState }, table: string, policy: string, box: string) => {
    expect([table, box]).toEqual(['Wafer Processed List', 'Show Inactive Wafers']);
    scenarioState.set('dashboard', 'GDBN-Z');
    await gdbnzDashboard.setShowInactive(false);
    await gdbnzDashboard.filterWaferListToPolicy(policy);
    await gdbnzDashboard.table(table).setPageSize('105');
    scenarioState.set('policy', policy);
  },
);

type ListRow = Record<string, string>;
const readList = async (d: GdbnDashboardPage): Promise<ListRow[]> =>
  d.table('Wafer Processed List').read(Object.values(WAFER_LIST_COLUMN).filter((c) => d.kind === 'GDBN-Z' || c !== 'GdbnzYieldDisplay'));

const lotIdOf = (lotSeq: number): string => {
  for (const l of DATA.lots) if (lotSequence(l) === lotSeq) return l;
  return String(lotSeq);
};

Then(
  /^it lists (\d+ rows|a row for every source wafer), one per GDBN_Dashboard row with RecordType "([^"]+)" for that policy$/,
  async ({ gdbnDashboard, scenarioState }, count: string, rt: string) => {
    const policy = scenarioState.get('policy') as string;
    const n = /^\d/.test(count) ? parseInt(count, 10) : sourceWafersOf(DATA.prebake, DATA.lots.slice()).length;
    const db = dashboardRowsForPolicy(policy, `RecordType = '${rt}'`);
    expect(db.length, `GDBN_Dashboard rows (${rt}) for ${policy}`).toBe(n);
    const shown = await readList(gdbnDashboard);
    expect(shown.length).toBe(n);
    expect(shown.map((r) => `${r.Lot_ID}/${r.Wafer_ID}`).sort()).toEqual(db.map((r) => `${lotIdOf(r.lotSeq)}/${r.waferId}`).sort());
  },
);

const matchRow = (rows: DashboardRow[], r: ListRow): DashboardRow | undefined =>
  rows.find((d) => lotIdOf(d.lotSeq) === r.Lot_ID && d.waferId === r.Wafer_ID && close(r.Bin_YieldDisplay, d.binYield));

Then("each row's Bin Yield equals Bin_Yield and GDBN Yield equals GdbnYield of its GDBN_Dashboard row", async ({ gdbnDashboard, scenarioState }) => {
  const db = dashboardRowsForPolicy(scenarioState.get('policy') as string, "RecordType = 'GDBN'");
  const bad = (await readList(gdbnDashboard))
    .filter((r) => {
      const d = matchRow(db, r);
      return !d || !close(r.GdbnYieldDisplay, d.gdbnYield);
    })
    .map((r) => JSON.stringify(r));
  expect(bad).toEqual([]);
});

Then("each row's Yield Loss\\/Gain equals its GDBN Yield minus its Bin Yield", async ({ gdbnDashboard }) => {
  const bad = (await readList(gdbnDashboard)).filter((r) => !close(r.Yield_Loss, num(r.GdbnYieldDisplay) - num(r.Bin_YieldDisplay)));
  expect(bad.map((r) => `${r.Lot_ID}/${r.Wafer_ID}: ${r.Yield_Loss} vs ${r.GdbnYieldDisplay} - ${r.Bin_YieldDisplay}`)).toEqual([]);
});

When('the user changes the page size of {string} to the largest option', async ({ gdbnDashboard, scenarioState }, table: string) => {
  const grid = gdbnDashboard.table(table);
  const opts = (await grid.pageSizeOptions()).map(Number);
  const max = Math.max(...opts);
  await grid.setPageSize(String(max));
  scenarioState.set('pageSize', max);
});

Then('the number of rows shown equals the smaller of that page size and the table total', async ({ gdbnDashboard, scenarioState }) => {
  const grid = gdbnDashboard.table('Wafer Processed List');
  const total = await grid.total();
  expect(await grid.rows.count()).toBe(Math.min(scenarioState.get('pageSize') as number, total));
});

Then(/^it lists (\d+ rows|a row for every source wafer), one per active Probing_Sequence -4 wafer of lots "([^"]+)"$/, async ({ gdbnzDashboard }, count: string, lots: string) => {
  const n = /^\d/.test(count) ? parseInt(count, 10) : sourceWafersOf(DATA.prebake, splitList(lots)).length;
  const active = splitList(lots).flatMap((l) => wafersOf(l, null, PS.Z).filter((w) => w.active).map((w) => `${l}/${w.waferId}`));
  expect(active.length).toBe(n);
  const shown = await readList(gdbnzDashboard);
  expect(shown.map((r) => `${r.Lot_ID}/${r.Wafer_ID}`).sort()).toEqual(active.sort());
});

Then("each row's GDBNZ Yield equals GdbnzYield of its GDBN_Dashboard row", async ({ gdbnzDashboard, scenarioState }) => {
  const db = dashboardRowsForPolicy(scenarioState.get('policy') as string, "RecordType = 'GDBNZ' and New_Wafer_Sequence is not null");
  const bad = (await readList(gdbnzDashboard)).filter(
    (r) => !db.some((d) => lotIdOf(d.lotSeq) === r.Lot_ID && d.waferId === r.Wafer_ID && close(r.GdbnzYieldDisplay, d.gdbnzYield)),
  );
  expect(bad.map((r) => JSON.stringify(r))).toEqual([]);
});

Then('it lists one row per GDBN_Dashboard row with RecordType {string} for policy {string}', async ({ gdbnzDashboard }, rt: string, policy: string) => {
  const db = dashboardRowsForPolicy(policy, `RecordType = '${rt}'`);
  await gdbnzDashboard.table('Wafer Processed List').setPageSize('105');
  const shown = await readList(gdbnzDashboard);
  expect(shown.map((r) => `${r.Lot_ID}/${r.Wafer_ID}`).sort()).toEqual(db.map((d) => `${lotIdOf(d.lotSeq)}/${d.waferId}`).sort());
});

Then('exactly the rows whose WAFER IsActive = 0 show an inactive Wafer Active Status', async ({ gdbnzDashboard }) => {
  const db = dashboardRowsForPolicy('GDBN-REG-Policy-TP', "RecordType = 'GDBNZ'");
  const expectInactive = db.filter((d) => d.nw === null || !wafer(d.nw).active).map((d) => `${lotIdOf(d.lotSeq)}/${d.waferId}`).sort();
  const shown = await readList(gdbnzDashboard);
  const inactive = shown.filter((r) => /inactive|false|no/i.test(r.IsActiveWafer ?? '')).map((r) => `${r.Lot_ID}/${r.Wafer_ID}`).sort();
  expect(inactive).toEqual(expectInactive);
});
