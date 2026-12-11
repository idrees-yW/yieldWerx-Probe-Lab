/**
 * YWPD-37203 helpers (QA owner 2026-12-09: run every scenario except CLM on 4.2.27.22024).
 * Assembly Map policy create/delete, Manual AMG generate, zip reading, yw_web.log scan, MA-wafer query.
 * Policies are named AMG-37203-* and are deleted by the case that created them ("Delete" removes their files).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { expect, type Download, type Page } from '@playwright/test';
import { lit, query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';

export const OUT = path.join(PROJECT_ROOT, 'reports', 'ywpd-37203');
export const DATA = { facility: 'CUSTOMER X NDM', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE' };
export const OUTPUT_DIR = 'D:\\D Drive Data\\AMG';
const WEB_LOG = 'C:/YieldWerxLogs/yw_web.log';

export const say = (m: string): void => console.log(`${new Date().toTimeString().slice(0, 8)}  ${m}`);
export const logOffset = (): number => fs.statSync(WEB_LOG).size;
/** yw_web.log lines written since `from` that matter for this ticket */
export function logSince(from: number): { loadErrors: string[]; errors: string[]; amg: string[] } {
  const lines = fs.readFileSync(WEB_LOG).subarray(from).toString('utf8').split(/\r?\n/);
  return {
    loadErrors: lines.filter((l) => /Could not load file or assembly/i.test(l)).map((l) => l.slice(0, 300)),
    errors: lines.filter((l) => /\b(ERROR|FATAL)\b|Exception/.test(l)).map((l) => l.slice(0, 300)),
    amg: lines.filter((l) => /AMG|Assembly Map/i.test(l)).map((l) => l.slice(0, 300)),
  };
}

export interface ZipEntry { name: string; text: string }
/** read every entry of a zip as text (System.IO.Compression in PowerShell; names and contents as JSON) */
export function readZip(file: string): ZipEntry[] {
  const ps = `Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[System.IO.Compression.ZipFile]::OpenRead('${file.replace(/'/g, "''")}'); $r=@(); foreach($e in $z.Entries){ $sr=New-Object System.IO.StreamReader($e.Open()); $r+=[pscustomobject]@{name=$e.FullName; text=$sr.ReadToEnd()}; $sr.Close() }; $z.Dispose(); ConvertTo-Json -InputObject @($r) -Depth 3 -Compress`;
  const out = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  return JSON.parse(out) as ZipEntry[];
}

export interface PolicyOpts { name: string; format: string; saveAsWafer?: boolean; from?: string; fileNameText?: string }

/** Assembly Map Policies > Create: General name, Parameter data + "Generate Assembly Map From", Generation format, Output local path, Save */
export async function createPolicy(page: Page, o: PolicyOpts): Promise<void> {
  await page.goto('/AssemblyMap/index');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.locator('#btn-new-policy').click();
  await page.locator('#Assembly_Policy_Name').waitFor({ state: 'visible', timeout: 60_000 });
  await page.locator('#Assembly_Policy_Name').fill(o.name);
  await page.locator('#parameter-tab').click();
  const pick = async (id: string, label: string): Promise<void> => {
    for (let i = 0; i < 10; i++) {
      await page.locator(`#${id} option`).filter({ hasText: label }).first().waitFor({ state: 'attached', timeout: 60_000 });
      await page.waitForTimeout(1500); // the list is repopulated asynchronously after the previous pick
      await page.locator(`#${id}`).selectOption({ label });
      await page.waitForTimeout(1500);
      const sel = await page.locator(`#${id}`).evaluate((s: HTMLSelectElement) => [...s.selectedOptions].map((x) => x.text.trim()).join());
      if (sel === label) return;
    }
    throw new Error(`${id}: could not keep ${label} selected`);
  };
  await pick('Facility', DATA.facility);
  await pick('Work_Center', DATA.workCenter);
  await pick('Device', DATA.device);
  await pick('Test_Program', DATA.testProgram);
  await page.locator('#GenerateAssemblyMapFrom').selectOption({ label: o.from ?? 'Pre PAT Final Probe (Probe Pass 1 OR M)' });
  await page.locator('#generation-tab').click();
  await page.locator('#Conversion_FileFormat').selectOption({ label: o.format });
  await page.locator('#output-tab').click();
  await page.locator('#LocalDirectory_Location').fill(OUTPUT_DIR);
  await page.locator('#rdbtnrename').check();
  // File Name Format: plain text plus the @WaferID token (set as a value; the autocomplete list is not needed for it)
  const fn = page.locator('#selectFileName');
  await fn.fill(`${o.fileNameText ?? 'R37203_'}@WaferID`);
  await fn.dispatchEvent('change');
  await page.locator('#LocalDirectory_Pass').click();
  say(`File Name Format = ${await fn.inputValue()}`);
  await page.locator('#rdbtnLocal').check();
  await page.locator('#add-path').click();
  await page.waitForTimeout(1500);
  const save = page.locator('#IsSaveWafer');
  if ((await save.isChecked()) !== (o.saveAsWafer ?? true)) await save.click();
  await page.screenshot({ path: path.join(OUT, `${o.name}-before-save.png`) });
  const tp = await page.locator('#Test_Program').evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim());
  if (tp !== DATA.testProgram) throw new Error(`Test_Program changed to ${tp} before Save`);
  await page.locator('#btn-save').click();
  await page.waitForTimeout(4000);
  const msgs = ((await page.locator('.bootstrap-growl, .alert, .field-validation-error, .error, .text-danger').filter({ visible: true }).allInnerTexts().catch(() => [])) ?? []).join(' | ').replace(/s+/g, ' ').trim();
  if (msgs) say('after Save: ' + msgs.slice(0, 300));
  await page.screenshot({ path: path.join(OUT, o.name + '-after-save.png') });
  await expect.poll(() => Number(query(`select count(*) n from AssemblyMapPolicy where Assembly_Policy_Name = ${lit(o.name)} and IsDeleted = 0`)[0]?.n), { timeout: 60_000, message: `policy ${o.name} saved` }).toBe(1);
  await page.waitForURL(/AssemblyMap\/Index/, { timeout: 30_000 }).catch(() => undefined); // Save reloads the policies page
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(1500);
}

