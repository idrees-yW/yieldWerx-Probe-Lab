/**
 * YWPD-37203 on 4.2.27.22024: Manual AMG Policy Execution scenarios of docs/qa/ywpd-37203/ywpd-37203.feature.
 * Data: CUSTOMER X NDM / WAFER SORT / 4670 / PREBAKE (no other suite uses it). Every policy is AMG-37203-* and is
 * deleted at the end of its case; MA wafers are cleared afterwards with shared/clear-web-wafers.mjs.
 * Select cases with AMG_CASES=one,several,twice,formats,nosave,all,none (default: all of them).
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { lit, query } from '../src/core/db';
import {
  OUT, OUTPUT_DIR, createPolicy, finalProbeSeqs, deletePolicy, logOffset, logSince, lotsOfData, maWafers, manualGenerate, policyId, record, say, sourceWafers,
} from './ywpd-37203-lib';

const want = (k: string): boolean => !process.env.AMG_CASES || process.env.AMG_CASES.split(',').includes(k);
const NS = 'SINF (3 Digit) - No Space After Colon';
const stamp = (): string => new Date().toISOString().replace(/\D/g, '').slice(4, 14);
const filesIn = (): string[] => (fs.existsSync(OUTPUT_DIR) ? fs.readdirSync(OUTPUT_DIR).filter((f) => f.includes('R37203')) : []);

test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

async function runCase(page: import('@playwright/test').Page, key: string, title: string, o: { format?: string; saveAsWafer?: boolean; lots?: string[]; wafers?: (lots: string[]) => string[] | 'all'; twice?: boolean; fileNameText?: string }) {
  const name = `AMG-37203-${key}-${stamp()}`;
  const off = logOffset();
  const before = filesIn();
  say(`${key}: create ${name}`);
  await createPolicy(page, { name, format: o.format ?? NS, saveAsWafer: o.saveAsWafer, fileNameText: o.fileNameText });
  const lots = o.lots ?? [lotsOfData()[0]!];
  const wafers = o.wafers ? o.wafers(lots) : [sourceWafers(lots[0]!)[0]!];
  const runs = [];
  try {
    runs.push(await manualGenerate(page, name, lots, wafers, `${key}-1`));
    if (o.twice) runs.push(await manualGenerate(page, name, lots, wafers, `${key}-2`));
    const ma = maWafers(name);
    const newFiles = filesIn().filter((f) => !before.includes(f));
    const log = logSince(off);
    const res = {
      key, title, policy: name, policyId: policyId(name), format: o.format ?? NS, lots, wafers,
      runs: runs.map((r) => ({ status: r.status, response: r.response, zip: r.zipPath ? path.basename(r.zipPath) : null, entries: r.entries.map((e) => `${e.name} (${e.text.length} chars, ${e.text.split(/\r?\n/).length} lines)`), growl: r.growl, seconds: r.seconds })),
      maWafers: ma, outputFolderNewFiles: newFiles, logLoadErrors: log.loadErrors, logErrors: log.errors.slice(0, 20), logAmg: log.amg.slice(-20),
      identical: o.twice && runs[0]!.entries.length && runs[1]!.entries.length ? runs[0]!.entries.map((e) => e.text).join() === runs[1]!.entries.map((e) => e.text).join() : undefined,
    };
    record(res);
    say(JSON.stringify(res, null, 1).slice(0, 4000));
    return { res, runs };
  } finally {
    await deletePolicy(page, name).catch((e) => say(`delete ${name} failed: ${String(e).slice(0, 200)}`));
  }
}

test('M1 one wafer', async ({ page }) => {
  test.skip(!want('one'));
  test.setTimeout(20 * 60_000);
  const { res, runs } = await runCase(page, 'one', 'one wafer: zip, one map, message, MA wafer, no load error', {});
  expect.soft(runs[0]!.download, 'zip downloaded').toBeTruthy();
  expect.soft(runs[0]!.entries.length, 'one map in the zip').toBe(1);
  expect.soft(res.logLoadErrors, 'no "Could not load file or assembly"').toEqual([]);
  expect.soft(res.maWafers.length, 'one MA wafer saved').toBe(1);
});

test('M2 several wafers of several lots', async ({ page }) => {
  test.skip(!want('several'));
  test.setTimeout(30 * 60_000);
  const lots = lotsOfData().slice(0, 2);
  const pickW = finalProbeSeqs(lots[0]!).slice(0, 2).concat(finalProbeSeqs(lots[1]!).slice(0, 2));
  const { res, runs } = await runCase(page, 'several', 'two lots, two wafers each: one map per wafer', { lots, wafers: () => [...new Set(pickW)] });
  const ids = [...new Set(pickW)];
  expect.soft(runs[0]!.download, 'zip downloaded').toBeTruthy();
  expect.soft(runs[0]!.entries.length, 'one map per selected wafer').toBe(ids.length);
  expect.soft(res.logLoadErrors).toEqual([]);
});

test('M3 twice for the same wafer', async ({ page }) => {
  test.skip(!want('twice'));
  test.setTimeout(30 * 60_000);
  const { res, runs } = await runCase(page, 'twice', 'run twice: two zips, identical maps', { twice: true });
  expect.soft(runs.every((r) => r.download), 'two zips').toBe(true);
  expect.soft(res.identical, 'identical map content').toBe(true);
  expect.soft(res.logLoadErrors).toEqual([]);
});

test('M4 every format', async ({ page }) => {
  test.skip(!want('formats'));
  test.setTimeout(180 * 60_000);
  const formats = (query(`select Name from AssemblyMap_Conversion_FormatTypes order by Id`) as { Name: string }[]).map((r) => r.Name);
  for (const f of formats) {
    await test.step(f, async () => {
      const { res, runs } = await runCase(page, `fmt${formats.indexOf(f) + 1}`, `format ${f}`, { format: f }).catch((e) => {
        record({ key: `fmt-${f}`, title: `format ${f}`, error: String(e).slice(0, 400) });
        throw e;
      });
      expect.soft(runs[0]!.download, `${f}: zip downloaded`).toBeTruthy();
      expect.soft(runs[0]!.entries.length, `${f}: one map`).toBe(1);
      expect.soft(res.logLoadErrors, `${f}: no load error`).toEqual([]);
    }).catch(() => undefined);
  }
});

test('M5 Save Assembly Map as Wafer unchecked', async ({ page }) => {
  test.skip(!want('nosave'));
  test.setTimeout(20 * 60_000);
  const { res, runs } = await runCase(page, 'nosave', '"Save Assembly Map as Wafer" unchecked: zip, no MA wafer', { saveAsWafer: false });
  expect.soft(runs[0]!.download).toBeTruthy();
  expect.soft(res.maWafers.length, 'no MA wafer').toBe(0);
  expect.soft(res.logLoadErrors).toEqual([]);
});

test('M6 every wafer of a lot', async ({ page }) => {
  test.skip(!want('all'));
  test.setTimeout(40 * 60_000);
  const lot = lotsOfData()[0]!;
  const n = sourceWafers(lot).length;
  const { res, runs } = await runCase(page, 'all', `every wafer of lot ${lot} (${n} wafers)`, { lots: [lot], wafers: () => 'all' });
  expect.soft(runs[0]!.download).toBeTruthy();
  expect.soft(runs[0]!.entries.length, 'one map per wafer').toBe(n);
  expect.soft(res.logLoadErrors).toEqual([]);
});

test('M7 nothing selected', async ({ page }) => {
  test.skip(!want('none'));
  test.setTimeout(10 * 60_000);
  const off = logOffset();
  await page.goto('/assemblymap/ManualAMGPolicySelection');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const btn = page.locator('#btn-process-wafers');
  const enabled = await btn.isEnabled();
  let dialog = '';
  page.once('dialog', (d) => { dialog = d.message(); void d.dismiss(); });
  const dl = page.waitForEvent('download', { timeout: 20_000 }).then(() => true).catch(() => false);
  const req = page.waitForRequest((r) => /GenerateAssemblyMapManually/i.test(r.url()), { timeout: 20_000 }).then(() => true).catch(() => false);
  if (enabled) await btn.click();
  await page.waitForTimeout(3000);
  const msg = ((await page.locator('.jGrowl-message, #message-dialog, .modal.in, .ui-dialog').allInnerTexts().catch(() => [])) ?? []).join(' | ').replace(/\s+/g, ' ').trim();
  await page.screenshot({ path: path.join(OUT, 'none-after-click.png') });
  const res = { key: 'none', title: 'nothing selected', buttonEnabled: enabled, browserDialog: dialog, pageMessage: msg.slice(0, 300), downloaded: await dl, serverCalled: await req, maWaferCountSince: Number(query(`select count(*) n from WAFER where Probing_Sequence = -12 and Wafer_Sequence > (select max(Wafer_Sequence) - 1000 from WAFER) and Policy_Name like ${lit('AMG-37203-none%')}`)[0]?.n), log: logSince(off) };
  record(res);
  say(JSON.stringify(res));
  expect.soft(res.downloaded, 'nothing downloaded').toBe(false);
});

test('M2b several wafers of several lots, lot id in the file name', async ({ page }) => {
  test.skip(!want('several2'));
  test.setTimeout(30 * 60_000);
  const lots = lotsOfData().slice(0, 2);
  const ids = finalProbeSeqs(lots[0]!).slice(0, 2).concat(finalProbeSeqs(lots[1]!).slice(0, 2));
  const { res, runs } = await runCase(page, 'several2', 'two lots, two wafers each, File Name Format R37203_@LotID_@WaferID', { lots, wafers: () => ids, fileNameText: 'R37203_@LotID_' });
  expect.soft(runs[0]!.entries.length, 'one map per selected wafer').toBe(ids.length);
  expect.soft(res.maWafers.length).toBe(ids.length);
});

test('M4b A-PM-90A format save', async ({ page }) => {
  test.skip(!want('fmt5'));
  test.setTimeout(20 * 60_000);
  await runCase(page, 'fmt5', 'format Wafer Map Format (A-PM-90A/UF Series)', { format: 'Wafer Map Format (A-PM-90A/UF Series)' });
});

/** QA owner 2026-12-09: "Generate" with a policy but no wafer, and with wafers but no policy */
test('M8 partial selection', async ({ page }) => {
  test.skip(!want('partial'));
  test.setTimeout(20 * 60_000);
  const name = `AMG-37203-val-${stamp()}`;
  await createPolicy(page, { name, format: NS });
  const out: Record<string, unknown>[] = [];
  const probe = async (label: string): Promise<void> => {
    const off = logOffset();
    let dialog = '';
    const onDialog = (d: import('@playwright/test').Dialog): void => { dialog = d.message(); void d.dismiss(); };
    page.on('dialog', onDialog);
    const btn = page.locator('#btn-process-wafers');
    const enabled = await btn.isEnabled();
    const dl = page.waitForEvent('download', { timeout: 20_000 }).then(() => true).catch(() => false);
    const req = page.waitForResponse((r) => /GenerateAssemblyMapManually/i.test(r.url()), { timeout: 20_000 }).then(async (r) => `${r.status()} ${(await r.text().catch(() => '')).slice(0, 120)}`).catch(() => 'no request');
    const maBefore = maWafers(name).length;
    if (enabled) await btn.click();
    await page.waitForTimeout(4000);
    const msg = ((await page.getByText(/select|please|error|success|generated/i).locator('visible=true').allInnerTexts().catch(() => [])) ?? []).join(' | ').replace(/\s+/g, ' ').slice(0, 400);
    await page.screenshot({ path: path.join(OUT, `partial-${label}.png`) });
    page.off('dialog', onDialog);
    const r = { key: `partial-${label}`, buttonEnabled: enabled, browserDialog: dialog, pageText: msg, server: await req, downloaded: await dl, newMaWafers: maWafers(name).length - maBefore, loadErrors: logSince(off).loadErrors };
    out.push(r);
    record(r);
    say(JSON.stringify(r));
  };
  const sel = async (id: string, label: string): Promise<void> => {
    await page.locator(`#${id} option`, { hasText: label }).first().waitFor({ state: 'attached', timeout: 60_000 });
    await page.locator(`#${id}`).selectOption({ label });
    await page.waitForTimeout(1000);
  };
  const header = async (): Promise<void> => {
    await page.goto('/assemblymap/ManualAMGPolicySelection');
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await sel('Facility', 'CUSTOMER X NDM'); await sel('WorkCenter', 'WAFER SORT'); await sel('DeviceName', '4670'); await sel('TestProgram', 'PREBAKE');
  };
  try {
    // A: policy selected, no lot / wafer
    await header();
    await page.locator('#PoliciesGrid tr.jqgrow', { hasText: name }).first().click();
    await page.waitForTimeout(3000);
    // clicking the policy auto-ticks the first lot and its first wafer (observed 2026-12-09): record, then untick them
    const auto = { lots: await page.locator('#LotsGrid tr.jqgrow input[type=checkbox]:checked').count(), wafers: await page.locator('#WafersGrid tr.jqgrow input[type=checkbox]:checked').count() };
    say('auto-ticked after the policy click: ' + JSON.stringify(auto));
    record({ key: 'partial-auto-tick', ...auto });
    for (const cb of await page.locator('#WafersGrid tr.jqgrow input[type=checkbox]:checked').all()) await cb.click();
    await page.waitForTimeout(1000);
    await probe('policy-no-wafer');
    for (const cb of await page.locator('#LotsGrid tr.jqgrow input[type=checkbox]:checked').all()) await cb.click();
    await page.waitForTimeout(2000);
    say('wafer rows after unticking the lot: ' + (await page.locator('#WafersGrid tr.jqgrow').count()));
    await probe('policy-no-lot');
    // B: lot + wafer ticked, no policy row selected
    await header();
    const lrow = page.locator('#LotsGrid tr.jqgrow', { hasText: '73631' }).first();
    const lotRows = await lrow.waitFor({ timeout: 20_000 }).then(() => true).catch(() => false);
    say('without a policy, lot rows offered: ' + lotRows + ', wafer rows: ' + (await page.locator('#WafersGrid tr.jqgrow').count()));
    record({ key: 'partial-no-policy-grid', lotRowsOffered: lotRows, waferRows: await page.locator('#WafersGrid tr.jqgrow').count() });
    await page.screenshot({ path: path.join(OUT, 'partial-no-policy.png') });
    if (!lotRows) { await probe('no-policy'); return; }
    await lrow.locator('input[type=checkbox]').click();
    await page.waitForTimeout(2000);
    const wrow = page.locator('#WafersGrid tr.jqgrow').first();
    if (!(await wrow.waitFor({ timeout: 20_000 }).then(() => true).catch(() => false))) {
      say('lot ticked without a policy: wafer rows ' + (await page.locator('#WafersGrid tr.jqgrow').count()));
      await probe('lot-no-policy');
      return;
    }
    await wrow.locator('input[type=checkbox]').click();
    await page.waitForTimeout(1000);
    await probe('wafer-no-policy');
  } finally {
    await deletePolicy(page, name).catch((e) => say(`delete ${name} failed: ${String(e).slice(0, 200)}`));
  }
});
