/**
 * Live reproduction for the QA owner, 2026-12-04: web Edit Settings > Save changes > OK on "regenerate" on a Live,
 * never-edited template (REPRO_ID, default 221) -> yw_web.log: DbUpdateException (EXECUTE permission denied on
 * msdb sp_send_dbmail, from the AFTER DELETE triggers on SpcTemplateResult / ControlLimit / ResultSummary) in
 * DeleteTemplateData, then NullReferenceException in CalculateFailureCount, then AutoMapperMappingException in
 * GetTemplateSettings; the template stays "Chart Updated". The new log lines are shown in a second tab.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';

const ID = Number(process.env.REPRO_ID ?? 221);
const NEW_RULE = process.env.REPRO_RULE ?? '98';
const WEB_LOG = 'C:/YieldWerxLogs/yw_web.log';
const shots = path.join(PROJECT_ROOT, 'reports', 'recon', 'settings-error');
fs.mkdirSync(shots, { recursive: true });
const db = (): { RequestStatus: string; SpcRuleValues: string; MaxPointsToDraw: number } =>
  query(`select Id, RequestStatus, SpcRuleValues, MaxPointsToDraw, convert(varchar, ModifiedOn, 120) mod from SpcTemplate where Id=${ID}`)[0] as never;
const pointsOf = (): number => Number((query(`select count(r.Id) n from SpcTemplateControlLimit c join SpcTemplateResult r on r.SpcTemplateControlLimitId=c.Id where c.SpcTemplateId=${ID}`)[0] as { n: number }).n);
const say = (s: string, o?: unknown): void => console.log(`\n=== ${s}${o === undefined ? '' : `\n${typeof o === 'string' ? o : JSON.stringify(o)}`}`);
const caption = async (p: Page, text: string, holdMs = 6000): Promise<void> => {
  await p.evaluate((t) => {
    let d = document.getElementById('qa-caption');
    if (!d) { d = document.createElement('div'); d.id = 'qa-caption'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#1d4ed8;color:#fff;font:bold 18px Segoe UI;padding:10px 16px;opacity:.93;pointer-events:none'; document.body.appendChild(d); }
    d.textContent = t;
  }, text).catch(() => undefined);
  await p.waitForTimeout(holdMs);
};

test('Edit Settings save -> exceptions in yw_web.log, template stuck Chart Updated', async ({ page, context }) => {
  test.setTimeout(20 * 60_000);
  const before = db();
  say('DB before', { ...before, points: pointsOf() });
  const logStart = fs.statSync(WEB_LOG).size;

  await page.goto(`/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`);
  const panel = page.locator(`#ChartPanel_${ID}`).first();
  await panel.waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(10_000);
  await caption(page, `Step 1: template ${ID} is "${before.RequestStatus}" and has never been edited in the web. Points: ${pointsOf()}. Rule value: ${before.SpcRuleValues}.`, 8000);
  await page.screenshot({ path: `${shots}/1-chart-before.png` });

  const dialogs: string[] = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); say('dialog -> OK', d.message()); await page.waitForTimeout(5000); await d.accept(); });
  await page.locator(`#EditSettingsLink_ChartPanel_${ID}`).evaluate((a) => (a.closest('li.toolbar-link')?.querySelector('a[data-toggle="dropdown"]') as HTMLElement | null)?.click());
  await page.waitForTimeout(1500);
  await page.locator(`#EditSettingsLink_ChartPanel_${ID}`).click();
  const m = page.locator('.modal').filter({ visible: true }).first();
  await m.locator('#SpcTemplate_MaxPointsToDraw').waitFor();
  await m.getByText('SPC Rules', { exact: true }).first().click();
  await page.waitForTimeout(1500);
  const rule = m.locator('.tab-pane.active input[type=text], .tab-pane.active input:not([type]), .tab-pane.active input[type=number]').filter({ visible: true }).first();
  say('rule field', await rule.evaluate((e) => `${(e as HTMLInputElement).id}=${(e as HTMLInputElement).value}`));
  await caption(page, `Step 2: gear > Edit Settings > SPC Rules. Change the rule value ${before.SpcRuleValues} -> ${NEW_RULE}.`, 4000);
  await rule.fill(NEW_RULE);
  await page.waitForTimeout(2500);
  await caption(page, 'Step 3: Save changes, then OK on "Click [OK] to regenerate chart ...".', 4000);
  await m.getByRole('button', { name: /Save changes/i }).click();
  await page.waitForTimeout(12_000);
  const onScreen = await page.locator('.toast-message, .alert, .bootbox-body').filter({ visible: true }).allInnerTexts();
  say('dialogs', dialogs);
  say('messages on screen after save', onScreen);
  await page.screenshot({ path: `${shots}/3-after-save.png` });
  const after = db();
  say('DB after save', { ...after, points: pointsOf() });
  await caption(page, `Step 3 result: on screen ${JSON.stringify(onScreen)}. Database status "${after.RequestStatus}", points ${pointsOf()}. Now showing the new yw_web.log lines...`, 8000);

  // the new web log lines, in a second tab
  const fd = fs.openSync(WEB_LOG, 'r');
  const len = fs.statSync(WEB_LOG).size - logStart;
  const buf = Buffer.alloc(len);
  fs.readSync(fd, buf, 0, len, logStart);
  fs.closeSync(fd);
  const added = buf.toString('utf8');
  fs.writeFileSync(`${shots}/yw_web-excerpt.log`, added);
  const keep = added.split(/\r?\n/).filter((l) => /ERROR|Exception|TemplateSettingsUpdated|Processing updates|permission|   at Trisoft/.test(l)).map((l) => l.slice(0, 260));
  say('new yw_web.log lines (filtered)', keep.join('\n'));
  const logTab = await context.newPage();
  await logTab.setContent(`<html><body style="background:#111;color:#eee;font:13px Consolas;margin:12px"><h2 style="color:#fbbf24;font-family:Segoe UI">C:\\YieldWerxLogs\\yw_web.log - lines written by this Save changes (template ${ID})</h2><pre style="white-space:pre-wrap">${keep.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(ERROR|SqlException[^\n]*|NullReferenceException[^\n]*|AutoMapperMappingException[^\n]*)/g, '<b style="color:#f87171">$1</b>')}</pre></body></html>`);
  await logTab.bringToFront();
  await logTab.waitForTimeout(25_000);
  await logTab.screenshot({ path: `${shots}/4-web-log.png`, fullPage: true });

  // the chart afterwards
  await page.bringToFront();
  await page.reload();
  await panel.waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(10_000);
  const head = (await panel.innerText().catch(() => '')).match(/PAUSED|Wafer Count: \d+|Lot Count: \d+|Failure Occurrences: [^\n]*|SPC Rule: [^\n]*|SPC Lower Limit = [^\n]*/g);
  say('chart header after reload', head);
  await caption(page, `Step 5: after reload: status "${db().RequestStatus}", header ${JSON.stringify(head)}.`, 12_000);
  await page.screenshot({ path: `${shots}/5-chart-after.png` });
});
