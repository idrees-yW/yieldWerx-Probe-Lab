/**
 * Evidence: after an SBL/SYL rule is deleted from "SBL/SYL Rules" (success message), are its SBL and SYL templates still
 * listed in "SBL/SYL Template" and its charts still reachable? Creates one suite rule (SBLSYL-REG-DEL-REPRO), executes
 * it, opens its chart once, deletes it through the UI, then records the DB rows and the template grid.
 * Cleanup afterwards: suite reset (SpcTemplate + SBYL_Rules rows of SBLSYL-REG-* only, QA owner rule).
 */
import { test } from '@playwright/test';
import { SblSylChartPage, SblSylRulesPage, SblSylTemplatePage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

const NAME = 'SBLSYL-REG-DEL-REPRO';
const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-27-delete-rule';

test('deleted rule templates', async ({ page }) => {
  test.setTimeout(900_000);
  const r = new SblSylRulesPage(page);
  await r.openNew();
  await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();
  console.log('EXECUTE', await r.execute(NAME));
  const t = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = '${NAME}'`);
  console.log('TEMPLATES', JSON.stringify(t));
  const chart = new SblSylChartPage(page);
  for (const x of t) await chart.viewChart(Number(x.Id));
  const tp = new SblSylTemplatePage(page);
  await tp.open();
  await tp.selectDevices(['4670']);
  await tp.search();
  await page.screenshot({ path: `${EV}-1-templates-before-delete.png` });
  const msgs = await r.delete(NAME);
  console.log('DELETE', JSON.stringify(msgs));
  await page.screenshot({ path: `${EV}-2-rules-after-delete.png` });
  console.log('RULE ROW', JSON.stringify(query(`select ID, Rule_Name, IsActive, Status from SBYL_Rules where Rule_Name = '${NAME}'`)));
  console.log('TEMPLATE ROWS', JSON.stringify(query(`select t.Id, t.Type, t.IsActive from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = '${NAME}'`)));
  await tp.open();
  await tp.selectDevices(['4670']);
  await tp.search();
  const listed = await page.locator('tr.jqgrow').filter({ visible: true }).allInnerTexts();
  console.log('LISTED AFTER DELETE', listed.length, JSON.stringify(listed.map((x) => x.replace(/\s+/g, ' ').slice(0, 120))));
  await page.screenshot({ path: `${EV}-3-templates-after-delete.png` });
  if (t[0]) {
    await chart.viewChart(Number(t[0].Id));
    await page.screenshot({ path: `${EV}-4-chart-after-delete.png` });
  }
});
