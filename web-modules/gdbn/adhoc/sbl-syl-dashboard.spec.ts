/**
 * SBL/SYL Dashboard as in the QA owner's video (frames f0160-f0180): Devices + dates -> Search (first search may show
 * zeros) -> Search again -> counts filled -> click the rule row -> template chart(s) shown below the grid.
 * Oracle (independent of the dashboard): lots / wafers / failed lots / failed wafers from V_BI_SBLSYL for the rule.
 * Evidence: reports/sbl-syl-recon/dashboard/NN-<step>.png + log.json
 */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';

const OUT = 'reports/sbl-syl-recon/dashboard';
const RULE = process.env.SBLSYL_RULE ?? 'SBLSYL-REG-CX-RULE';

test('SBL/SYL Dashboard counts and row chart', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const log: Record<string, unknown> = {};
  const o = query(`select count(distinct LOT_ID) lots, count(distinct cast(YW_WAFER_SEQ as varchar)) wafers,
      count(distinct case when SBL_SYL_FLAG=1 then LOT_ID end) failedLots,
      count(distinct case when SBL_SYL_FLAG=1 then cast(YW_WAFER_SEQ as varchar) end) failedWafers
    from V_BI_SBLSYL where ALARM_INFO='${RULE}'`)[0]!;
  log.oracle = o;

  await page.goto('/Dashboard/IndexSbyl?isSpc=False');
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
    if (!s) return;
    for (const opt of [...s.options]) opt.selected = true;
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // the dashboard filters on the wafers' TEST date (from the STDF, 2022 for the CUSTOMER X files - also for the
  // real-time re-uploads), not on the alarm date: widen From Date to cover it (finding 2026-11-26)
  const from = page.locator('input').filter({ has: page.locator('xpath=self::*[contains(@id,"From") or contains(@name,"From")]') }).first();
  log.fromDateField = await from.getAttribute('id').catch(() => null);
  log.fromDateSet = await page.evaluate((v) => {
    const el = document.querySelector('#FromDate') as HTMLInputElement | null;
    if (!el) return 'no #FromDate';
    type JQ = (e: Element) => { datepicker?: (a: string, b?: Date) => unknown; trigger: (e: string) => void };
    const jq = (window as unknown as { $?: JQ }).$;
    const [m, d, y] = v.split('/').map(Number);
    try {
      jq?.(el).datepicker?.('setDate', new Date(y!, m! - 1, d!));
    } catch {
      /* not a jQuery UI datepicker */
    }
    if (el.value !== v) el.value = v;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    jq?.(el).trigger('change');
    return el.value;
  }, process.env.SBLSYL_FROM ?? '01/01/2022');
  const search = page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).filter({ visible: true }).first();
  const row = page.locator('tr.jqgrow', { hasText: RULE }).first();
  const cells = async () => row.locator('td').allInnerTexts().then((c) => c.map((x) => x.trim()));
  const tries: string[][] = [];
  for (let i = 0; i < 6; i++) {
    await search.click();
    await page.waitForTimeout(6000);
    const c = await cells();
    tries.push(c);
    await page.screenshot({ path: `${OUT}/0${i + 1}-search.png`, fullPage: true });
    if (c.slice(-4).some((x) => x !== '0')) break;
  }
  log.searches = tries;
  const last = tries.at(-1)!;
  const [lots, wafers, failedLots, failedWafers] = last.slice(-4).map(Number);
  log.dashboard = { lots, wafers, failedLots, failedWafers };

  await row.click();
  await page.waitForTimeout(15_000);
  await page.screenshot({ path: `${OUT}/10-row-chart.png`, fullPage: true });
  log.rowChart = await page.locator('body').innerText().then((t) => [...t.matchAll(/Device Name[\s\S]{0,420}/g)].map((m) => m[0].replace(/\s+/g, ' ')));
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(JSON.stringify(log).slice(0, 1800));

  expect.soft(lots, 'No. of Lots').toBe(Number(o.lots));
  expect.soft(wafers, 'No. of Wafers/Screens').toBe(Number(o.wafers));
  expect.soft(failedLots, 'Total Failed Lots').toBe(Number(o.failedLots));
  expect.soft(failedWafers, 'Total Failed Wafers/Screens').toBe(Number(o.failedWafers));
  expect.soft((log.rowChart as string[]).length, 'row click shows the template chart(s)').toBeGreaterThan(0);
});
