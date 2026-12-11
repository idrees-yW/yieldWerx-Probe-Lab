/**
 * PAT Radial Zones — 04-pat-radial-zones and the zone part of 09 (TC-052).
 * The cases name sizes in mm and the UOM as "mm"; the app shows
 * "8 inch(200mm)" and "millimeter" (Lookups 89-98), mapped in
 * PatRadialZonesPage.waferSizeLabel / uomLabel.
 */
import { q, query, type Row } from '@core/db';
import { assertSuiteName } from '@core/suite';
import { uomLabel, waferSizeLabel } from '@pages/PatRadialZonesPage';
import { expect, Given, Then, When } from './fixtures';
import { need, note, quoted, todayMMDDYY } from './support';

function zoneRows(name: string, activeOnly = true): Row[] {
  return query(
    `select z.ID, z.ZoneName, z.NoOfZones, z.IsActive, ws.Name WaferSize, u.Name UOM, d.ZoneNumber, d.DistanceFromCenter
       from PAT_Radial_Zones z left join PAT_Radial_Zones_Distance d on d.PAT_Radial_Zone_Id=z.ID
       left join Lookups ws on ws.ID=z.WaferSizeId left join Lookups u on u.ID=z.UnitOfMeasurementId
      where z.ZoneName=${q(name)} ${activeOnly ? 'and z.IsActive=1' : ''} order by z.ID, d.ZoneNumber`,
  );
}

function assertZoneDistances(name: string, distances: readonly number[]): void {
  const rows = zoneRows(name);
  const ids = [...new Set(rows.map((r) => r.ID))];
  expect(ids.length, `active PAT_Radial_Zones rows for ${name}`).toBe(1);
  expect(Number(rows[0]?.NoOfZones), 'NoOfZones').toBe(distances.length);
  expect(rows.map((r) => Number(r.ZoneNumber)), 'zone numbers').toEqual(distances.map((_, i) => i + 1));
  expect(rows.map((r) => Number(r.DistanceFromCenter)), 'distances from center').toEqual([...distances]);
}

When('the user enters Zone Name {string}, selects Wafer Size {string} and UOM {string} and enters "# of Zones" {string}', async ({ zonesPage }, name: string, size: string, uom: string, zones: string) => {
  assertSuiteName(name, 'PAT radial zone');
  await zonesPage.zoneName.fill(name);
  await zonesPage.waferSize.selectOption({ label: waferSizeLabel(size) });
  await zonesPage.uom.selectOption({ label: uomLabel(uom) });
  await zonesPage.enterNoOfZones(zones);
});

Then(/^exactly (\d+) zone rows are shown$/, async ({ zonesPage }, n: string) => {
  await expect(zonesPage.zoneRows()).toHaveCount(Number(n));
});

When(/^the user enters "Distance from Center" (.+?)(?: for zones \d+ to \d+)?(?: and clicks "(Save|Update)")?$/, async ({ zonesPage, scenarioState }, list: string, button: string | undefined) => {
  const values = quoted(list);
  await zonesPage.enterDistances(values);
  if (button) {
    await expect(zonesPage.saveButton).toHaveValue(button);
    scenarioState.set('zoneInfo', await zonesPage.saveAndReadInfo());
  }
});

Then('the information pop-up shows {string} and the user clicks "OK"', async ({ zonesPage, scenarioState }, message: string) => {
  const info = need<string>(scenarioState, 'zoneInfo');
  expect(info).toContain(message);
  await zonesPage.acknowledgeInfo();
});

Then(
  /^"([^"]+)" appears in the PAT Radial Zones table with (?:Wafer Size "([^"]+)", UOM "([^"]+)" and )?# of Zones "(\d+)"$/,
  async ({ zonesPage }, name: string, size: string | undefined, uom: string | undefined, zones: string) => {
    await zonesPage.goto();
    expect(await zonesPage.exists(name, 15_000), `${name} listed`).toBe(true);
    const row = zonesPage.row(name);
    if (size) expect(await zonesPage.grid.cellText(row, 'waferSize')).toBe(waferSizeLabel(size));
    if (uom) expect(await zonesPage.grid.cellText(row, 'unitOfMeasurement')).toBe(uomLabel(uom));
    expect(await zonesPage.grid.cellText(row, 'noOfZones')).toBe(String(zones));
  },
);

