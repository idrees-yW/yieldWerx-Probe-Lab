/**
 * Evidence for two candidate defects seen in SBL/SYL runs 5-6 (2026-11-28):
 *  A. Edit of a saved rule: does the "Bins : T/S" grid load the rule's bins? (run 6: "(0/0)" for 60 s; run 4: loaded)
 *  B. Realtime SBL/SYL chart filter: does a real click toggle "Show Inactive Wafers" / select "SBL1 Failing Points",
 *     and does "Refresh Chart" filter the points? (runs 5-6: click did not toggle; filter left all 20 points)
 * Creates SBLSYL-REG-EVID (suite prefix), removes it at the end (UI delete; the suite reset removes the rows).
 */
import fs from 'node:fs';
import { test } from '@playwright/test';
import { SblSylChartPage, SblSylRulesPage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

const NAME = 'SBLSYL-REG-EVID';
const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-28';

test('edit bins and chart filter', async ({ page }) => {
  test.setTimeout(1_200_000);
  const r = new SblSylRulesPage(page);
  const exists = query(`select 1 x from SBYL_Rules where Rule_Name = '${NAME}' and IsActive = 1`).length > 0;
  if (!exists) {
  await r.openNew();
  await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();
  console.log('SAVED', JSON.stringify(query(`select Rule_Name, PassBinNumbers, FailBinNumbers from SBYL_Rules where Rule_Name = '${NAME}' and IsActive = 1`)));
  // A. open Edit 4 times, record the Bins grid after 5 s and after 30 s
  for (let i = 1; i <= 4; i++) {
    await r.edit(NAME);
    await r.tab('Parameter').click();
    await page.waitForTimeout(5000);
    const n5 = await r.dialog().locator('#BinsGrid tr.jqgrow').count();
    await page.waitForTimeout(25_000);
    const n30 = await r.dialog().locator('#BinsGrid tr.jqgrow').count();
    const header = (await r.dialog().getByText(/Bins : T\/S/).first().textContent())?.trim();
    console.log(`EDIT ${i}: bin rows after 5 s ${n5}, after 30 s ${n30}; header "${header}"`);
    await page.screenshot({ path: `${EV}-edit-bins-${i}.png` });
    await r.cancel();
  }
  console.log('EXECUTE', await r.execute(NAME));
  }
  // B. view chart once (writes the points), then use the filter on the Realtime SBL/SYL page
  const t = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules x on x.ID = t.SBLSYLRuleId where x.Rule_Name = '${NAME}' order by t.Id`);
  const c = new SblSylChartPage(page);
  for (const x of t) await c.viewChart(Number(x.Id));
  const sbl = Number(t.find((x) => String(x.Type).startsWith('SBL'))?.Id);
  await c.openRealtime();
  await page.locator(`#ChartPanel_${sbl}`).first().scrollIntoViewIfNeeded();
  const before = await c.plotted(sbl);
  const collapse = page.locator(`#collapseButton_${sbl}`);
  if (await collapse.count()) await collapse.click().catch(() => undefined);
  await page.waitForTimeout(1500);
  const cb = page.locator(`#cbShowInactiveWafers_${sbl}`).first();
  const radio = page.locator(`input[name="rdFilterPassFail_${sbl}"][value="limit1"]`).first();
  await cb.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${EV}-filter-1-before.png` });
  // what is at the checkbox centre?
  const hit = await cb.evaluate((e) => {
    const b = e.getBoundingClientRect();
    const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return { box: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], topmost: top ? `${top.tagName}#${top.id}.${String(top.className).slice(0, 40)}` : 'none' };
  });
  console.log('CHECKBOX HIT TEST', JSON.stringify(hit));
  const c0 = await cb.isChecked();
  await cb.click({ timeout: 10_000 }).catch((e: Error) => console.log('cb click error', e.message.split('\n')[0]));
  const c1 = await cb.isChecked();
  await radio.click({ timeout: 10_000 }).catch((e: Error) => console.log('radio click error', e.message.split('\n')[0]));
  const r1 = await radio.isChecked();
  console.log(`CLICK: Show Inactive Wafers ${c0} -> ${c1}; SBL1 Failing Points checked ${r1}`);
  await page.locator(`#btnRefreshFilter_${sbl}`).click({ timeout: 10_000 }).catch((e: Error) => console.log('refresh click error', e.message.split('\n')[0]));
  await page.waitForTimeout(8000);
  const after = await c.plotted(sbl);
  const flagged = query(`select count(*) n from V_BI_SBLSYL where ALARM_INFO = '${NAME}' and ALARM_TYPE like 'SBL%' and SBL_SYL_FLAG = 1`)[0]?.n;
  console.log(`FILTER: points before ${before.length}, after "SBL1 Failing Points" + Refresh ${after.length}; failing points in V_BI_SBLSYL ${flagged}`);
  await page.screenshot({ path: `${EV}-filter-2-after.png` });
  fs.writeFileSync(`${EV}-edit-bins-filter.json`, JSON.stringify({ hit, c0, c1, r1, before: before.length, after: after.length, flagged }, null, 1));
  console.log('DELETE', JSON.stringify(await r.delete(NAME)));
});
