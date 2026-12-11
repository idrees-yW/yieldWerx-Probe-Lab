/**
 * Exploratory pass (QA owner flow, 2026-11-26): rule created + executed -> SBL/SYL Template -> "View Chart" ->
 * Realtime SBL/SYL. Records screenshots, visible messages and SBL/SYL tables after each step.
 * Output: reports/sbl-syl-recon/explore-template/NN-<step>.png + log.json
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';

const OUT = 'reports/sbl-syl-recon/explore-template';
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
  await page.waitForTimeout(2000);
  const messages = await page.locator('.toast, .alert, .bootbox-body').filter({ visible: true }).allInnerTexts().catch(() => []);
  await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true });
  const db = {
    limits: query(`select * from SBYLRuleWithLimit`).slice(0, 5),
    alarms: query(`select count(*) n from V_BI_SBLSYL`)[0]?.n,
  };
  log.push({ step: tag, error, result, messages, db });
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(`[${tag}] ${error ? 'ERROR ' + error : 'ok'} | msgs ${(JSON.stringify(messages) ?? '').slice(0, 200)} | result ${(JSON.stringify(result) ?? '').slice(0, 400)} | limits ${db.limits.length} alarms ${db.alarms}`);
}

test('SBL/SYL Template -> View Chart -> Realtime SBL/SYL', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  await step(page, 'execute-rule', async () => {
    await page.goto('/SBYL/index');
    await page.waitForTimeout(3000);
    const row = page.locator('tr.jqgrow', { hasText: RULE }).first();
    await row.locator('td').filter({ hasText: /execute/i }).first().locator('a, button, input, span').first().click().catch(async () => row.getByText(/execute/i).first().click());
    await page.waitForTimeout(20_000);
  });
  await step(page, 'template-page', async () => {
    await page.goto('/Spc/SBLSYLTemplateReport');
    await page.waitForTimeout(4000);
    return page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 250)));
  });
  await step(page, 'view-chart', async () => {
    // the newest template rows (created by this execute) are first in the grid; identify them by not being TestRule's 4:54 PM ones
    const row = page.locator('tr.jqgrow').filter({ hasNotText: '4:54:31 PM' }).first();
    await row.waitFor({ state: 'visible', timeout: 30_000 });
    const rowText = ((await row.textContent()) ?? '').replace(/s+/g, ' ').slice(0, 200);
    const btn = row.locator('a, button, input, span').filter({ hasText: /view chart/i }).first();
    if (await btn.count()) await btn.click();
    else await page.getByText(/view chart/i).filter({ visible: true }).first().click();
    await page.waitForTimeout(10_000);
    return { rowText, url: page.url(), headings: await page.locator('h1,h2,h3,.modal-title').filter({ visible: true }).allInnerTexts() };
  });
  await step(page, 'realtime-sbl-syl', async () => {
    await page.goto('/sbyl/RealTimeSpc?isSpc=False');
    await page.waitForTimeout(8000);
    return page.locator('body').innerText().then((t) => t.replace(/\s+/g, ' ').slice(0, 800));
  });
  await step(page, 'dashboard', async () => {
    await page.goto('/Dashboard/IndexSbyl?isSpc=False');
    await page.waitForTimeout(6000);
    return page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 200)).slice(0, 10));
  });
});
