/**
 * Live reproduction for the QA owner (KNOWN ISSUE, not filed): after Edit Settings > Save changes > OK on "regenerate",
 * a Live template becomes "Chart Updated" (PAUSED) and the SPC service stops adding real-time points.
 * Run 1 (2026-12-03, template 224, Max Points only): no "regenerate" question, status stayed Live; the upload was then
 * filtered out for every template ("after filtering against facility CUSTOMER X ...: 0").
 * Run 2 (2026-12-04): a fresh, never-edited Yield By Wafer template REPRO_ID.
 *   A. Live: upload wafer 1 -> the template must gain a point (control; also re-checks the "filtering ... 0" result)
 *   B. Edit Settings: change Rule9 (and Max Points), Save changes, OK on "regenerate" -> Chart Updated / PAUSED
 *   C. upload wafer 2 -> does the template gain a point?
 * Paced, with an on-page caption. Uploads go to lot 73631 and are recorded in reports/realtime-uploads.json for cleanup.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';

const ID = Number(process.env.REPRO_ID);
const CONTROL = 221; // Live, Yield By Lot, never edited in the web
const NEW_RULE = process.env.REPRO_RULE ?? '99';
const shots = path.join(PROJECT_ROOT, 'reports', 'recon', 'chart-updated-2');
fs.mkdirSync(shots, { recursive: true });
const db = (): { RequestStatus: string; MaxPointsToDraw: number; SpcRuleValues: string } =>
  query(`select Id, RequestStatus, MaxPointsToDraw, SpcRuleValues, convert(varchar, ModifiedOn, 120) mod from SpcTemplate where Id=${ID}`)[0] as never;
const count = (t: number): number => Number((query(`select count(r.Id) n from SpcTemplateControlLimit c join SpcTemplateResult r on r.SpcTemplateControlLimitId=c.Id where c.SpcTemplateId=${t}`)[0] as { n: number }).n);
const pts = (): unknown => ({ [ID]: count(ID), [CONTROL]: count(CONTROL) });
const log = (pattern: string, last = 8): string => execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Content 'C:/YieldWerxLogs/yw_SPC_service.log' -Tail 1500 | Select-String '${pattern}' | Select-Object -Last ${last} | % { $_.Line.Substring(11, 8) + ' ' + ($_.Line -replace '.*\\[0\\] ', '') }) -join [Environment]::NewLine`], { encoding: 'utf8' }).trim();
const say = (s: string, o?: unknown): void => console.log(`\n=== ${s}${o === undefined ? '' : `\n${typeof o === 'string' ? o : JSON.stringify(o)}`}`);

const upload = (src: string, tag: string): number => {
  const svc = path.join(PROJECT_ROOT, '..', 'shared', 'realtime', 'upload-service.mjs');
  const file = path.join(PROJECT_ROOT, 'reports', 'realtime-uploads.json');
  const nw = `SPCRT${Date.now().toString(36).slice(-4).toUpperCase()}${src}`;
  const out = execFileSync(process.execPath, [svc, '--tp', 'prebake', '--lot', '73631', '--src-wafer', src, '--new-wafer', nw, '--timeout-s', '600'], { encoding: 'utf8', timeout: 11 * 60_000 });
  const seq = Number(out.trim().split(/\r?\n/).pop());
  const done: unknown[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  done.push({ at: new Date().toISOString(), lot: '73631', newWafer: nw, waferSequence: seq, purpose: `chart-updated live repro (${tag})` });
  fs.writeFileSync(file, JSON.stringify(done, null, 1));
  say(`uploaded (${tag})`, { nw, seq });
  return seq;
};

const caption = async (p: Page, text: string, holdMs = 6000): Promise<void> => {
  await p.evaluate((t) => {
    let d = document.getElementById('qa-caption');
    if (!d) { d = document.createElement('div'); d.id = 'qa-caption'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#1d4ed8;color:#fff;font:bold 18px Segoe UI;padding:10px 16px;opacity:.93;pointer-events:none'; document.body.appendChild(d); }
    d.textContent = t;
  }, text).catch(() => undefined);
  await p.waitForTimeout(holdMs);
};

test('Chart Updated stops real-time points (known issue) - live repro 2', async ({ page, context }) => {
  test.setTimeout(60 * 60_000);
  test.skip(!(ID > 0), 'REPRO_ID required');
  say('DB before', { template: db(), points: pts() });

  // 1. grid: the template is Live after View Chart
  await page.goto('/');
  await page.getByText('Realtime SPC Templates').first().waitFor();
  await page.waitForTimeout(6000);
  const size = page.locator('select.ui-pg-selbox').filter({ visible: true }).first();
  if (await size.count()) { await size.selectOption('100'); await page.waitForTimeout(4000); }
  const row = page.locator('tr.jqgrow').filter({ visible: true }).filter({ has: page.locator('td[aria-describedby$="_Id"]', { hasText: new RegExp(`^\\s*${ID}\\s*$`) }) }).first();
  await row.scrollIntoViewIfNeeded();
  say('grid row (new template)', (await row.innerText()).replace(/\s+/g, ' '));
  await caption(page, `Step 1: new template ${ID} (Yield By Wafer, never edited) is "Ready For Approval". Clicking "View Chart" makes it Live.`, 8000);
  await page.screenshot({ path: `${shots}/1-grid-new.png` });

  const [chart] = await Promise.all([context.waitForEvent('page'), row.getByText('View Chart').filter({ visible: true }).first().click()]);
  const dialogs: string[] = [];
  chart.on('dialog', async (d) => { dialogs.push(d.message()); say('chart dialog -> OK', d.message()); await chart.waitForTimeout(5000); await d.accept(); });
  await chart.bringToFront();
  const panel = chart.locator(`#ChartPanel_${ID}`).first();
  const openChart = async (): Promise<void> => { await panel.waitFor({ state: 'attached', timeout: 180_000 }); await chart.waitForTimeout(12_000); };
  await openChart();
  const head = async (): Promise<string[] | null> => (await panel.innerText().catch(() => '')).match(/PAUSED|Wafer Count: \d+|Failure Occurrences: [^\n]*/g);
  const menu = async (): Promise<string[]> => {
    await chart.locator(`#EditSettingsLink_ChartPanel_${ID}`).evaluate((a) => (a.closest('li.toolbar-link')?.querySelector('a[data-toggle="dropdown"]') as HTMLElement | null)?.click());
    await chart.waitForTimeout(1500);
    return chart.locator('.dropdown-menu').filter({ visible: true }).allInnerTexts();
  };
  const closeMenu = async (): Promise<void> => { await chart.keyboard.press('Escape'); await chart.mouse.click(10, 300); };
  say('status after View Chart', db().RequestStatus);
  say('chart header (Live)', await head());
  say('gear menu (Live)', await menu());
  await caption(chart, `Step 2: status "${db().RequestStatus}". Wafer Count ${count(ID)}; the gear menu offers "Add to Favourite".`, 9000);
  await chart.screenshot({ path: `${shots}/2-chart-live.png` });
  await closeMenu();

  // A. control: upload while Live
  const waitFor = async (seq: number, tag: string): Promise<void> => {
    // stop as soon as the service names this wafer; otherwise give it 6 minutes (it may filter every template out)
    for (let k = 0; k < 12; k++) {
      if (log(`Checking wafer ${seq} for Template|Wafer Sequence ${seq}`)) break;
      await caption(chart, `${tag}: waiting for the SPC service to process wafer ${seq}... (${(k + 1) * 30}s)`, 30_000);
    }
    await chart.waitForTimeout(45_000);
  };
  await caption(chart, 'Step 3 (control): template is Live. Uploading wafer 1 to lot 73631 through the Upload Service...', 1000);
  const before1 = pts();
  const seq1 = upload('6', 'A: while Live');
  await waitFor(seq1, 'Step 3');
  say(`SPC log for wafer ${seq1}`, log(`wafer ${seq1}|Total templates|template id #`));
  say('points before / after wafer 1', { before: before1, after: pts() });
  await chart.reload(); await openChart();
  say('chart header after wafer 1', await head());
  await caption(chart, `Step 3 result: points ${JSON.stringify(before1)} -> ${JSON.stringify(pts())}. Chart: ${(await head())?.[0] ?? ''}`, 12_000);
  await chart.screenshot({ path: `${shots}/3-after-wafer1-live.png` });

  // B. Edit Settings: Rule9 + Max Points, Save changes, OK on regenerate
  const s0 = db();
  await menu();
  await chart.locator(`#EditSettingsLink_ChartPanel_${ID}`).click();
  const m = chart.locator('.modal').filter({ visible: true }).first();
  await m.locator('#SpcTemplate_MaxPointsToDraw').waitFor();
  await caption(chart, `Step 4: gear > Edit Settings. Max Points To Draw ${s0.MaxPointsToDraw} -> 30.`, 4000);
  await m.locator('#SpcTemplate_MaxPointsToDraw').fill('30');
  await m.getByText('SPC Rules', { exact: true }).first().click();
  await chart.waitForTimeout(1500);
  const rule = m.locator('.tab-pane.active input[type=text], .tab-pane.active input:not([type]), .tab-pane.active input[type=number]').filter({ visible: true }).first();
  say('rule field before', await rule.evaluate((e) => `${(e as HTMLInputElement).id}=${(e as HTMLInputElement).value}`));
  await caption(chart, `Step 4: SPC Rules > Rule9 "Yield drops from" ${s0.SpcRuleValues} -> ${NEW_RULE}.`, 3000);
  await rule.fill(NEW_RULE);
  await chart.waitForTimeout(3000);
  await caption(chart, 'Step 4: Save changes, then OK on "Click [OK] to regenerate chart ...".', 4000);
  await m.getByRole('button', { name: /Save changes/i }).click();
  await chart.waitForTimeout(10_000);
  say('dialogs during save', dialogs);
  say('messages after save', await chart.locator('.toast-message, .alert, .bootbox-body').filter({ visible: true }).allInnerTexts());
  await chart.screenshot({ path: `${shots}/4-saved.png` });
  say('DB after save', db());

  await chart.reload(); await openChart();
  say('chart header after save', await head());
  say('gear menu after save', await menu());
  await caption(chart, `Step 5: status now "${db().RequestStatus}". Header: ${JSON.stringify(await head())}. Gear menu shown above.`, 12_000);
  await chart.screenshot({ path: `${shots}/5-after-save-menu.png` });
  await closeMenu();

  // C. upload after the edit
  await caption(chart, 'Step 6: uploading wafer 2 to lot 73631 through the Upload Service...', 1000);
  const before2 = pts();
  const seq2 = upload('7', 'C: after Edit Settings');
  await waitFor(seq2, 'Step 6');
  say(`SPC log for wafer ${seq2}`, log(`wafer ${seq2}|Total templates|template id #`));
  say('points before / after wafer 2', { before: before2, after: pts() });
  await chart.reload(); await openChart();
  const refresh = chart.locator('#btn-refresh-charts');
  if (await refresh.count()) { await refresh.click(); await chart.waitForTimeout(15_000); }
  say('chart header after wafer 2 + refresh', await head());
  await caption(chart, `Step 6 result: points ${JSON.stringify(before2)} -> ${JSON.stringify(pts())}; status "${db().RequestStatus}". Chart: ${JSON.stringify(await head())}`, 20_000);
  await chart.screenshot({ path: `${shots}/6-after-wafer2.png` });
});
