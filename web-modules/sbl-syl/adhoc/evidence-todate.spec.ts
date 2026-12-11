/** Evidence: does "To Date" = today list the templates created today on Realtime SBL/SYL Templates? (TC-015, run 8) */
import { test } from '@playwright/test';
import { SblSylRulesPage, SblSylTemplatePage } from '../src/pages/SblSylPages';
import { SblSylGrid, SblSylTemplateExtras } from '../src/pages/SblSylExtraPages';
import { query } from '../src/core/db';

const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-29-todate';
const mdy = (d: Date): string => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

test('to date today', async ({ page }) => {
  test.setTimeout(600_000);
  const r = new SblSylRulesPage(page);
  await r.openNew();
  await r.fillRule({ name: 'SBLSYL-REG-EVID-TODATE', facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();
  console.log('EXECUTE', await r.execute('SBLSYL-REG-EVID-TODATE'));
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const createdToday = query(`select t.Id, convert(varchar(19), t.CreatedOn, 120) c from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Device = '4670' and cast(t.CreatedOn as date) = cast(getdate() as date)`);
  console.log('TEMPLATES CREATED TODAY (DB)', createdToday.length, JSON.stringify(createdToday.slice(0, 3)));
  const tp = new SblSylTemplatePage(page);
  const ex = new SblSylTemplateExtras(page);
  for (const [label, to] of [['today', mdy(today)], ['tomorrow', mdy(tomorrow)]] as const) {
    await tp.open();
    await tp.selectDevices(['4670']);
    await ex.setDate('FromDate', '01/01/2000');
    await ex.setDate('ToDate', to);
    await tp.search();
    await page.waitForTimeout(5000);
    const ids = await new SblSylGrid(page).ids();
    console.log(`To Date ${to} (${label}): ${ids.length} template(s) listed`);
    await page.screenshot({ path: `${EV}-${label}.png` });
  }
});
