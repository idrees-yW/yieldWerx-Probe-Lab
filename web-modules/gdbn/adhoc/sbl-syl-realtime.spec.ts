/**
 * SBL/SYL real-time data upload, exactly as the QA owner described (2026-11-26):
 *   "create rule, execute it, view the chart at historical data and keep the chart opened, then upload new data in the
 *    same facility as you uploaded for PAT and GDBN".
 * Precondition: rule SBLSYL-REG-CX-RULE created + executed (sbl-syl-flow.spec.ts). Runs HEADED so the owner can watch.
 * 1. open View Chart of the SBL and the SYL template (two tabs) and keep them open; record each chart's summary
 * 2. drop new CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafers (lot 73631) into the Upload Service folder
 * 3. wait for the SPC API to add the new points (V_BI_SBLSYL), watch the open charts (no reload), then reload
 * 4. Realtime SBL/SYL + SBL/SYL Dashboard show the new wafer count
 * Evidence: reports/sbl-syl-recon/realtime/NN-<step>.png + log.json
 */
import { test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { query } from '@core/db';

const OUT = 'reports/sbl-syl-recon/realtime';
const RULE = 'SBLSYL-REG-CX-RULE';
const UPLOADS = (process.env.SBLSYL_RT_UPLOADS ?? '1:81,2:82,3:83').split(',').map((p) => p.split(':') as [string, string]);
const SVC = path.resolve('..', 'shared', 'realtime', 'upload-service.mjs');
const log: Record<string, unknown>[] = [];
let n = 0;

const alarms = (): number => Number(query(`select count(*) n from V_BI_SBLSYL where ALARM_INFO = '${RULE}'`)[0]?.n ?? 0);
const summary = async (p: Page): Promise<string> =>
  p.locator('body').innerText().then((t) => (t.match(/Device Name[\s\S]{0,520}/)?.[0] ?? '').replace(/\s+/g, ' '));
const waferCount = (s: string): number => Number(s.match(/Wafer Count:\s*(\d+)/)?.[1] ?? NaN);

async function step(page: Page, name: string, fn: () => Promise<unknown>): Promise<void> {
  const tag = `${String(++n).padStart(2, '0')}-${name}`;
  let error: string | null = null;
  let result: unknown = null;
  try {
    result = await fn();
  } catch (e) {
    error = (e as Error).message.split('\n')[0] ?? String(e);
  }
  await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true }).catch(() => undefined);
  log.push({ step: tag, error, result, alarms: alarms() });
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(`[${tag}] ${error ? 'ERROR ' + error : 'ok'} | ${(JSON.stringify(result) ?? '').slice(0, 420)} | alarms ${alarms()}`);
}

test('SBL/SYL real-time upload with the charts kept open', async ({ page, context }) => {
  test.setTimeout(45 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const tpl = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = '${RULE}' order by t.Id`);
  if (tpl.length !== 2) throw new Error(`expected the SBL and SYL templates of ${RULE}, found ${tpl.length} - run sbl-syl-flow.spec.ts first`);
  const before = alarms();

  // 1. keep both charts open
  const charts: { id: number; type: string; page: Page; before: string }[] = [];
  for (const t of tpl) {
    const p = charts.length === 0 ? page : await context.newPage();
    await step(p, `open-chart-${String(t.Id)}`, async () => {
      await p.goto(`/Spc/Index?rs=local&p2=${String(t.Id)}&RequestType=ViewChart&isSpc=False`);
      await p.waitForTimeout(15_000);
      const s = await summary(p);
      charts.push({ id: Number(t.Id), type: String(t.Type), page: p, before: s });
      return { type: t.Type, wafers: waferCount(s), summary: s.slice(0, 300) };
    });
  }

  // 2. real-time upload through the Upload Service folder
  for (const [src, nw] of UPLOADS) {
    await step(page, `upload-w${nw}`, async () => {
      const out = execFileSync(process.execPath, [SVC, '--tp', 'prebake', '--lot', '73631', '--src-wafer', src, '--new-wafer', nw, '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
      return { src, newWafer: nw, waferSequence: out.trim().split(/\r?\n/).pop() };
    });
  }

  // 3. SPC API adds one point per template per wafer
  const expected = before + UPLOADS.length * tpl.length;
  await step(page, 'spc-points-added', async () => {
    const deadline = Date.now() + 10 * 60_000;
    while (alarms() < expected && Date.now() < deadline) await page.waitForTimeout(10_000);
    return { before, now: alarms(), expected };
  });
  for (const c of charts) {
    await step(c.page, `chart-${c.id}-still-open`, async () => {
      await c.page.waitForTimeout(30_000);
      const s = await summary(c.page);
      return { type: c.type, wafersBefore: waferCount(c.before), wafersNoReload: waferCount(s), autoRefreshed: s !== c.before };
    });
    await step(c.page, `chart-${c.id}-reloaded`, async () => {
      await c.page.reload();
      await c.page.waitForTimeout(15_000);
      const s = await summary(c.page);
      return { type: c.type, wafersBefore: waferCount(c.before), wafersAfter: waferCount(s), summary: s };
    });
  }

  // 4. Realtime SBL/SYL and Dashboard
  await step(page, 'realtime-sbl-syl', async () => {
    await page.goto('/sbyl/RealTimeSpc?isSpc=False');
    await page.waitForTimeout(15_000);
    const s = await summary(page);
    return { wafers: waferCount(s), summary: s.slice(0, 300) };
  });
  await step(page, 'dashboard', async () => {
    await page.goto('/Dashboard/IndexSbyl?isSpc=False');
    await page.waitForTimeout(4000);
    await page.evaluate(() => {
      const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
      if (!s) return;
      for (const o of [...s.options]) o.selected = true;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).filter({ visible: true }).first().click();
    await page.waitForTimeout(6000);
    return page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').trim()));
  });
});
