/** YWPD-37203: MR2 "Export to Excel" on 22024 with every required filter set. Read-only. */
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { SpcReportPage } from '../src/pages/SpcPages';
import { OUT, logOffset, logSince } from './ywpd-37203-lib';
test('MR2 export', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const dir = path.join(OUT, 'smoke');
  const off = logOffset();
  const r = new SpcReportPage(page);
  await r.open('mr2');
  await r.choose('SelectedDevices', ['4670']);
  const opts = async (id: string) => page.evaluate((i) => [...(document.getElementById(i) as HTMLSelectElement).options].map((o) => o.text.trim()), id);
  const charts = await opts('SelectedChartType');
  const bins = await opts('SelectedBinType');
  console.log('chart types', charts, 'bin types', bins);
  await r.choose('SelectedChartType', [charts.find((c) => /Lot/i.test(c)) ?? charts[0]!]);
  await r.choose('SelectedBinType', [bins[0]!]);
  await r.setDates('01/01/2020', new Date().toLocaleDateString('en-US'));
  await r.search();
  console.log('rows', (await r.rows()).length);
  const f = await r.exportExcel(dir);
  console.log('MR2 export', path.basename(f), fs.statSync(f).size, 'bytes, signature', fs.readFileSync(f).subarray(0, 2).toString());
  console.log('loadErrors', logSince(off).loadErrors);
});