Then(/^PAT_Radial_Zones (?:holds an active row for|holds|still holds) "([^"]+)" with (\d+) zones at distances (.+)$/, async ({}, name: string, n: string, list: string) => {
  const distances = list.split(/,\s*|\s+and\s+/).map(Number);
  expect(distances.length).toBe(Number(n));
  assertZoneDistances(name, distances);
});

When(/^the user selects "([^"]+)" and clicks "(Copy|Edit)"$/, async ({ zonesPage }, name: string, action: string) => {
  await zonesPage.goto();
  if (action === 'Copy') await zonesPage.openCopy(name);
  else await zonesPage.openEdit(name);
});

Then('the Copy PAT Radial Zone window opens with Wafer Size {string}, UOM {string} and # of Zones {string}', async ({ zonesPage }, size: string, uom: string, zones: string) => {
  await expect(zonesPage.dialogTitle).toContainText('Copy PAT Radial Zone');
  expect(await zonesPage.selectedText(zonesPage.waferSize)).toBe(waferSizeLabel(size));
  expect(await zonesPage.selectedText(zonesPage.uom)).toBe(uomLabel(uom));
  await expect(zonesPage.noOfZones).toHaveValue(zones);
});

When('the user changes Zone Name to {string} and "# of Zones" to {string} and clicks "Apply"', async ({ zonesPage }, name: string, zones: string) => {
  assertSuiteName(name, 'PAT radial zone');
  await zonesPage.zoneName.fill(name);
  await zonesPage.enterNoOfZones(zones);
  await zonesPage.apply();
});

When('the user changes Wafer Size to {string} and "# of Zones" to {string} and clicks "Apply"', async ({ zonesPage }, size: string, zones: string) => {
  await expect(zonesPage.dialogTitle).toContainText('Edit PAT Radial Zone');
  await zonesPage.waferSize.selectOption({ label: waferSizeLabel(size) });
  await zonesPage.enterNoOfZones(zones);
  await zonesPage.apply();
});

Then('{string} shows Wafer Size {string} and # of Zones {string} in the PAT Radial Zones table', async ({ zonesPage }, name: string, size: string, zones: string) => {
  await zonesPage.goto();
  const row = zonesPage.row(name);
  await expect(row).toBeVisible();
  expect(await zonesPage.grid.cellText(row, 'waferSize')).toBe(waferSizeLabel(size));
  expect(await zonesPage.grid.cellText(row, 'noOfZones')).toBe(String(zones));
});

// ---- 015 filters
Given('the number of rows in the PAT Radial Zones table is recorded', async ({ zonesPage, scenarioState }) => {
  await zonesPage.goto();
  scenarioState.set('zoneRowCount', await zonesPage.grid.rowCount());
});

When(
  'the user enters {string} in the "Name" filter, today\'s date in "Last Updated", {string} in "Wafer Size", {string} in "UOM" and {string} in "# of Zones"',
  async ({ zonesPage }, name: string, size: string, uom: string, zones: string) => {
    const filters: [string, string][] = [
      ['zoneName', name],
      ['updatedDateDisplay', todayMMDDYY()],
      ['waferSize', size],
      ['unitOfMeasurement', uom],
      ['noOfZones', zones],
    ];
    for (const [column, value] of filters) {
      await zonesPage.filter(column, value);
      note('filter', `${column} = "${value}" -> listed: [${(await zonesPage.listedNames()).join(', ')}]`);
    }
  },
);

Then('only {string} is listed', async ({ zonesPage }, name: string) => {
  expect(await zonesPage.listedNames()).toEqual([name]);
});

