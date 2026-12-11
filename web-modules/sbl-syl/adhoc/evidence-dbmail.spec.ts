/**
 * Bug evidence (QA owner, 2026-11-30): re-executing a processed SBL/SYL rule whose charts were viewed fails with
 * "Error in rule data deleting." because the delete triggers call msdb.dbo.sp_send_dbmail without permission.
 * Screenshots at each step, the matching yw_web.log block rendered as an image, and DB counts before/after.
 * Suite rule SBLSYL-REG-EVID-DBMAIL3 only; removed by the suite reset afterwards.
 */
import fs from 'node:fs';
import { test, type Page } from '@playwright/test';
import { SblSylChartPage, SblSylRulesPage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

const NAME = 'SBLSYL-REG-EVID-DBMAIL3';
const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-30-dbmail';
const LOG = 'C:/YieldWerxLogs/yw_web.log';

async function waitGrowl(page: Page): Promise<string> {
  for (let i = 0; i < 80; i++) {
    const t = (await page.locator('.toast, .alert, .gritter-item, [class*="toast"]').filter({ visible: true }).allInnerTexts().catch((): string[] => [])).join(' ').replace(/\s+/g, ' ').trim();
    if (t) return t;
    await page.waitForTimeout(250);
  }
  return '';
}
const counts = (): string => JSON.stringify(query(`select t.Id, t.RequestStatus,
  (select count(*) from SpcTemplateControlLimit c where c.SpcTemplateId=t.Id) ControlLimit,
  (select count(*) from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id=r.SpcTemplateControlLimitId where c.SpcTemplateId=t.Id) Result,
  (select count(*) from SpcTemplateResultSummary s where s.SpcTemplateId=t.Id) ResultSummary
  from SpcTemplate t join SBYL_Rules x on x.ID=t.SBLSYLRuleId where x.Rule_Name='${NAME}'`));

test('evidence: re-execute processed rule', async ({ page }) => {
  test.setTimeout(900_000);
  const confirms: string[] = [];
  page.on('dialog', async (d) => { confirms.push(d.message()); await page.waitForTimeout(3000); await d.accept(); });
  const r = new SblSylRulesPage(page);
  const row = () => page.getByRole('row').filter({ hasText: NAME });

  await r.openNew();
  await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();
  await r.open();
  await row().waitFor({ timeout: 60_000 });
  await page.screenshot({ path: `${EV}-1-rule-created.png` });

  await row().getByText('EXECUTE', { exact: true }).first().click();
  console.log('FIRST EXECUTE:', await waitGrowl(page));
  await page.screenshot({ path: `${EV}-2-first-execute-success.png` });
  await page.waitForTimeout(15_000);

  const ids = query(`select t.Id from SpcTemplate t join SBYL_Rules x on x.ID=t.SBLSYLRuleId where x.Rule_Name='${NAME}'`).map((x) => Number(x.Id));
  const c = new SblSylChartPage(page);
  for (const id of ids) await c.viewChart(id);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${EV}-3-chart-viewed.png` });
  const before = counts();
  console.log('BEFORE:', before);

  await r.open();
  await row().waitFor({ timeout: 60_000 });
  const offset = fs.statSync(LOG).size;
  const clickedAt = new Date().toISOString();
  await row().getByText('EXECUTE', { exact: true }).first().click();
  const msg = await waitGrowl(page);
  await page.screenshot({ path: `${EV}-4-second-execute-error.png` });
  console.log('CONFIRM:', confirms.join(' || '));
  console.log('SECOND EXECUTE:', msg);
  await page.waitForTimeout(8000);
  const after = counts();
  console.log('AFTER:', after);

  // the log block written by this click
  const size = fs.statSync(LOG).size;
  const buf = Buffer.alloc(size - offset);
  const fd = fs.openSync(LOG, 'r'); fs.readSync(fd, buf, 0, buf.length, offset); fs.closeSync(fd);
  const lines = buf.toString('utf8').split(/\r?\n/);
  const s = lines.findIndex((l) => /ERROR - \[0\] There is an error while processing the request/.test(l));
  let e = s + 1;
  while (s >= 0 && e < lines.length && !/^\d{4}-\d{2}-\d{2} /.test(lines[e]!)) e++;
  const block = s >= 0 ? lines.slice(s, e) : ['(no ERROR entry written)'];
  fs.writeFileSync(`${EV}-web-log.txt`, block.join('\n'));
  console.log('LOG LINES:', block.length, '|', block[0]);

  // render the real log text as an image (a viewer, not an edit): key lines highlighted
  const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const html = block.map((l) => /ERROR -|sp_send_dbmail|DeleteTemplateData|DeleteSBYLRuleData/.test(l) ? `<mark>${esc(l)}</mark>` : esc(l)).join('\n');
  const v = await page.context().newPage();
  await v.setViewportSize({ width: 1900, height: 1000 });
  await v.setContent(`<body style="margin:0;font:12px Consolas,monospace;background:#1e1e1e;color:#ddd"><div style="padding:8px 12px;background:#333;color:#fff;font:13px Segoe UI">C:\\YieldWerxLogs\\yw_web.log — entry written by the second Execute (clicked ${clickedAt} UTC)</div><pre style="margin:0;padding:10px 12px;white-space:pre-wrap">${html}</pre><style>mark{background:#5a1d1d;color:#ffb4b4}</style></body>`);
  await v.screenshot({ path: `${EV}-5-web-log.png`, fullPage: true });
  await v.close();

  fs.writeFileSync(`${EV}-db.txt`, [
    `Rule ${NAME}; build 4.2.27.22023; DB yW_idrees_19_license2`,
    `Browser confirmation on the second Execute: "${confirms.join(' || ')}" -> OK`,
    `Message shown: ${msg}`,
    `Chart data BEFORE the second Execute: ${before}`,
    `Chart data AFTER the second Execute (unchanged = delete rolled back): ${after}`,
    `DB objects calling msdb.dbo.sp_send_dbmail: ${JSON.stringify(query(`select o.name, object_name(o.parent_object_id) tbl from sys.sql_modules m join sys.objects o on o.object_id=m.object_id where m.definition like '%sp_send_dbmail%'`))}`,
  ].join('\n'));
});
