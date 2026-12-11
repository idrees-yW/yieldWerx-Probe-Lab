/**
 * Exploratory functional pass (QA owner, 2026-11-26): SBL/SYL rule create -> Calculate -> Save -> Execute on
 * CUSTOMER X / WAFER SORT / 4670 / PREBAKE with the suite-named rule SBLSYL-REG-CX-EXPLORE. Records, after every
 * step, a screenshot, the visible messages and the related database rows (SBYL_Rules, SBYLRuleWithLimit,
 * V_BI_SBLSYL). Tolerant: a failing step is logged and the next one still runs.
 * Output: reports/sbl-syl-recon/explore-sbl-syl/NN-<step>.png + log.json
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';

const OUT = 'reports/sbl-syl-recon/explore-sbl-syl';
const RULE = 'SBLSYL-REG-CX-EXPLORE';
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
  const messages = await page
    .locator('.toast, .alert, .bootbox-body, .modal-body .text-danger, .field-validation-error, .error')
    .filter({ visible: true })
    .allInnerTexts()
    .catch(() => []);
  await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true });
  const db = {
    rules: query(`select ID, Rule_Name, IsActive, MonitorBy, BinType, PassBinNumbers, FailBinNumbers, SBLSignamValue, SYLSignamValue, InitialSBLMeanValue, InitialSYLMeanValue from SBYL_Rules where Rule_Name = '${RULE}'`),
    limits: query(`select l.* from SBYLRuleWithLimit l join SBYL_Rules r on r.ID = l.RuleId where r.Rule_Name = '${RULE}'`).slice(0, 10),
  };
  const entry = { step: tag, error, result, messages: messages.map((m) => m.trim().replace(/\s+/g, ' ').slice(0, 300)).filter(Boolean), db };
  log.push(entry);
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(`[${tag}] ${error ? 'ERROR ' + error : 'ok'} | msgs ${JSON.stringify(entry.messages).slice(0, 200)} | result ${(JSON.stringify(result) ?? "").slice(0, 300)} | rules ${db.rules.length} limits ${db.limits.length}`);
}

const modal = (page: Page) => page.locator('.modal:has(#Rule_Name)').first();

const popupRows = async (page: Page): Promise<string[]> => {
  const pop = page.locator('.modal', { hasText: 'Wafer Bins Details' }).filter({ visible: true }).last();
  await pop.waitFor({ state: 'visible', timeout: 60_000 });
  await page.waitForTimeout(1500);
  const rows = await pop.locator('tr').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').trim()).join(' | ')).filter((x) => x.replace(/[ |]/g, '')));
  await pop.locator('.close, button[aria-label=Close], [data-dismiss=modal]').filter({ visible: true }).first().click().catch(async () => page.keyboard.press('Escape'));
  await page.waitForTimeout(1000);
  return rows;
};
const calcButton = (page: Page) => modal(page).locator('input[value="Calculate"], button:has-text("Calculate")').filter({ visible: true }).first();
const tab = (page: Page, name: string) => modal(page).locator('.nav-tabs a', { hasText: name }).first();

test('explore SBL/SYL rule lifecycle', async ({ page }) => {
  test.setTimeout(25 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  await page.goto('/SBYL/index');
  await step(page, 'open-new-rule', async () => {
    await page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
    await modal(page).waitFor({ state: 'visible', timeout: 30_000 });
  });
  await step(page, 'general', async () => {
    await modal(page).locator('#Rule_Name').fill(RULE);
    await modal(page).locator('#Description').fill('Exploratory SBL/SYL rule (QA regression recon 2026-11-26)');
  });
  await step(page, 'parameter-select', async () => {
    await tab(page, 'Parameter').click();
    for (const [id, label] of [['Facility', 'CUSTOMER X'], ['Work_Center', 'WAFER SORT'], ['Device', '4670'], ['Test_Program', 'PREBAKE']] as const) {
      const s = modal(page).locator(`select#${id}`);
      await page.waitForFunction((i) => [...((document.querySelector(`.modal select#${i}`) as HTMLSelectElement | null)?.options ?? [])].length > 0, id, { timeout: 30_000 });
      await s.selectOption({ label });
      await page.waitForTimeout(2500);
    }
    return modal(page)
      .locator('#BinsGrid tr.jqgrow')
      .evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim()).join(' | ')));
  });
  await step(page, 'parameter-tick-bins', async () => {
    // tick every listed bin (pass and fail), so both SBL (fail bins) and SYL (pass yield) have data
    const boxes = modal(page).locator('#BinsGrid tr.jqgrow input[type=checkbox]');
    const k = await boxes.count();
    for (let i = 0; i < k; i++) if (!(await boxes.nth(i).isChecked())) await boxes.nth(i).check();
    return { ticked: k, yieldOn: await modal(page).locator('select#YieldCalculationOn').evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text) };
  });
  await step(page, 'sbl-tab', async () => {
    await tab(page, 'SBL').click();
    return modal(page).locator('input:visible').evaluateAll((es) => es.map((e) => `${e.id}=${(e as HTMLInputElement).type === 'checkbox' || (e as HTMLInputElement).type === 'radio' ? (e as HTMLInputElement).checked : (e as HTMLInputElement).value}`).filter((x) => !x.startsWith('=')));
  });
  await step(page, 'sbl-calculate', async () => {
    await calcButton(page).click();
    return popupRows(page);
  });
  await step(page, 'syl-tab-calculate', async () => {
    await tab(page, 'SYL').click();
    await page.waitForTimeout(1000);
    await calcButton(page).click();
    return popupRows(page);
  });
  await step(page, 'save', async () => {
    await modal(page).locator('input[value="Save"], button:has-text("Save")').filter({ visible: true }).first().click();
    await page.waitForTimeout(5000);
  });
  await step(page, 'grid-after-save', async () => {
    await page.goto('/SBYL/index');
    await page.waitForTimeout(3000);
    return page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 250)));
  });
  await step(page, 'execute', async () => {
    const row = page.locator('tr.jqgrow', { hasText: RULE }).first();
    const exec = row.locator('a, button, input, span, i').filter({ hasText: /execute/i }).first();
    if (await exec.count()) await exec.click();
    else await row.locator('td').nth(13).locator('a, button, i, span, img').first().click();
    await page.waitForTimeout(8000);
  });
  await step(page, 'execute-result', async () => {
    const v = query(`select top 20 ALARM_TYPE, ALARM_INFO, BIN_NO, ACTUAL_YIELD, SBL_SYL_FLAG, LOT_ID, WAFER_ID, YW_SBL1_LIMIT_VALUE, YW_SBL2_LIMIT_VALUE, YW_SYL1_LIMIT_VALUE, YW_SYL2_LIMIT_VALUE from V_BI_SBLSYL where TEST_PROGRAM_NAME = 'PREBAKE'`);
    return { alarms: v.length, sample: v.slice(0, 5) };
  });
});
