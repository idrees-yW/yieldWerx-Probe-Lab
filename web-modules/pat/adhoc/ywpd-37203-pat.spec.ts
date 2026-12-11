/**
 * YWPD-37203 on 4.2.27.22024 (QA owner 2026-12-09): Manual PAT "Export" (and the state of "PRINT MAP TO EXPORT").
 * Uses the PAT suite's policy PAT-REG-CXNDM-POL-STATIC-TP (created just before by TC-PAT-REG-001/018 with
 * PAT_SKIP_RESET=1, deleted afterwards by the suite teardown). Nothing is saved: no "SAVE TO YIELDWERX".
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { ManualPatPage } from '../src/pages/ManualPatPage';
import { ManualPatResultPage } from '../src/pages/ManualPatResultPage';

const OUT = path.resolve(__dirname, '..', '..', 'spc', 'reports', 'ywpd-37203', 'pat');
const LOG = 'C:/YieldWerxLogs/yw_web.log';
const POLICY = process.env.PAT_POLICY ?? 'PAT-REG-CXNDM-POL-STATIC-TP';
const FACILITY = process.env.PAT_FACILITY ?? 'CUSTOMER X NDM';

test('YWPD-37203 Manual PAT Export', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const off = fs.statSync(LOG).size;
  const m = new ManualPatPage(page);
  await m.goto();
  await m.selectFacility(FACILITY);
  await m.selectTestProgram('PREBAKE');
  await m.selectLot('73631');
  await m.selectOnlyWafer('2');
  await m.selectPolicy(POLICY);
  await m.runPat();
  const r = new ManualPatResultPage(page);
  await r.execute();
  await r.waitForWaferMapYields();
  await r.openTab('Wafer Map');
  await page.screenshot({ path: path.join(OUT, 'result.png') });
  const printMap = page.getByRole('button', { name: 'PRINT MAP TO EXPORT', exact: true });
  const printState = (await printMap.count()) ? ((await printMap.first().isEnabled()) ? 'enabled' : 'disabled') : 'not shown';
  const downloads: { name: string; file: string; bytes: number }[] = [];
  page.on('download', async (d) => {
    const file = path.join(OUT, d.suggestedFilename());
    await d.saveAs(file);
    downloads.push({ name: d.suggestedFilename(), file, bytes: fs.statSync(file).size });
  });
  const ctrls = await page.evaluate(() => [...document.querySelectorAll('button, input[type=button], a')].filter((e) => /xport|rint/i.test((e.textContent ?? '') + ((e as HTMLInputElement).value ?? '') + (e.id ?? ''))).map((e) => `${e.tagName}#${e.id} "${((e.textContent ?? '') + ((e as HTMLInputElement).value ?? '')).trim().slice(0, 40)}" shown=${(e as HTMLElement).offsetParent !== null} disabled=${(e as HTMLButtonElement).disabled ?? ''}`));
  console.log('EXPORT/PRINT CONTROLS', ctrls);
  await page.screenshot({ path: path.join(OUT, 'result-full.png'), fullPage: true });
  console.log('visible texts with Export:', await page.getByText(/export/i).filter({ visible: true }).allInnerTexts());
  for (const tab of ['Histogram', 'Trend', 'Summary'] as const) {
    await r.openTab(tab).catch(() => undefined);
    console.log(tab, 'Export visible:', await r.exportButton.count());
  }
  await r.openTab('Wafer Map');
  await expect(r.exportButton, '"Export" on the Manual PAT result page').toHaveCount(1);
  await r.exportButton.click();
  await expect.poll(() => downloads.length, { timeout: 120_000, message: 'Export downloads' }).toBeGreaterThan(0);
  await page.waitForTimeout(10_000); // one download per chart; let them all arrive
  let printDownload = '';
  if (printState === 'enabled') {
    const before = downloads.length;
    await printMap.first().click();
    await expect.poll(() => downloads.length, { timeout: 120_000 }).toBeGreaterThan(before);
    printDownload = downloads.at(-1)!.name;
  }
  const lines = fs.readFileSync(LOG).subarray(off).toString('utf8').split(/\r?\n/);
  const res = {
    policy: POLICY, facility: FACILITY, lot: '73631', wafer: '2', printMapToExport: printState, printDownload,
    downloads: downloads.map((d) => `${d.name} (${d.bytes} bytes)`),
    loadErrors: lines.filter((l) => /Could not load file or assembly/i.test(l)).map((l) => l.slice(0, 300)),
    errors: lines.filter((l) => /\b(ERROR|FATAL)\b|Exception/.test(l)).map((l) => l.slice(0, 300)).slice(0, 20),
  };
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  expect.soft(res.loadErrors).toEqual([]);
  expect.soft(downloads.every((d) => d.bytes > 0), 'every downloaded file is non-empty').toBe(true);
});
