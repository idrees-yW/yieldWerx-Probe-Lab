// PAT Policies: Copy vs Edit on the same policy (2026-12-04, TC-PAT-REG-021). Reads what each dialog shows after 20 s,
// and the yw_web.log lines written meanwhile. Read-only: both dialogs are closed without saving.
import fs from 'node:fs';
import { test } from '@playwright/test';

const POLICY = process.env.POLICY ?? 'PAT-REG-CX-POL-STATIC-TP';
const LOG = 'C:/YieldWerxLogs/yw_web.log';

test('PAT policy Copy vs Edit prefill', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  for (const which of ['Copy', 'Edit'] as const) {
    const start = fs.statSync(LOG).size;
    await page.goto('/Policies/Index');
    await page.waitForTimeout(6000);
    const row = page.getByTestId('GetPoliciesGrid').locator('tr.jqgrow').filter({ has: page.locator('td[aria-describedby="GetPoliciesGrid_PolicyName"]').filter({ hasText: new RegExp(`^\\s*${POLICY}\\s*$`) }) });
    const b = row.getByRole('button');
    await (which === 'Edit' ? b.first() : b.nth(1)).click();
    await page.waitForTimeout(20_000);
    const sel = async (id: string): Promise<string> => page.getByTestId(id).filter({ visible: true }).first().evaluate((s) => (s as HTMLSelectElement).selectedOptions[0]?.text ?? '');
    const rules = await page.getByTestId('GetStaticRuleGrid').locator('tr.jqgrow').filter({ visible: true }).allInnerTexts();
    console.log(`${which}: name="${await page.getByTestId('PolicyName').filter({ visible: true }).first().inputValue().catch(() => '?')}" facility=${await sel('Facility')} wc=${await sel('Work_Center')} device=${await sel('Device')} tp=${await sel('Test_Program')} rules=${rules.length} ${JSON.stringify(rules.map((r) => r.replace(/\s+/g, ' ').slice(0, 60)))}`);
    await page.screenshot({ path: `reports/recon/pat-${which.toLowerCase()}-dialog.png` });
    const len = fs.statSync(LOG).size - start;
    const buf = Buffer.alloc(len); const fd = fs.openSync(LOG, 'r'); fs.readSync(fd, buf, 0, len, start); fs.closeSync(fd);
    console.log(`${which} web log:`, buf.toString('utf8').split(/\r?\n/).filter((l) => /ERROR|Exception/.test(l)).slice(0, 6).join(' || ').slice(0, 900) || 'no ERROR/Exception');
    await page.keyboard.press('Escape');
  }
});
