/**
 * Reproduce the older Manual GDBN issues raised in the YWPD-36829 / 36830 review (Hamdah Iqbal / Javed Iqbal, 2026-12-10)
 * on build 4.2.27.22024, CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lot 73631, QA-owned policy QA-MG-Repro-Policy.
 *   A  after APPLY, switching the shown wafer before SAVE ALL loses that wafer's copied dies
 *   B  after APPLY, a new selection + SAVE ALL saves the wafers of the old session
 *   C  two DOWN GRADE batches on one wafer: only the last batch is saved
 *   D  SAVE ALL vs SAVE TO YIELDWERX: requests sent and result returned (the "unpivot" step)
 * Expected values come from the source die table (prebake_001) and the user's picks, never from the page. Every MG
 * wafer saved here is recorded in reports/adhoc-output/mg-issues-wafers.json (cleanup deletes only those).
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/mg-issues-repro.spec.ts [-g A]
 */
import fs from 'node:fs';
import { test, type Page } from '@playwright/test';
import { query } from '@core/db';
import { ManualGdbnPage } from '@pages/index';

const POLICY = 'QA-MG-Repro-Policy';
const OUT = 'reports/mg-issues';
const W = { w1: 1074, w3: 1076, w4: 1077, w6: 1081 } as const;

const WAFERS_FILE = `${OUT}/mg-issues-wafers.json`;
const results: Record<string, unknown> = fs.existsSync(`${OUT}/mg-issues-results.json`) ? JSON.parse(fs.readFileSync(`${OUT}/mg-issues-results.json`, 'utf8')) : {};
const saveResult = (k: string, v: unknown): void => {
  results[k] = v;
  fs.writeFileSync(`${OUT}/mg-issues-results.json`, JSON.stringify(results, null, 1));
  console.log(`[${k}] ${JSON.stringify(v, null, 1)}`);
};

type Mg = { seq: number; wid: string; good: number; created: string };
const maxSeq = (): number => Number(query('select max(Wafer_Sequence) m from WAFER')[0]?.m ?? 0);
const newMg = (after: number): Mg[] =>
  query(`select Wafer_Sequence seq, Wafer_ID wid, Good_Count good, convert(varchar(19), Wafer_Start_Time, 120) created from WAFER where Probing_Sequence = -6 and Policy_Name = '${POLICY}' and Wafer_Sequence > ${after} order by Wafer_Sequence`).map((r) => ({
    seq: Number(r.seq), wid: String(r.wid), good: Number(r.good), created: String(r.created),
  }));
function record(mgs: Mg[], tag: string): void {
  const prev = fs.existsSync(WAFERS_FILE) ? (JSON.parse(fs.readFileSync(WAFERS_FILE, 'utf8')) as unknown[]) : [];
  fs.writeFileSync(WAFERS_FILE, JSON.stringify([...prev, ...mgs.map((m) => ({ ...m, tag }))], null, 1));
}
async function waitMg(after: number, n: number, tag: string, ms = 240_000): Promise<Mg[]> {
  const t0 = Date.now();
  let got = newMg(after);
  // wait for n wafers, then 20 s more so a late extra wafer is seen too
  while (got.length < n && Date.now() - t0 < ms) { await new Promise((r) => setTimeout(r, 5000)); got = newMg(after); }
  await new Promise((r) => setTimeout(r, 20_000));
  got = newMg(after);
  record(got, tag);
  return got;
}
const die = (seq: number, x: number, y: number): string => {
  const r = query(`select PF_Flag pf, HBin_Number hb from prebake_001 where Wafer_Sequence = ${seq} and X = ${x} and Y = ${y}`)[0];
  return r ? `${String(r.pf)}${String(r.hb)}` : 'none';
};
const dieStates = (seq: number, dies: { x: number; y: number }[]): Record<string, string> => Object.fromEntries(dies.map((d) => [`${d.x},${d.y}`, die(seq, d.x, d.y)]));

function netLog(page: Page): { lines: string[]; mark: (s: string) => void } {
  const lines: string[] = [];
  page.on('response', async (r) => {
    const u = r.url();
    if (/\.(js|css|png|gif|woff2?|svg|ico)(\?|$)|signalr|GetMyProfile|\/Content\/|\/bundles\/|\/Scripts\//.test(u)) return;
    const body = /json|text\/plain/.test(r.headers()['content-type'] ?? '') ? (await r.text().catch(() => '')).slice(0, 400) : '';
    lines.push(`${new Date().toISOString().slice(11, 19)} ${r.request().method()} ${r.status()} ${u.replace(/^https?:\/\/[^/]+/, '').slice(0, 200)} ${(r.request().postData() ?? '').slice(0, 200)} => ${body}`);
  });
  return { lines, mark: (s) => lines.push(`--- ${s}`) };
}
const growls = (page: Page): Promise<string[]> => page.locator('.bootstrap-growl').allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, ' ').trim()));

