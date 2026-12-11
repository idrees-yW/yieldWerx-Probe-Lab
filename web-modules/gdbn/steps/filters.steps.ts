/**
 * 02-gdbn-filters.feature and the filter parts of 16-gdbn-teardown.feature.
 * Truth is GDBN_Filters (TypeID: 1 Gross, 2 Repeater — GDBN_Types) and
 * GDBN_Rules (Gross_Filter_ID / Repeat_Filter_ID).
 */
import { lit, num, query } from '@core/db';
import { isSuiteName } from '@core/gdbnFixtures';
import { Given, Then, When, expect } from './fixtures';

const TYPE_ID: Record<string, number> = { Gross: 1, Repeater: 2 };
type FilterRow = { ID: number; Name: string; TypeID: number; Rows: number; Columns: number; Data: string; IsActive: boolean };
/** Rows for the exact stored filter name ("GDBN-REG-Filter-Gross(3 * 3)": the app appends the size; cases name it so). */
const filterRows = (name: string, activeOnly = false): FilterRow[] =>
  query<FilterRow>(`select ID, Name, TypeID, Rows, Columns, Data, IsActive from GDBN_Filters where Name = ${lit(name)}${activeOnly ? ' and IsActive = 1' : ''}`);
const shownAs = async (filtersPage: import('@pages/index').GdbnFiltersPage, name: string): Promise<string | undefined> =>
  (await filtersPage.names()).find((n) => n === name);
const guard = (name: string): void => expect(isSuiteName(name), `"${name}" is a suite (GDBN-REG-*) filter`).toBe(true);

/** The one generic "the user clicks X" step: every bare button name the cases use, bound to its page object. */
When('the user clicks {string}', async ({ filtersPage, filterDialog, page, manualGdbnPage, automatePage, automateDialog, policyDialog, confirmationPopup, scenarioState }, button: string) => {
  switch (button) {
    case 'APPLY OTHER LOTS/WAFERS':
      // Applies the Down Grade selection to the other selected wafers in the backend; no selection window (QA owner, 2026-11-24).
      scenarioState.set('applyMessage', await manualGdbnPage.clickApplyOtherLotsWafers());
      return;
    case 'New GDBN Filter':
      await filtersPage.newFilterButton.click();
      await filterDialog.waitOpen();
      return;
    case 'Update':
      await filterDialog.update();
      return;
    case 'New Policy':
      await page.getByText('New Policy', { exact: true }).click();
      await policyDialog.waitOpen();
      return;
    case 'Create Automate Business Policy Rule':
      await automatePage.createButton.click();
      await automateDialog.waitOpen();
      return;
    case 'Calculate Manual GDBN / GDBN-Z':
      await manualGdbnPage.calculate();
      return;
    case 'SAVE TO YIELDWERX':
      await manualGdbnPage.saveToYieldwerx();
      return;
    case 'SAVE ALL TO YIELDWERX':
      await manualGdbnPage.saveAllToYieldwerx();
      return;
    case 'ALL GDBN-Z WAFERS':
      await page.getByTestId('all-gdbnz-wafer').click();
      return;
    case 'Down Grade / Scrap Die':
      await manualGdbnPage.openDowngrade();
      return;
    case 'Export': {
      // The case names a control "Export"; recon r4 found "PRINT MAP TO EXPORT" and "PRINT/ EXPORT ALL" only.
      const exportButton = page.getByRole('button', { name: 'Export', exact: true }).filter({ visible: true });
      expect(await exportButton.count(), 'a visible button named exactly "Export" on the Manual GDBN / GDBN-Z window').toBeGreaterThan(0);
      const downloads: unknown[] = [];
      page.on('download', (d) => void downloads.push(d));
      await exportButton.first().click();
      scenarioState.set('downloads', downloads);
      return;
    }
    case 'PRINT MAP TO EXPORT':
      scenarioState.set('downloads', await manualGdbnPage.clickAndDownload('gdbn-export'));
      return;
    case 'GENERATE ASSEMBLY MAP':
      await page.getByTestId('generate-assembly-map').click();
      return;
    case 'Cancel':
      await confirmationPopup.choose('Cancel', false);
      return;
    default:
      throw new Error(`No action bound to button "${button}"`);
  }
});

When('the user enters filter name {string} and selects filter type {string}', async ({ filterDialog }, name: string, type: string) => {
  guard(name);
  await filterDialog.setName(name);
  await filterDialog.selectType(type);
});

When('the user enters {int} rows and {int} columns and clicks {string}', async ({ filterDialog }, rows: number, cols: number, button: string) => {
  expect(button).toBe('Draw');
  await filterDialog.draw(rows, cols);
  expect(await filterDialog.cellCount(), 'drawn matrix cells').toBe(rows * cols);
});

When('the user sets every cell of the filter matrix to {string}', async ({ filterDialog }, value: string) => {
  await filterDialog.setEveryCell(value);
});

When('the user clicks {string} on the Create GDBN Filters window', async ({ filterDialog }, button: string) => {
  expect(button).toBe('Save');
  await filterDialog.save();
});

Then('the filter {string} appears in the GDBN Filters list with type {string}', async ({ filtersPage }, name: string, type: string) => {
  await expect.poll(async () => (await filtersPage.goto(), (await shownAs(filtersPage, name)) !== undefined), { timeout: 60_000 }).toBe(true);
  expect(await filtersPage.typeOf((await shownAs(filtersPage, name)) as string)).toBe(type);
});

