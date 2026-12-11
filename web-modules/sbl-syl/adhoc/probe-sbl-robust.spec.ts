import { test } from '@playwright/test';
test('sbl robust controls', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/SBYL/index');
  await page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
  const m = page.locator('.modal:has(#Rule_Name)').first();
  await m.waitFor({ state: 'visible' });
  await m.locator('.nav-tabs a').filter({ hasText: /^\s*SBL\s*$/ }).first().click();
  const dump = () => m.locator('.tab-pane.active input').evaluateAll((es) => es.filter((e) => (e as HTMLElement).getBoundingClientRect().width > 0).map((e) => { const i = e as HTMLInputElement; return `${i.id}:${i.type}:${i.type === 'radio' || i.type === 'checkbox' ? i.checked : i.value}:${i.disabled ? 'DIS' : 'en'}`; }));
  console.log('BEFORE', JSON.stringify(await dump()));
  await m.locator('#IsSblRobustStatisticsCalculation').check();
  await page.waitForTimeout(1000);
  console.log('ROBUST', JSON.stringify(await dump()));
  await m.locator('#rdUseInitialSBLMean').evaluate((e) => (e as HTMLInputElement).click());
  await page.waitForTimeout(1000);
  console.log('RADIO', JSON.stringify(await dump()));
  await page.screenshot({ path: 'reports/sbl-robust-radio.png' });
  await m.locator('input[value="Cancel"]').filter({ visible: true }).first().click();
});
