/**
 * SBL/SYL end-to-end flow exactly as the QA owner's video (C:\Users\muhammad.idrees\Downloads\SBL\SBLSYL.mp4, 2026-11-26):
 * Rule (General, Parameter: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, bins 0,1,2, Monitor By Wafer, Custom, Pre PAT
 * Final Probe; SBL: emails, Calculate; SYL: Initial Mean 85, Stdev 0.5, emails, Calculate) -> Save -> Execute ->
 * SBL/SYL Template -> View Chart (each template) -> Realtime SBL/SYL -> SBL/SYL Dashboard (Devices All, Search, row chart).
 * Owner rule: every email field uses the owner's email shown in the video.
 * Evidence: reports/sbl-syl-recon/flow/NN-<step>.png + log.json (SBYL_Rules, SpcTemplate, SpcTemplateControlLimit, V_BI_SBLSYL).
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';

// Variants (env): SBLSYL_RULE name, SBLSYL_MONITOR Wafer|Lot, SBLSYL_ROBUST=1 (Use Robust Statistics on SBL and SYL)
const RULE = process.env.SBLSYL_RULE ?? 'SBLSYL-REG-CX-RULE';
const MONITOR = process.env.SBLSYL_MONITOR ?? 'Wafer';
const ROBUST = process.env.SBLSYL_ROBUST === '1';
const OUT = `reports/sbl-syl-recon/flow-${RULE.toLowerCase()}`;
const EMAIL = 'muhammad.idrees@yieldwerx.com';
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
  await page.waitForTimeout(1500);
  const messages = await page.locator('.toast, .alert, .bootbox-body').filter({ visible: true }).allInnerTexts().catch(() => []);
  await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true });
  const db = {
    rule: query(`select ID, Status, PassBinNumbers, FailBinNumbers, SBLSignamValue, SBL2SignamValue, SYLSignamValue, SYL2SignamValue, InitialSYLMeanValue, InitialSYLStdevValue, CalculateSBLMeanLastNoOfDataValues from SBYL_Rules where Rule_Name = '${RULE}'`),
    templates: query(`select t.Id, t.Name, t.Type, t.SBLOrSYL1Mean, t.SBLOrSYL1Sigma, t.SBLOrSYL2Mean, t.SBLOrSYL2Sigma, t.SBLOrSYL1AlarmEmailTo, t.SBLOrSYL2AlarmEmailTo from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = '${RULE}'`),
    alarms: query(`select count(*) n from V_BI_SBLSYL where ALARM_INFO = '${RULE}'`)[0]?.n,
  };
  log.push({ step: tag, error, result, messages: messages.map((m) => m.trim().replace(/\s+/g, ' ')), db });
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(`[${tag}] ${error ? 'ERROR ' + error : 'ok'} | msgs ${(JSON.stringify(messages) ?? '').slice(0, 160)} | ${(JSON.stringify(result) ?? '').slice(0, 300)} | rule ${db.rule.length} templates ${db.templates.length} alarms ${db.alarms}`);
}

const modal = (page: Page) => page.locator('.modal:has(#Rule_Name)').first();
const tab = (page: Page, name: string) => modal(page).locator('.nav-tabs a', { hasText: name }).first();
const calc = (page: Page) => modal(page).locator('input[value="Calculate"], button:has-text("Calculate")').filter({ visible: true }).first();
async function popup(page: Page): Promise<string[]> {
  const pop = page.locator('.modal').filter({ hasText: /Bins Details|Yield Details|Details/ }).filter({ visible: true }).filter({ hasNot: page.locator('#Rule_Name') }).last();
  const appeared = await pop.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
  if (!appeared) return [];
  await page.waitForTimeout(2000);
  const rows = await pop.locator('tr').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').trim()).join(' | ')).filter((x) => x.replace(/[ |]/g, '')));
  await pop.locator('.close, [data-dismiss=modal]').filter({ visible: true }).first().click().catch(async () => page.keyboard.press('Escape'));
  await page.waitForTimeout(1000);
  return rows;
}
const fill = async (page: Page, id: string, value: string) => {
  const f = modal(page).locator(`#${id}`);
  await f.fill(value);
};

test('SBL/SYL flow as in the owner video', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto('/SBYL/index');
  await step(page, 'new-rule', async () => {
    await page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
    await modal(page).waitFor({ state: 'visible', timeout: 30_000 });
    await modal(page).locator('#Rule_Name').fill(RULE);
    await modal(page).locator('#Description').fill('SBL/SYL regression flow (owner video steps)');
  });
  await step(page, 'parameter', async () => {
    await tab(page, 'Parameter').click();
    for (const [id, label] of [['Facility', 'CUSTOMER X'], ['Work_Center', 'WAFER SORT'], ['Device', '4670'], ['Test_Program', 'PREBAKE']] as const) {
      await page.waitForFunction((i) => [...((document.querySelector(`.modal select#${i}`) as HTMLSelectElement | null)?.options ?? [])].length > 0, id, { timeout: 30_000 });
      await modal(page).locator(`select#${id}`).selectOption({ label });
      // list box: the app reads the CLICKED item (2026-11-27), so click it as a user does
      await modal(page).locator(`select#${id} option`).filter({ hasText: new RegExp(`^\s*${label}\s*$`) }).first().click().catch(() => undefined);
      await page.waitForTimeout(2500);
    }
    if (MONITOR !== 'Wafer') {
      await modal(page).locator('select#MonitorBy').selectOption({ label: MONITOR });
      await page.waitForTimeout(2000);
    }
    const rows = modal(page).locator('#BinsGrid tr.jqgrow');
    const k = await rows.count();
    const picked: string[] = [];
    for (let i = 0; i < k; i++) {
      const cells = await rows.nth(i).locator('td').allInnerTexts();
      const bin = cells[2]?.trim(); // Bin# column (cell 0 = checkbox, 1 = row no.)
      if (bin !== undefined && ['0', '1', '2'].includes(bin)) {
        await rows.nth(i).locator('input[type=checkbox]').first().check();
        picked.push(cells.map((c) => c.trim()).join('|'));
      }
    }
    return { picked, monitorBy: await modal(page).locator('select#MonitorBy').evaluate((e: HTMLSelectElement) => e.selectedOptions[0]?.text).catch(() => ''), yieldOn: await modal(page).locator('select#YieldCalculationOn').inputValue().catch(() => '') };
  });
  await step(page, 'sbl', async () => {
    await tab(page, 'SBL').click();
    await fill(page, 'EmailsForSBL1', EMAIL);
    await fill(page, 'EmailsForSBL2', EMAIL);
    if (ROBUST) await modal(page).locator('#IsSblRobustStatisticsCalculation').check();
    await calc(page).click();
    return popup(page);
  });
  await step(page, 'syl', async () => {
    await tab(page, 'SYL').click();
    await fill(page, 'InitialSYLMeanValue', '85');
    await fill(page, 'InitialSYLStdevValue', '0.5');
    await fill(page, 'EmailsForSYL1', EMAIL);
    await fill(page, 'EmailsForSYL2', EMAIL);
    if (ROBUST) await modal(page).locator('#IsSylRobustStatisticsCalculation').check();
    await calc(page).click();
    await page.waitForTimeout(3000);
    const pop = await popup(page);
    const shown = await modal(page).getByText(/SYL1\s*:/).filter({ visible: true }).allInnerTexts().catch(() => []);
    return { pop, shown };
  });
  await step(page, 'save', async () => {
    await modal(page).locator('input[value="Save"], button:has-text("Save")').filter({ visible: true }).first().click();
    await page.waitForTimeout(4000);
  });
  await step(page, 'execute', async () => {
    await page.goto('/SBYL/index');
    await page.waitForTimeout(3000);
    const row = page.locator('tr.jqgrow', { hasText: RULE }).first();
    await row.getByText('EXECUTE', { exact: true }).first().click();
    await page.waitForTimeout(25_000);
    return page.locator('tr.jqgrow', { hasText: RULE }).first().innerText();
  });
  await step(page, 'template-grid', async () => {
    await page.goto('/Spc/SBLSYLTemplateReport');
    await page.waitForTimeout(4000);
    return page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)));
  });
  const tpl = query(`select t.Id, t.Type from SpcTemplate t join SBYL_Rules r on r.ID = t.SBLSYLRuleId where r.Rule_Name = '${RULE}' order by t.Id`);
  for (const t of tpl) {
    await step(page, `template-${String(t.Id)}-view-chart`, async () => {
      // same URL the grid's "View Chart" link opens (recon 2026-11-26)
      await page.goto(`/Spc/Index?rs=local&p2=${String(t.Id)}&RequestType=ViewChart&isSpc=False`);
      await page.waitForLoadState('load').catch(() => undefined);
      await page.waitForTimeout(15_000);
      const summary = await page.locator('body').innerText().then((s) => (s.match(/Device Name[\s\S]{0,600}/)?.[0] ?? s.slice(0, 400)).replace(/\s+/g, ' '));
      return { id: t.Id, type: t.Type, url: page.url(), summary };
    });
  }
  await step(page, 'realtime-sbl-syl', async () => {
    await page.goto('/sbyl/RealTimeSpc?isSpc=False');
    await page.waitForTimeout(15_000);
    return page.locator('body').innerText().then((t) => (t.match(/Device Name[\s\S]{0,700}/)?.[0] ?? t.slice(-400)).replace(/\s+/g, ' '));
  });
  await step(page, 'dashboard-search', async () => {
    await page.goto('/Dashboard/IndexSbyl?isSpc=False');
    await page.waitForTimeout(4000);
    const devices = await page.evaluate(() => {
      const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
      if (!s) return 'no #SelectedDevices';
      for (const o of [...s.options]) o.selected = true; // "All" in the owner video = every device
      s.dispatchEvent(new Event('change', { bubbles: true }));
      const jq = (window as unknown as { $?: (e: Element) => { multiselect?: (a: string) => void } }).$;
      try {
        jq?.(s).multiselect?.('refresh');
      } catch {
        /* plain select */
      }
      return [...s.selectedOptions].map((o) => o.text);
    });
    await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).filter({ visible: true }).first().click();
    await page.waitForTimeout(6000);
    const rows = await page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').trim()));
    return { devices, rows };
  });
  await step(page, 'dashboard-noop', async () => {
    await page.waitForTimeout(6000);
    return page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').trim()));
  });
  await step(page, 'dashboard-row-chart', async () => {
    await page.locator('tr.jqgrow', { hasText: RULE }).first().click();
    await page.waitForTimeout(12_000);
    return page.locator('body').innerText().then((t) => (t.match(/Device Name[\s\S]{0,500}/)?.[0] ?? '').replace(/\s+/g, ' '));
  });
});
