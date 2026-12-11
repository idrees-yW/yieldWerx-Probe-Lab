import { test } from '@playwright/test';
test('edit form bins', async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto('/SBYL/index'); await page.waitForTimeout(5000);
  await page.locator('tr.jqgrow', { hasText: 'SBLSYL-REG-CX-RULE' }).first().locator('td').nth(1).locator('button').first().click();
  const m = page.locator('.modal:has(#Rule_Name)').first();
  await m.waitFor({ state: 'visible' });
  await m.locator('.nav-tabs a', { hasText: 'Parameter' }).first().click();
  await page.waitForTimeout(12000);
  console.log(JSON.stringify(await m.locator('#BinsGrid tr.jqgrow').evaluateAll((rs) => rs.map((r) => ({ bin: r.querySelectorAll('td')[2]?.textContent?.trim(), cb: (r.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked, sel: r.getAttribute('aria-selected'), cls: r.className.includes('highlight') })).filter((x) => ['0', '1', '2'].includes(x.bin ?? '') || x.cb || x.sel === 'true'))));
  await page.screenshot({ path: 'reports/sbl-syl-recon/functions/16-edit-parameter-bins.png', fullPage: true });
  await m.locator('input[value="Cancel"], button:has-text("Cancel")').filter({ visible: true }).first().click().catch(() => page.keyboard.press('Escape'));
});
