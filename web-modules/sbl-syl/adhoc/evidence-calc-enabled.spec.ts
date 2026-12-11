/** Evidence (no save): with "Monitor SBL" unchecked every SBL field is disabled except "Calculate". */
import { test } from '@playwright/test';
import { SblSylRulesPage } from '../src/pages/SblSylPages';

test('calculate enabled while monitor unchecked', async ({ page }) => {
  test.setTimeout(180_000);
  const r = new SblSylRulesPage(page);
  await r.openNew();
  await r.parameters({ facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE' });
  await r.tab('SBL').click();
  await r.dialog().locator('#IsExecuteSBL1').uncheck();
  await page.waitForTimeout(1000);
  const state = await r.dialog().locator('.tab-pane.active input, .tab-pane.active button').evaluateAll((es) =>
    es.filter((e) => (e as HTMLElement).getBoundingClientRect().width > 0).map((e) => `${e.id || (e as HTMLInputElement).value}:${(e as HTMLInputElement).disabled ? 'disabled' : 'ENABLED'}`),
  );
  console.log('STATE', JSON.stringify(state));
  await r.dialog().locator('#btn-calculate-sbl-mean').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-27-calculate-enabled-monitor-sbl-unchecked.png' });
  await r.cancel();
});