async function calc(mg: ManualGdbnPage, seqs: number[]): Promise<void> {
  await mg.goto();
  await mg.selectHeader('CUSTOMER X', 'WAFER SORT', '4670', 'PREBAKE');
  await mg.selectLots(['73631']);
  await mg.selectWaferSequences(seqs);
  await mg.selectPolicy(POLICY);
  await mg.calculate();
  await mg.waitForResult();
}
async function downgrade(mg: ManualGdbnPage, dies: { x: number; y: number }[]): Promise<number> {
  // the previous Down Grade window must be fully gone (its fade kept the old button "visible" on the second open)
  const page = (mg as unknown as { page: Page }).page;
  await page.waitForFunction(() => ![...document.querySelectorAll('#btn-downgrade-die')].some((b) => (b as HTMLElement).offsetParent !== null) && !document.querySelector('.modal-backdrop'), null, { timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(1000);
  await mg.openDowngrade();
  const n = await mg.selectDowngradeDies(dies);
  await mg.confirmDowngrade();
  await mg.closeAllDialogs();
  return n;
}
async function showWafer(page: Page, mg: ManualGdbnPage, label: string): Promise<string> {
  const s = page.locator('#Wafers');
  await s.selectOption({ label });
  await page.waitForTimeout(1500);
  await mg.waitForResult();
  return s.evaluate((e: HTMLSelectElement) => e.selectedOptions[0]?.text ?? '');
}

test.describe.configure({ mode: 'default' });
test.setTimeout(30 * 60_000);
// each case starts in a fresh server session (the ASP.NET session keeps the Manual GDBN state); the login cookie stays
test.beforeEach(async ({ context }) => { await context.clearCookies({ name: 'ASP.NET_SessionId' }); });

test('A switch wafer after APPLY, then SAVE ALL', async ({ page }) => {
  const net = netLog(page);
  const mg = new ManualGdbnPage(page);
  const dies = [{ x: 27, y: 0 }, { x: 28, y: 1 }];
  await calc(mg, [W.w1, W.w3, W.w4]);
  const picked = await downgrade(mg, dies);
  const applied = await mg.clickApplyOtherLotsWafers();
  await page.screenshot({ path: `${OUT}/mgA-1-after-apply.png`, fullPage: true });
  const shown = await showWafer(page, mg, '73631~3');
  await page.screenshot({ path: `${OUT}/mgA-2-wafer3-shown.png`, fullPage: true });
  const m0 = maxSeq();
  net.mark('SAVE ALL');
  await mg.saveAllToYieldwerx();
  const saved = await waitMg(m0, 3, 'A');
  await page.screenshot({ path: `${OUT}/mgA-3-after-save-all.png`, fullPage: true });
  const src: Record<string, number> = { '1': W.w1, '3': W.w3, '4': W.w4 };
  saveResult('A', {
    picked, applied, shownAfterSwitch: shown, growls: await growls(page), selectionDies: dies,
    wafers: saved.map((m) => ({ ...m, source: dieStates(src[m.wid]!, dies), saved: dieStates(m.seq, dies) })),
    net: net.lines.slice(net.lines.indexOf('--- SAVE ALL')),
  });
});

test('B APPLY, then a new selection, then SAVE ALL', async ({ page }) => {
  const mg = new ManualGdbnPage(page);
  const dies = [{ x: 27, y: 0 }, { x: 28, y: 1 }];
  await calc(mg, [W.w1, W.w3]);
  const picked = await downgrade(mg, dies);
  const applied = await mg.clickApplyOtherLotsWafers();
  // new selection: wafers 4 and 6, nothing picked, nothing applied
  await calc(mg, [W.w4, W.w6]);
  const header = await mg.header();
  const options = await page.locator('#Wafers option').allInnerTexts();
  await page.screenshot({ path: `${OUT}/mgB-1-new-selection.png`, fullPage: true });
  const m0 = maxSeq();
  await mg.saveAllToYieldwerx();
  const saved = await waitMg(m0, 2, 'B');
  await page.screenshot({ path: `${OUT}/mgB-2-after-save-all.png`, fullPage: true });
  const src: Record<string, number> = { '1': W.w1, '3': W.w3, '4': W.w4, '6': W.w6 };
  saveResult('B', {
    picked, applied, newSelectionHeader: header, newSelectionWafers: options, growls: await growls(page),
    expectedSaved: ['4', '6'], savedWaferIds: saved.map((m) => m.wid),
    wafers: saved.map((m) => ({ ...m, source: dieStates(src[m.wid]!, dies), saved: dieStates(m.seq, dies) })),
  });
});

test('C two DOWN GRADE batches on one wafer, then SAVE TO YIELDWERX', async ({ page }) => {
  const net = netLog(page);
  const mg = new ManualGdbnPage(page);
  const b1 = [{ x: 27, y: 0 }, { x: 26, y: 1 }];
  const b2 = [{ x: 28, y: 1 }, { x: 29, y: 1 }];
  await calc(mg, [W.w1]);
  const p1 = await downgrade(mg, b1);
  await page.screenshot({ path: `${OUT}/mgC-1-after-batch1.png`, fullPage: true });
  const p2 = await downgrade(mg, b2);
  await page.screenshot({ path: `${OUT}/mgC-2-after-batch2.png`, fullPage: true });
  const m0 = maxSeq();
  net.mark('SAVE TO YIELDWERX');
  await mg.saveToYieldwerx();
  const saved = await waitMg(m0, 1, 'C');
  await page.screenshot({ path: `${OUT}/mgC-3-after-save.png`, fullPage: true });
  saveResult('C', {
    batch1: { dies: b1, picked: p1 }, batch2: { dies: b2, picked: p2 }, growls: await growls(page),
    wafers: saved.map((m) => ({ ...m, source: dieStates(W.w1, [...b1, ...b2]), saved: dieStates(m.seq, [...b1, ...b2]) })),
    singleSaveNet: net.lines.slice(net.lines.indexOf('--- SAVE TO YIELDWERX')),
  });
});

test('D SAVE ALL requests and result', async ({ page }) => {
  const net = netLog(page);
  const mg = new ManualGdbnPage(page);
  await calc(mg, [W.w1, W.w3]);
  const m0 = maxSeq();
  net.mark('SAVE ALL');
  await mg.saveAllToYieldwerx();
  const saved = await waitMg(m0, 2, 'D');
  await page.screenshot({ path: `${OUT}/mgD-after-save-all.png`, fullPage: true });
  saveResult('D', { growls: await growls(page), wafers: saved, saveAllNet: net.lines.slice(net.lines.indexOf('--- SAVE ALL')) });
});
