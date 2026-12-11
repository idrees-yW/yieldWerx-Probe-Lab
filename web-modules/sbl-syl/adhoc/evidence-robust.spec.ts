/**
 * Evidence for the robust-limit bugs (QA owner 2026-11-27: reproduce and log with screenshots and proof).
 * 1. Calculate popup with "Use Robust Statistics Calculation" ticked (not saved).
 * 2. SBL and SYL chart of the executed robust rule SBLSYL-REG-CX-ROBUST, with the limit values the chart draws.
 */
import { test } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';
import { SblSylChartPage, SblSylRulesPage } from '../src/pages/SblSylPages';

const OUT = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence';

test('robust evidence', async ({ page }) => {
  test.setTimeout(400_000);
  fs.mkdirSync(OUT, { recursive: true });
  const r = new SblSylRulesPage(page);
  await r.openNew();
  await r.parameters({ facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE' });
  await r.tickBins(['0', '1', '2']);
  await r.tab('SBL').click();
  await r.dialog().locator('#IsSblRobustStatisticsCalculation').check();
  await r.dialog().locator('input[value="Calculate"]').filter({ visible: true }).first().click();
  const pop = page.locator('.modal').filter({ hasText: /Bins Details/ }).filter({ visible: true }).last();
  // wait until the grid shows numbers, not "Loading..."
  await pop.locator('td').filter({ hasText: /^\s*\d+\.\d+\s*$/ }).first().waitFor({ state: 'visible', timeout: 120_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/2026-11-27-robust-sbl-calculate-popup.png` });
  console.log('POPUP', (await pop.locator('tr').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' || '));
  await pop.locator('.close, [data-dismiss=modal]').filter({ visible: true }).first().click().catch(() => page.keyboard.press('Escape'));
  await r.cancel();

  if (process.env.POPUP_ONLY === '1') return;
  const t = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = 'SBLSYL-REG-CX-ROBUST' order by t.Id`);
  const c = new SblSylChartPage(page);
  for (const row of t) {
    await c.viewChart(Number(row.Id));
    const kind = String(row.Type).startsWith('SBL') ? 'sbl' : 'syl';
    await page.screenshot({ path: `${OUT}/2026-11-27-robust-${kind}-chart.png`, fullPage: true });
    const series = await page.evaluate(() => {
      type HC = { charts: ({ series: { name: string; points: { y: number | null; category?: string | { name?: string } }[] }[] } | undefined)[] };
      const ch = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
      return (ch?.series ?? []).map((s) => ({ name: s.name, first8: s.points.slice(0, 8).map((p) => p.y), at13: s.points.slice(12, 14).map((p) => p.y) }));
    });
    console.log(`CHART ${kind}`, JSON.stringify(series));
  }
});
