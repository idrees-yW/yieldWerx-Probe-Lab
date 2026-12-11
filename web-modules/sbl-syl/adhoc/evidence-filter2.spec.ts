/** Filter options with real (non-forced) clicks after opening "Filter Options" (the SBL template of SBLSYL-REG-EVID). */
import { test } from '@playwright/test';
import { SblSylChartPage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

test('filter real clicks', async ({ page }) => {
  test.setTimeout(600_000);
  const sbl = Number(query(`select t.Id from SpcTemplate t join SBYL_Rules x on x.ID = t.SBLSYLRuleId where x.Rule_Name = 'SBLSYL-REG-EVID' and t.Type like 'SBL%'`)[0]?.Id);
  const c = new SblSylChartPage(page);
  await c.openRealtime();
  const panel = page.locator(`#ChartPanel_${sbl}`).first();
  await panel.scrollIntoViewIfNeeded();
  const before = await c.plotted(sbl);
  const cb = page.locator(`#cbShowInactiveWafers_${sbl}`).first();
  const hitTest = () => cb.evaluate((e) => {
    e.scrollIntoView({ block: 'center' });
    const b = e.getBoundingClientRect();
    const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return t === e ? 'checkbox itself' : `${t?.tagName}.${String(t?.className)} (box ${Math.round(b.width)}x${Math.round(b.height)})`;
  });
  const hit0 = await hitTest();
  if (hit0 !== 'checkbox itself') {
    await panel.getByText('Filter Options', { exact: true }).first().click();
    await page.waitForTimeout(1500);
  }
  const hit = `initial: ${hit0}; now: ${await hitTest()}`;
  await page.screenshot({ path: '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-28-filter-2-panel.png' });
  const c0 = await cb.isChecked();
  await cb.click({ timeout: 10_000 });
  const c1 = await cb.isChecked();
  await cb.click({ timeout: 10_000 });
  await page.locator(`input[name="rdFilterPassFail_${sbl}"][value="passed"]`).first().click({ timeout: 10_000 });
  await page.locator(`#btnRefreshFilter_${sbl}`).click({ timeout: 10_000 });
  await page.waitForTimeout(8000);
  const passed = await c.plotted(sbl);
  await page.screenshot({ path: '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-28-filter-3-open-real-clicks.png' });
  await page.locator(`#btnCancelFilter_${sbl}`).click({ timeout: 10_000 });
  await page.waitForTimeout(8000);
  const reset = await c.plotted(sbl);
  console.log(`HIT ${hit}; checkbox ${c0} -> ${c1}; points all ${before.length}, Passing Points ${passed.length}, after Reset ${reset.length}`);
});
