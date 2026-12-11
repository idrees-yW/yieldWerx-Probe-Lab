/**
 * Live reproduction of YWPD-7683 for the QA owner (2026-11-30): "If the user deletes the rule then the already created
 * SBL or SYL templates are not deleted." Suite rule SBLSYL-REG-EVID-7683 only; removed by the suite reset afterwards.
 */
import { test, type Page } from '@playwright/test';
import { SblSylChartPage, SblSylRulesPage, SblSylTemplatePage } from '../src/pages/SblSylPages';
import { SblSylGrid } from '../src/pages/SblSylExtraPages';
import { query } from '../src/core/db';

const NAME = 'SBLSYL-REG-EVID-7683';
const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-30-ywpd-7683';
const state = (): string => JSON.stringify(query(`select x.ID ruleId, x.IsActive ruleActive, t.Id tpl, t.Name, t.IsActive tplActive, t.RequestStatus
  from SBYL_Rules x left join SpcTemplate t on t.SBLSYLRuleId = x.ID where x.Rule_Name = '${NAME}'`));

async function listTemplates(page: Page, ids: number[], shot: string): Promise<number[]> {
  const tp = new SblSylTemplatePage(page);
  await tp.open();
  await tp.selectDevices(['4670']);
  await tp.search();
  await page.waitForTimeout(4000);
  const listed = (await new SblSylGrid(page).ids()).map(Number).filter((i) => ids.includes(i));
  const row = page.getByRole('row').filter({ hasText: new RegExp(`\\b(${ids.join('|')})\\b`) }).first();
  await row.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.screenshot({ path: `${EV}-${shot}.png` });
  await page.waitForTimeout(4000);
  return listed;
}

test('YWPD-7683: delete rule leaves its templates', async ({ page }) => {
  test.setTimeout(900_000);
  page.on('dialog', async (d) => { console.log(`BROWSER CONFIRM: "${d.message()}" -> OK`); await page.waitForTimeout(3000); await d.accept(); });
  const r = new SblSylRulesPage(page);

  console.log('STEP 1: create the rule', NAME);
  await r.openNew();
  await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();

  console.log('STEP 2: Execute ->', await r.execute(NAME));
  const ids = query(`select t.Id from SpcTemplate t join SBYL_Rules x on x.ID = t.SBLSYLRuleId where x.Rule_Name = '${NAME}'`).map((x) => Number(x.Id));
  console.log('        templates created:', ids.join(', '), '| DB:', state());

  console.log('STEP 3: SBL/SYL Template page lists them ->', (await listTemplates(page, ids, '1-templates-before-delete')).join(', '));

  console.log('STEP 4: delete the rule from SBL/SYL Rules');
  await r.open();
  await page.getByRole('row').filter({ hasText: NAME }).waitFor({ timeout: 60_000 });
  await page.screenshot({ path: `${EV}-2-rule-before-delete.png` });
  const shown = await r.delete(NAME);
  console.log('        message:', shown.join(' | ') || '(none)');
  await page.screenshot({ path: `${EV}-3-rule-deleted.png` });
  await r.open();
  await page.waitForTimeout(4000);
  const stillInGrid = await page.getByRole('row').filter({ hasText: NAME }).count();
  console.log('        rule still in Rules grid:', stillInGrid > 0);
  await page.screenshot({ path: `${EV}-4-rules-grid-after-delete.png` });

  console.log('STEP 5: SBL/SYL Template page after the delete ->', (await listTemplates(page, ids, '5-templates-after-delete')).join(', ') || '(none listed)');
  console.log('STEP 6: open View Chart of template', ids[0]);
  await new SblSylChartPage(page).viewChart(ids[0]!);
  await page.screenshot({ path: `${EV}-6-chart-after-delete.png` });
  await page.waitForTimeout(5000);
  console.log('DB AFTER:', state());
});
