/**
 * SBL/SYL remaining functions, headed (QA owner 2026-11-26: "cover all the available functionality"):
 *  A. chart Filter Options: Passing / SBL1 / SBL2 failing points, date range, Sort Option, Show Inactive Wafers,
 *     Refresh Chart, Reset Filter, Filter Statistics - expected point counts from V_BI_SBLSYL (oracle-verified values)
 *  B. SBL/SYL Template "Update Settings" - which fields are read-only / editable (recorded, then Cancel)
 *  C. SBL/SYL Rules "Action" (edit) - the saved rule loads back into the form (then Cancel)
 * Evidence: reports/sbl-syl-recon/functions/NN-<step>.png + log.json
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';

const OUT = 'reports/sbl-syl-recon/functions';
const RULE = 'SBLSYL-REG-CX-RULE';
const log: Record<string, unknown>[] = [];
let n = 0;
async function step(page: Page, name: string, fn: () => Promise<unknown>): Promise<void> {
  const tag = `${String(++n).padStart(2, '0')}-${name}`;
  let error: string | null = null;
  let result: unknown = null;
  try {
    result = await fn();
  } catch (e) {
    error = (e as Error).message.split('\n')[0] ?? String(e);
  }
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true }).catch(() => undefined);
  log.push({ step: tag, error, result });
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(`[${tag}] ${error ? 'ERROR ' + error : 'ok'} | ${(JSON.stringify(result) ?? '').slice(0, 600)}`);
}
/** points drawn on the Highcharts chart(s): series name -> non-null point count, plus the x labels of the Mean series */
/** wafer labels of the points currently drawn: the live (last non-null) Highcharts chart, data series "NewSeries" (recon 2026-11-26) */
const plotted = async (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    type HC = { charts: ({ series: { name: string; points: { y: number | null; category?: string | { name?: string } }[] }[] } | undefined)[] };
    const charts = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean);
    const data = charts.at(-1)?.series.find((s) => s.name === 'NewSeries') ?? charts.at(-1)?.series[0];
    return (data?.points ?? []).filter((p) => p.y !== null).map((p) => (typeof p.category === 'object' ? String(p.category?.name ?? '') : String(p.category ?? '')));
  });
const visibleControls = async (page: Page, scope: string) =>
  page.locator(scope).first().evaluate((root) =>
    [...root.querySelectorAll('input,select,textarea')]
      .filter((e) => (e as HTMLElement).getBoundingClientRect().width > 0)
      .map((e) => {
        const i = e as HTMLInputElement;
        const label = (e.closest('.form-group, div')?.querySelector('label')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 50);
        const value = i.type === 'checkbox' || i.type === 'radio' ? String(i.checked) : (e as HTMLSelectElement).selectedOptions?.[0]?.text ?? i.value;
        return { id: e.id, label, type: i.type, value: String(value).slice(0, 40), disabled: i.disabled || i.readOnly };
      }),
  );

