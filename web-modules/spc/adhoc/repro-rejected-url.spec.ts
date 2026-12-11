/**
 * Live reproduction for the QA owner, 2026-12-04: opening the chart URL of a Rejected template (REPRO_ID, default 220)
 * -> yw_web.log "There is an error while processing the request." NullReferenceException in
 * Views\Spc\Partials\_ChartPanelPartial.cshtml (line 576). The new log lines are shown in a second tab.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';

const ID = Number(process.env.REPRO_ID ?? 220);
const WEB_LOG = 'C:/YieldWerxLogs/yw_web.log';
const shots = path.join(PROJECT_ROOT, 'reports', 'recon', 'rejected-url');
fs.mkdirSync(shots, { recursive: true });

test('Rejected template chart URL -> NullReferenceException in _ChartPanelPartial', async ({ page, context }) => {
  test.setTimeout(10 * 60_000);
  console.log('DB', JSON.stringify(query(`select Id, RequestStatus, cast(IsActive as int) act from SpcTemplate where Id=${ID}`)[0]));
  const start = fs.statSync(WEB_LOG).size;
  const url = `/Spc/Index?rs=local&p2=${ID}&RequestType=ViewChart&isSpc=True`;
  const resp = await page.goto(url);
  console.log('HTTP', resp?.status(), page.url());
  await page.waitForTimeout(15_000);
  await page.evaluate((t) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#1d4ed8;color:#fff;font:bold 18px Segoe UI;padding:10px 16px'; d.textContent = t; document.body.appendChild(d); }, `Opened ${url} for template ${ID} (status Rejected). No chart, no message. Next tab: the yw_web.log lines written now.`);
  console.log('chart panels', await page.locator(`#ChartPanel_${ID}`).count(), '| visible messages', JSON.stringify(await page.locator('.toast-message, .alert, .bootbox-body, .validation-summary-errors').filter({ visible: true }).allInnerTexts()));
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${shots}/1-rejected-url.png` });
  const len = fs.statSync(WEB_LOG).size - start;
  const buf = Buffer.alloc(len); const fd = fs.openSync(WEB_LOG, 'r'); fs.readSync(fd, buf, 0, len, start); fs.closeSync(fd);
  fs.writeFileSync(`${shots}/yw_web-excerpt.log`, buf.toString('utf8'));
  const keep = buf.toString('utf8').split(/\r?\n/).filter((l) => /ERROR|Exception|cshtml/.test(l)).map((l) => l.slice(0, 240));
  console.log('new yw_web.log lines\n' + keep.join('\n'));
  const tab = await context.newPage();
  await tab.setContent(`<html><body style="background:#111;color:#eee;font:13px Consolas;margin:12px"><h2 style="color:#fbbf24;font-family:Segoe UI">C:\\YieldWerxLogs\\yw_web.log - lines written by opening the Rejected template ${ID} chart URL</h2><pre style="white-space:pre-wrap">${keep.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(ERROR[^\n]*|NullReferenceException[^\n]*|[^\n]*_ChartPanelPartial[^\n]*)/g, '<b style="color:#f87171">$1</b>')}</pre></body></html>`);
  await tab.bringToFront();
  await tab.waitForTimeout(20_000);
  await tab.screenshot({ path: `${shots}/2-web-log.png`, fullPage: true });
});