export const policyId = (name: string): number => Number(query(`select ID from AssemblyMapPolicy where Assembly_Policy_Name = ${lit(name)} and IsDeleted = 0`)[0]?.ID);

/** delete the policy from the grid with "Delete" (removes its generated files) */
export async function deletePolicy(page: Page, name: string): Promise<void> {
  await page.goto('/AssemblyMap/index');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const row = page.locator('#AssemblyMapsGrid tr', { hasText: name });
  await row.first().waitFor({ timeout: 60_000 });
  const del = row.first().locator('td[aria-describedby="AssemblyMapsGrid_Delete"] button.griddelete');
  await del.scrollIntoViewIfNeeded();
  await del.click();
  // the policy delete confirmation is #my-modal (loaded by deleteRow into #modal-content5); its Continue calls
  // deletePolicy(). (#modal-delete-confirm / #btn-delete belong to the generated-file grid, not to the policy.)
  const dlg = page.locator('#my-modal');
  await dlg.getByText('Number of Wafers').waitFor({ state: 'visible', timeout: 60_000 });
  await dlg.locator('input[type=radio]').first().check(); // "Delete" (the first option)
  await dlg.getByText('Continue', { exact: true }).or(dlg.getByRole('button', { name: 'Continue' })).first().click();
  await expect.poll(() => Number(query(`select count(*) n from AssemblyMapPolicy where Assembly_Policy_Name = ${lit(name)} and IsDeleted = 0`)[0]?.n), { timeout: 60_000, message: `policy ${name} deleted` }).toBe(0);
  await page.waitForTimeout(3500); // deletePolicy() reloads the page 2 s after "Policy is deleted."
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

export interface GenResult { response: string; status: number; download?: Download; zipPath?: string; entries: ZipEntry[]; growl: string; seconds: number }

/** Manual AMG Policy Execution: select data, the policy, the lots and wafers, click Generate; capture response, download and growl */
export async function manualGenerate(page: Page, policy: string, lots: string[], wafers: string[] | 'all', tag: string): Promise<GenResult> {
  await page.goto('/assemblymap/ManualAMGPolicySelection');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const sel = async (id: string, label: string): Promise<void> => {
    await page.locator(`#${id} option`, { hasText: label }).first().waitFor({ state: 'attached', timeout: 60_000 });
    await page.locator(`#${id}`).selectOption({ label });
    await page.waitForTimeout(1000);
  };
  await sel('Facility', DATA.facility);
  await sel('WorkCenter', DATA.workCenter);
  await sel('DeviceName', DATA.device);
  await sel('TestProgram', DATA.testProgram);
  const prow = page.locator('#PoliciesGrid tr.jqgrow', { hasText: policy });
  await prow.first().waitFor({ timeout: 60_000 });
  await prow.first().click();
  await page.waitForTimeout(1500);
  for (const lot of lots) {
    const lrow = page.locator('#LotsGrid tr.jqgrow', { hasText: lot });
    await lrow.first().waitFor({ timeout: 60_000 });
    const cb = lrow.first().locator('input[type=checkbox]');
    if (!(await cb.isChecked())) await cb.click();
    await page.waitForTimeout(1500);
  }
  await page.locator('#WafersGrid tr.jqgrow').first().waitFor({ timeout: 60_000 });
  if (wafers === 'all') {
    const all = page.locator('#cb_WafersGrid');
    if (!(await all.isChecked())) await all.click();
  } else {
    for (const w of wafers) {
      // "#<Wafer_Sequence>" selects one exact wafer (two lots can have the same Wafer_ID); otherwise match the Wafer_ID
      const col = w.startsWith('#') ? 'WafersGrid_Wafer_Sequence' : 'WafersGrid_Wafer_ID';
      const v = w.replace(/^#/, '');
      const rows = page.locator('#WafersGrid tr.jqgrow').filter({ has: page.locator(`td[aria-describedby="${col}"]`, { hasText: new RegExp(`^\\s*${v}\\s*$`) }) });
      await rows.first().waitFor({ timeout: 30_000 });
      const cb = rows.first().locator('input[type=checkbox]');
      if (!(await cb.isChecked())) await cb.click();
    }
  }
  await page.screenshot({ path: path.join(OUT, `${tag}-selection.png`) });
  const t0 = Date.now();
  const respP = page.waitForResponse((r) => /GenerateAssemblyMapManually/i.test(r.url()), { timeout: 10 * 60_000 });
  const dlP = page.waitForEvent('download', { timeout: 10 * 60_000 }).catch(() => undefined);
  await page.locator('#btn-process-wafers').click();
  const resp = await respP;
  const body = await resp.text().catch(() => '');
  const download = await Promise.race([dlP, new Promise<undefined>((r) => setTimeout(() => r(undefined), 3 * 60_000))]);
  const g = page.getByText(/generated successfully|error|fail|unable/i).locator('visible=true');
  await g.first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const growl = ((await g.allInnerTexts().catch(() => [])) ?? []).join(' | ').replace(/\s+/g, ' ').trim().slice(0, 300);
  await page.screenshot({ path: path.join(OUT, `${tag}-after-generate.png`) });
  let zipPath: string | undefined;
  let entries: ZipEntry[] = [];
  if (download) {
    zipPath = path.join(OUT, 'downloads', `${tag}__${download.suggestedFilename()}`);
    fs.mkdirSync(path.dirname(zipPath), { recursive: true });
    await download.saveAs(zipPath);
    entries = readZip(zipPath);
  }
  return { response: body.slice(0, 300), status: resp.status(), download, zipPath, entries, growl, seconds: Math.round((Date.now() - t0) / 1000) };
}

/** MA wafers (Probing_Sequence -12) saved for the policy */
export const maWafers = (policyName: string): { Wafer_Sequence: number; Wafer_ID: string; IsActive: boolean; Lot_ID: string }[] =>
  query(`select w.Wafer_Sequence, w.Wafer_ID, w.IsActive, l.Lot_ID from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Probing_Sequence = -12 and w.Policy_Name = ${lit(policyName)} order by w.Wafer_Sequence`) as never;

/** final-probe wafers of a lot for the suite data (merged M when it exists, else probe 1) */
/** "#<Wafer_Sequence>" of each wafer of the lot as the Manual AMG grid lists it: the merged M wafer (-1) when it exists, else probe 1 */
export const finalProbeSeqs = (lot: string): string[] =>
  (query(`select max(case when w.Probing_Sequence = -1 then w.Wafer_Sequence end) m, max(case when w.Probing_Sequence = 1 then w.Wafer_Sequence end) p from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = ${lit(DATA.facility)} and l.Part_Type = ${lit(DATA.device)} and l.Program_Name = ${lit(DATA.testProgram)} and l.Lot_ID = ${lit(lot)} and w.Probing_Sequence in (1, -1) group by w.Wafer_ID order by w.Wafer_ID`) as { m: number | null; p: number | null }[]).map((r) => `#${r.m ?? r.p}`);

export const sourceWafers = (lot: string): string[] =>
  (query(`select distinct w.Wafer_ID from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = ${lit(DATA.facility)} and l.Part_Type = ${lit(DATA.device)} and l.Program_Name = ${lit(DATA.testProgram)} and l.Lot_ID = ${lit(lot)} and w.Probing_Sequence in (1, -1) order by w.Wafer_ID`) as { Wafer_ID: string }[]).map((r) => r.Wafer_ID);

export const lotsOfData = (): string[] =>
  (query(`select distinct l.Lot_ID from LOT l join WAFER w on w.Lot_Sequence = l.Lot_Sequence where l.Facility_ID = ${lit(DATA.facility)} and l.Part_Type = ${lit(DATA.device)} and l.Program_Name = ${lit(DATA.testProgram)} and w.Probing_Sequence in (1, -1) order by l.Lot_ID`) as { Lot_ID: string }[]).map((r) => r.Lot_ID);

export function record(result: Record<string, unknown>): void {
  const f = path.join(OUT, 'results.json');
  const all = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as unknown[]) : [];
  all.push({ at: new Date().toISOString(), ...result });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(f, JSON.stringify(all, null, 1));
}
