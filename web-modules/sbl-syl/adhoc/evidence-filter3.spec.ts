/** Does "Filter Options" open the chart's filter panel? Realtime SBL/SYL page vs the single-template View Chart page. */
import { test } from '@playwright/test';
import { SblSylChartPage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-28-filter-options';

test('filter options toggle', async ({ page }) => {
  test.setTimeout(600_000);
  const sbl = Number(query(`select t.Id from SpcTemplate t join SBYL_Rules x on x.ID = t.SBLSYLRuleId where x.Rule_Name = 'SBLSYL-REG-EVID' and t.Type like 'SBL%'`)[0]?.Id);
  const c = new SblSylChartPage(page);
  const state = async (): Promise<string> => {
    const cb = page.locator(`#cbShowInactiveWafers_${sbl}`).first();
    return cb.evaluate((e) => {
      e.scrollIntoView({ block: 'center' });
      const b = e.getBoundingClientRect();
      const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      const wrap = e.closest('.collapse, .panel-collapse, [id^="collapse"]') as HTMLElement | null;
      return `${t === e ? 'OPEN (checkbox reachable)' : 'CLOSED (covered by ' + t?.tagName + '.' + String(t?.className) + ')'}; wrapper ${wrap ? wrap.id + ' class="' + wrap.className + '" h=' + wrap.getBoundingClientRect().height : 'none'}`;
    });
  };
  for (const [where, open] of [
    ['Realtime SBL/SYL', () => c.openRealtime()],
    ['View Chart', () => c.viewChart(sbl)],
  ] as const) {
    await open();
    const btn = page.locator(`#ChartPanel_${sbl}`).first().getByText('Filter Options', { exact: true }).first();
    const s0 = await state();
    await btn.click();
    await page.waitForTimeout(3000);
    const s1 = await state();
    await page.screenshot({ path: `${EV}-${where.replace(/\W+/g, '-')}-after-1-click.png` });
    await btn.click();
    await page.waitForTimeout(3000);
    const s2 = await state();
    console.log(`${where}: initial ${s0} | after 1 click ${s1} | after 2 clicks ${s2}`);
  }
});