Then('the Name, Last Updated, Wafer Size, UOM and # of Zones filters are empty', async ({ zonesPage }) => {
  for (const c of ['zoneName', 'updatedDateDisplay', 'waferSize', 'unitOfMeasurement', 'noOfZones']) {
    await expect(zonesPage.grid.filterInput(c), `${c} filter`).toHaveValue('');
  }
});

Then('the table shows the recorded number of rows', async ({ zonesPage, scenarioState }) => {
  await expect(zonesPage.grid.rows()).toHaveCount(need<number>(scenarioState, 'zoneRowCount'));
});

// ---- 016 blank name
When('the user clicks "New PAT Radial Zone", leaves Zone Name blank and clicks "Save"', async ({ zonesPage }) => {
  await zonesPage.openNew();
  await expect(zonesPage.zoneName).toHaveValue('');
  await zonesPage.saveButton.click();
});

Then('the message {string} is displayed', async ({ zonesPage }, message: string) => {
  await expect(zonesPage.dialog.getByText(message, { exact: true })).toBeVisible();
});

// ---- 017 delete
When(/^the user checks "([^"]+)" and "([^"]+)" and clicks "Delete"$/, async ({ zonesPage, scenarioState }, a: string, b: string) => {
  await zonesPage.goto();
  await zonesPage.checkRows([a, b]);
  scenarioState.set('deletedZones', [a, b]);
  await zonesPage.deleteSelectedButton.click();
});

Then('the Confirmation Required pop-up asks {string}', async ({ zonesPage }, question: string) => {
  const dlg = zonesPage.dialogs.dialog(/Confirmation Required/);
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText(question);
});

Then(/^the information pop-up lists "([^"]+)" and "([^"]+)" after "Deleted PAT Radial Zone\(s\):" and the user clicks "OK"$/, async ({ zonesPage, scenarioState }, a: string, b: string) => {
  const info = need<string>(scenarioState, 'zoneInfo');
  const after = info.split('Deleted PAT Radial Zone(s):')[1] ?? '';
  expect(info).toContain('Deleted PAT Radial Zone(s):');
  expect(after).toContain(a);
  expect(after).toContain(b);
  await zonesPage.acknowledgeInfo();
});

Then('neither zone appears in the PAT Radial Zones table', async ({ zonesPage, scenarioState }) => {
  await zonesPage.goto();
  for (const n of need<string[]>(scenarioState, 'deletedZones')) expect(await zonesPage.exists(n, 2_000), `${n} gone`).toBe(false);
});

Then(/^PAT_Radial_Zones stores IsActive = 0 for "([^"]+)"(?: and "([^"]+)")?$/, async ({}, a: string, b: string | undefined) => {
  for (const n of [a, ...(b ? [b] : [])]) {
    const rows = zoneRows(n, false);
    expect(rows.length, `PAT_Radial_Zones row for ${n} exists (soft delete keeps it)`).toBeGreaterThan(0);
    expect(rows.every((r) => r.IsActive === false), `${n} IsActive = 0`).toBe(true);
  }
});

// ---- 052 zonal fixture zone
When('the user opens "Quality & PAT" > "PAT" > "PAT Radial Zones" and deletes {string}, which no rule uses any more', async ({ sideMenu, zonesPage }, name: string) => {
  assertSuiteName(name, 'PAT radial zone');
  const usedBy = query(`select r.Rule_Name from PAT_RulesDetails r join PAT_Radial_Zones z on z.ID=r.Pat_Radial_Zones_Id where z.ZoneName=${q(name)} and r.IsActive=1`);
  expect(usedBy.map((r) => r.Rule_Name), `active rules using ${name}`).toEqual([]);
  await sideMenu.open('Quality & PAT', 'PAT', 'PAT Radial Zones');
  await zonesPage.waitForReady();
  if (!zoneRows(name).length) {
    throw new Error(`${name} is not an active zone: it is created only by TC-PAT-REG-038, which is @automation-deferred`);
  }
  await zonesPage.deleteZone(name);
});