Then(
  'GDBN_Filters has exactly one row named {string} with IsActive = 1, type {string}, {int} rows and {int} columns',
  async ({}, name: string, type: string, rows: number, cols: number) => {
    // "exactly one row named X with IsActive = 1, ..." — deleted rows of earlier cycles stay as IsActive = 0 history.
    const all = filterRows(name, true);
    expect(all.length, `active GDBN_Filters rows named "${name}"`).toBe(1);
    const r = all[0] as FilterRow;
    expect(r.IsActive).toBe(true);
    expect(num(r.TypeID)).toBe(TYPE_ID[type]);
    expect([num(r.Rows), num(r.Columns)]).toEqual([rows, cols]);
    const cells = r.Data.split('~').map((row) => row.split(','));
    expect(cells.length).toBe(rows);
    for (const c of cells) expect(c).toEqual(Array.from({ length: cols }, () => '1'));
  },
);

When('the user clicks {string} for the filter {string}', async ({ filtersPage, filterDialog }, button: string, name: string) => {
  guard(name);
  if (button === 'Edit') {
    await filtersPage.goto();
    await filtersPage.clickEdit((await shownAs(filtersPage, name)) ?? name);
    await filterDialog.waitOpen();
  } else if (button === 'Delete') {
    await filtersPage.goto();
    await filtersPage.clickDelete((await shownAs(filtersPage, name)) ?? name);
  } else throw new Error(`Unknown filter action "${button}"`);
});

When('the user changes the filter type to {string}', async ({ filterDialog }, type: string) => {
  await filterDialog.selectType(type);
});

When('the user changes the centre cell of the filter matrix to {string}', async ({ filterDialog }, value: string) => {
  await filterDialog.setCentreCell(value);
});

Then('GDBN_Filters has exactly one active row named {string}', async ({}, name: string) => {
  expect(filterRows(name, true).length).toBe(1);
});

Then('that row has type {string} and a centre matrix value of {int}', async ({}, type: string, value: number) => {
  const rows = filterRows('GDBN-REG-Filter-Temp(3 * 3)', true);
  expect(rows.length).toBe(1);
  const r = rows[0] as FilterRow;
  expect(num(r.TypeID)).toBe(TYPE_ID[type]);
  const grid = r.Data.split('~').map((row) => row.split(','));
  const centre = grid[Math.floor(num(r.Rows) / 2)]?.[Math.floor(num(r.Columns) / 2)];
  expect(Number(centre)).toBe(value);
});

When('the user clicks {string} for the filter {string} and confirms', async ({ filtersPage }, button: string, name: string) => {
  guard(name);
  expect(button).toBe('Delete');
  await filtersPage.goto();
  await filtersPage.clickDelete((await shownAs(filtersPage, name)) ?? name);
  await filtersPage.confirmIfAsked();
});

Then('the filter {string} no longer appears in the GDBN Filters list', async ({ filtersPage }, name: string) => {
  await expect.poll(async () => (await filtersPage.goto(), (await shownAs(filtersPage, name)) !== undefined), { timeout: 60_000 }).toBe(false);
});

Then('the GDBN_Filters row named {string} has IsActive = {int}', async ({}, name: string, flag: number) => {
  // The row this cycle created is the newest one for the name; older ones are IsActive = 0 history.
  const latest = (): FilterRow | undefined => filterRows(name).sort((a, b) => Number(b.ID) - Number(a.ID))[0];
  expect(latest(), `a GDBN_Filters row named "${name}"`).toBeDefined();
  await expect.poll(() => (latest()?.IsActive ? 1 : 0), { timeout: 30_000 }).toBe(flag);
});

// ---- 16-gdbn-teardown ----

const rulesUsingFilter = (name: string): number =>
  num(
    query(
      `select count(*) n from GDBN_Rules r join GDBN_Filters f on (f.ID = r.Gross_Filter_ID or f.ID = r.Repeat_Filter_ID) where r.IsActive = 1 and f.IsActive = 1 and f.Name = ${lit(name)}`,
    )[0]?.n,
  );

Given('the number of active GDBN_Rules rows that use {string} is {int}', async ({}, name: string, n: number) => {
  expect(rulesUsingFilter(name)).toBe(n);
});

Then('the message {string} is shown', async ({ notifications, dialogLog }, message: string) => {
  // Only reactions count: growls, native dialogs and open modals — never static page text
  // (Manual GDBN shows its Final Test note permanently on the selection page).
  await expect
    .poll(
      async () =>
        [...(await notifications.texts()), ...dialogLog, ...(await notifications.modalTexts())]
          .join(' | ')
          .replace(/\s+/g, ' '),
      { timeout: 30_000 },
    )
    .toContain(message);
});

Then('the filter {string} still appears in the GDBN Filters list', async ({ filtersPage }, name: string) => {
  await filtersPage.goto();
  expect(await shownAs(filtersPage, name), `"${name}" in the GDBN Filters list`).toBeDefined();
});

When('the user deletes the filters {string} and {string} from the GDBN Filters list', async ({ filtersPage }, a: string, b: string) => {
  for (const name of [a, b]) {
    guard(name);
    await filtersPage.goto();
    await filtersPage.clickDelete((await shownAs(filtersPage, name)) ?? name);
    await filtersPage.confirmIfAsked();
  }
});

Then('neither filter appears in the GDBN Filters list', async ({ filtersPage }) => {
  await filtersPage.goto();
  expect(await shownAs(filtersPage, 'GDBN-REG-Filter-Gross(3 * 3)')).toBeUndefined();
  expect(await shownAs(filtersPage, 'GDBN-REG-Filter-Repeater(3 * 3)')).toBeUndefined();
});

Then('both GDBN_Filters rows have IsActive = 0', async () => {
  for (const name of ['GDBN-REG-Filter-Gross(3 * 3)', 'GDBN-REG-Filter-Repeater(3 * 3)'])
    await expect.poll(() => filterRows(name, true).length, { timeout: 30_000, message: name }).toBe(0);
});