test('SBL/SYL chart filters, template settings, rule edit', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const tpl = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = '${RULE}' order by t.Id`);

  // A. filters on each template chart
  for (const t of tpl) {
    const id = String(t.Id);
    const isSbl = String(t.Type).startsWith('SBL');
    const pts = query(`select ACTUAL_YIELD y, SBL_SYL_FLAG f, YW_SBL1_LIMIT_VALUE b1, YW_SBL2_LIMIT_VALUE b2, YW_SYL1_LIMIT_VALUE y1, YW_SYL2_LIMIT_VALUE y2 from V_BI_SBLSYL where ALARM_INFO='${RULE}' and ALARM_TYPE='${String(t.Type)}'`);
    const lvl = (p: (typeof pts)[number]) => {
      const y = Number(p.y);
      if (isSbl) return y > Number(p.b2) ? 2 : y > Number(p.b1) ? 1 : 0;
      return y < Number(p.y2) ? 2 : y < Number(p.y1) ? 1 : 0;
    };
    const expected = { passed: pts.filter((p) => lvl(p) === 0).length, limit1: pts.filter((p) => lvl(p) === 1).length, limit2: pts.filter((p) => lvl(p) === 2).length, total: pts.length };
    await page.goto(`/Spc/Index?rs=local&p2=${id}&RequestType=ViewChart&isSpc=False`);
    await page.waitForTimeout(15_000);
    const stats = page.locator(`#lblFilterStats_${id}`);
    const before = await page.locator('body').innerText().then((s) => s.match(/Wafer Count:\s*\d+/)?.[0]);
    for (const v of ['passed', 'limit1', 'limit2'] as const) {
      await step(page, `chart-${id}-filter-${v}`, async () => {
        const open = page.locator(`#collapseButton_${id}`);
        if (!(await page.locator(`#btnRefreshFilter_${id}`).isVisible())) await open.click();
        await page.locator(`input[name="rdFilterPassFail_${id}"][value="${v}"], #rdFilterPassFail_${id}[value="${v}"]`).first().check();
        await page.locator(`#btnRefreshFilter_${id}`).click();
        await page.waitForTimeout(8000);
        const drawn = await plotted(page);
        const mean = drawn;
        return { expected: expected[v], drawn: Array.isArray(mean) ? mean.length : null, wafers: mean, statistics: (await stats.innerText().catch(() => '')).replace(/\s+/g, ' ') };
      });
    }
    await step(page, `chart-${id}-date-sort-inactive`, async () => {
      const today = new Date();
      const mmdd = `${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/${today.getFullYear()}`;
      await page.locator(`input[name="rdFilterPassFail_${id}"][value="passed"], #rdFilterPassFail_${id}[value="passed"]`).first().check();
      for (const [f, v] of [[`#tbFilterStartDate_${id}`, '01/01/2022'], [`#tbFilterEndDate_${id}`, mmdd]] as const)
        await page.evaluate(([sel, val]) => { const e = document.querySelector(sel) as HTMLInputElement; e.value = val; e.dispatchEvent(new Event('change', { bubbles: true })); }, [f, v]);
      await page.locator(`#ddlFilterSortOrder_${id}`).selectOption({ label: 'Start Date' });
      await page.locator(`#cbShowInactiveWafers_${id}`).check();
      await page.locator(`#btnRefreshFilter_${id}`).click();
      await page.waitForTimeout(8000);
      const drawn = await plotted(page);
      const mean = drawn;
      return { drawn: Array.isArray(mean) ? mean.length : null, order: mean, statistics: (await stats.innerText().catch(() => '')).replace(/\s+/g, ' ') };
    });
    await step(page, `chart-${id}-reset-filter`, async () => {
      await page.locator(`#btnCancelFilter_${id}`).click();
      await page.waitForTimeout(8000);
      const after = await page.locator('body').innerText().then((s) => s.match(/Wafer Count:\s*\d+/)?.[0]);
      const drawn = await plotted(page);
      const mean = drawn;
      return { before, after, drawnAfterReset: Array.isArray(mean) ? mean.length : null, expectedAfterReset: expected.total, statistics: (await stats.innerText().catch(() => '')).replace(/\s+/g, ' '), radio: await page.locator(`input[name="rdFilterPassFail_${id}"]:checked`).getAttribute('value').catch(() => null) };
    });
    await step(page, `chart-${id}-refresh-charts`, async () => {
      await page.locator('#btn-refresh-charts').click();
      await page.waitForTimeout(10_000);
      return page.locator('body').innerText().then((s) => s.match(/Wafer Count:\s*\d+|Failure Occurrences[^\n]*/g));
    });
  }

  // B. template Update Settings (the grid link opens /Spc/Index?...&RequestType=UpdateSettings in a new tab)
  for (const t of tpl) {
    await step(page, `template-${String(t.Id)}-update-settings`, async () => {
      await page.goto(`/Spc/Index?rs=local&p2=${String(t.Id)}&RequestType=UpdateSettings&isSpc=False`);
      await page.waitForTimeout(12_000);
      const title = await page.locator('.modal-title, h1, h2, h3, h4').filter({ visible: true }).allInnerTexts();
      const tabs = await page.locator('.nav-tabs a, .nav-pills a').filter({ visible: true }).allInnerTexts();
      const fields: unknown[] = [];
      const tabLinks = page.locator('.modal .nav-tabs a, .modal .nav-pills a').filter({ visible: true });
      const k = await tabLinks.count();
      for (let i = 0; i < Math.max(k, 1); i++) {
        if (k) await tabLinks.nth(i).click();
        await page.waitForTimeout(1500);
        fields.push({ tab: k ? await tabLinks.nth(i).innerText() : '(none)', controls: await visibleControls(page, (await page.locator('.modal').filter({ visible: true }).count()) ? '.modal.in, .modal[style*="block"]' : 'body') });
        await page.screenshot({ path: `${OUT}/settings-${String(t.Id)}-${i}.png`, fullPage: true });
      }
      return { url: page.url(), title, tabs, fields };
    });
  }

  // C. rule Action (edit) loads the saved rule
  await step(page, 'rule-edit-loads-values', async () => {
    await page.goto('/SBYL/index');
    await page.waitForTimeout(5000);
    const row = page.locator('tr.jqgrow', { hasText: RULE }).first();
    await row.locator('td').nth(1).locator('button').first().click();
    await page.waitForTimeout(6000);
    const m = page.locator('.modal:has(#Rule_Name)').first();
    const out: Record<string, unknown> = { ruleName: await m.locator('#Rule_Name').inputValue().catch(() => null) };
    await m.locator('.nav-tabs a', { hasText: 'Parameter' }).first().click().catch(() => undefined);
    await page.waitForTimeout(3000);
    out.parameter = await visibleControls(page, '.modal:has(#Rule_Name)');
    out.checkedBins = await m.locator('#BinsGrid tr.jqgrow').evaluateAll((rs) => rs.filter((r) => (r.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked).map((r) => r.querySelectorAll('td')[2]?.textContent?.trim()));
    for (const tb of ['SBL', 'SYL']) {
      await m.locator('.nav-tabs a', { hasText: tb }).first().click().catch(() => undefined);
      await page.waitForTimeout(1500);
      out[tb] = await visibleControls(page, '.modal:has(#Rule_Name)');
    }
    await m.getByRole('button', { name: 'Cancel' }).or(m.locator('input[value="Cancel"]')).filter({ visible: true }).first().click().catch(() => page.keyboard.press('Escape'));
    out.db = query(`select Rule_Name, PassBinNumbers, FailBinNumbers, SBLSignamValue, SBL2SignamValue, SYLSignamValue, SYL2SignamValue, InitialSYLMeanValue, InitialSYLStdevValue, MonitorBy from SBYL_Rules where Rule_Name='${RULE}'`);
    return out;
  });
});
