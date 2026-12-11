/**
 * 01-gdbn-bin-colors.feature — expected values come from GDBN_BinColors, read
 * before the action; never from the screen under test.
 */
import { lit, query } from '@core/db';
import { Given, Then, When, expect } from './fixtures';

type ColorRow = { Name: string; Color: string };
const dbColors = (): ColorRow[] => query<ColorRow>('select Name, Color from GDBN_BinColors order by ID');
const norm = (hex: string): string => hex.replace(/^#/, '').trim().toUpperCase();
const hexToRgb = (hex: string): string => {
  const h = norm(hex);
  return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`;
};

Then('the Bin Colors window lists each color with a name and a description', async ({ binColorsPage }) => {
  const rows = await binColorsPage.rows();
  expect(rows.length, 'at least one bin color row').toBeGreaterThan(0);
  for (const r of rows) {
    expect(r.name, 'every row has a name').not.toBe('');
    expect(r.description, `row "${r.name}" has a description`).not.toBe('');
    expect(r.color, `row "${r.name}" has a color`).toMatch(/^#?[0-9A-Fa-f]{6}$/);
  }
});

When('the user clicks {string} on the Bin Colors window', async ({ binColorsPage, scenarioState }, button: string) => {
  expect(button).toBe('Save');
  scenarioState.set('binColorsShown', await binColorsPage.rows());
  await binColorsPage.save();
});

Then(
  'the count of GDBN_BinColors rows with IsActive = 1 equals the number of rows in the Bin Colors window',
  async ({ binColorsPage }) => {
    const hasIsActive = query(
      "select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME = 'GDBN_BinColors' and COLUMN_NAME = 'IsActive'",
    ).length;
    expect(
      hasIsActive,
      'GDBN_BinColors has an IsActive column (on 4.2.27.22021 it has only ID, Name, Color — the case text needs amending)',
    ).toBe(1);
    const active = Number(query('select count(*) n from GDBN_BinColors where IsActive = 1')[0]?.n);
    await binColorsPage.goto();
    expect(active).toBe((await binColorsPage.rows()).length);
  },
);

Then('every GDBN_BinColors row stores the same color code the Bin Colors window shows for that name', async ({ binColorsPage }) => {
  await binColorsPage.goto();
  const shown = await binColorsPage.rows();
  const db = dbColors();
  for (const r of shown) {
    const row = db.find((d) => d.Name === r.name);
    expect(row, `GDBN_BinColors row for "${r.name}"`).toBeDefined();
    expect(norm(row?.Color ?? ''), `color of "${r.name}"`).toBe(norm(r.color));
  }
});

Given('the GDBN_BinColors color codes are read from the database as the baseline', async ({ scenarioState }) => {
  const base = dbColors();
  expect(base.length).toBeGreaterThan(0);
  scenarioState.set('binBaseline', base);
});

When('the user changes the color of the first listed bin color to {string}', async ({ binColorsPage, scenarioState }, hex: string) => {
  const rows = await binColorsPage.rows();
  scenarioState.set('firstBinName', rows[0]?.name);
  await binColorsPage.setColor(0, hex);
});

Then('the color swatch of the first listed bin color shows {string}', async ({ binColorsPage }, hex: string) => {
  await expect.poll(() => binColorsPage.swatchRgb(0)).toBe(hexToRgb(hex));
  expect(norm((await binColorsPage.rows())[0]?.color ?? '')).toBe(norm(hex));
});

Then('GDBN_BinColors stores {string} for the first listed bin color name', async ({ scenarioState }, hex: string) => {
  const name = scenarioState.get('firstBinName') as string;
  await expect
    .poll(() => norm(String(query(`select Color c from GDBN_BinColors where Name = ${lit(name)}`)[0]?.c ?? '')), { timeout: 30_000 })
    .toBe(norm(hex));
});

Then('every other GDBN_BinColors row still stores its baseline color code', async ({ scenarioState }) => {
  const base = scenarioState.get('binBaseline') as ColorRow[];
  const name = scenarioState.get('firstBinName') as string;
  const now = dbColors();
  for (const b of base.filter((x) => x.Name !== name))
    expect(norm(now.find((n) => n.Name === b.Name)?.Color ?? ''), `color of "${b.Name}"`).toBe(norm(b.Color));
});

When(
  'the user restores the first listed bin color to its baseline color code and clicks {string}',
  async ({ binColorsPage, scenarioState }, button: string) => {
    expect(button).toBe('Save');
    const base = scenarioState.get('binBaseline') as ColorRow[];
    const name = scenarioState.get('firstBinName') as string;
    const original = base.find((b) => b.Name === name)?.Color;
    expect(original, `baseline color of "${name}"`).toBeDefined();
    await binColorsPage.goto();
    await binColorsPage.setColor(0, original as string);
    await binColorsPage.save();
  },
);

Then('every GDBN_BinColors row stores its baseline color code', async ({ scenarioState }) => {
  const base = scenarioState.get('binBaseline') as ColorRow[];
  await expect
    .poll(() => dbColors().map((r) => `${r.Name}=${norm(r.Color)}`).join(','), { timeout: 30_000 })
    .toBe(base.map((r) => `${r.Name}=${norm(r.Color)}`).join(','));
});
