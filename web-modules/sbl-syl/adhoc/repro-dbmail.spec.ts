/**
 * Live reproduction for the QA owner: re-executing a processed SBL/SYL rule -> SBYLController.DeleteSBYLRuleData ->
 * SpcTemplateService.DeleteTemplateData -> "The EXECUTE permission was denied on the object 'sp_send_dbmail'".
 * Suite rule SBLSYL-REG-EVID-DBMAIL (removed afterwards by the suite reset). Slow and paused so it can be watched.
 */
import fs from 'node:fs';
import { test } from '@playwright/test';
import { SblSylChartPage, SblSylRulesPage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

const NAME = 'SBLSYL-REG-EVID-DBMAIL2';
const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-30-dbmail';
const LOG = 'C:/YieldWerxLogs/yw_web.log';

test('re-execute processed rule', async ({ page }) => {
  test.setTimeout(900_000);
  const r = new SblSylRulesPage(page);
  let accept = false;
  page.on('dialog', async (d) => { console.log(`BROWSER CONFIRM: "${d.message()}" -> ${accept ? 'OK' : 'Cancel'}`); if (accept) { await page.waitForTimeout(4000); await d.accept(); } else await d.dismiss(); });
  console.log('STEP 1: create the rule');
  await r.openNew();
  await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();
  console.log('STEP 2: first Execute ->', await r.execute(NAME));
  const t = query(`select t.Id from SpcTemplate t join SBYL_Rules x on x.ID = t.SBLSYLRuleId where x.Rule_Name = '${NAME}'`).map((x) => Number(x.Id));
  console.log('STEP 3: View Chart once (writes the chart data) for templates', t.join(', '));
  const c = new SblSylChartPage(page);
  for (const id of t) await c.viewChart(id);
  await page.waitForTimeout(3000);
  const offset = fs.statSync(LOG).size;
  console.log('STEP 4: Execute the processed rule again and click OK on the confirmation');
  accept = true;
  const msg = await r.execute(NAME);
  console.log(`MESSAGE SHOWN: ${msg}`);
  await page.screenshot({ path: `${EV}-message.png` });
  await page.waitForTimeout(10_000); // keep the message on screen to be seen
  // the web log entry written by this click
  const fd = fs.openSync(LOG, 'r');
  const size = fs.statSync(LOG).size;
  const buf = Buffer.alloc(size - offset);
  fs.readSync(fd, buf, 0, buf.length, offset);
  fs.closeSync(fd);
  const lines = buf.toString('utf8').split(/\r?\n/);
  const i = lines.findIndex((l) => /ERROR - \[0\] There is an error while processing the request/.test(l));
  const block = i >= 0 ? lines.slice(i, i + 3).concat(lines.slice(i).filter((l) => /SqlException/.test(l)).slice(0, 1)).concat(lines.slice(i).filter((l) => /DeleteTemplateData|DeleteSBYLRuleData/.test(l)).slice(0, 2)) : ['(no ERROR entry written by this click)'];
  fs.writeFileSync(`${EV}-web-log.txt`, block.join('\n'));
  console.log('WEB LOG:\n' + block.map((l) => l.slice(0, 300)).join('\n'));
});
