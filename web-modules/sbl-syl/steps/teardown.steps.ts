/**
 * SBL/SYL teardown steps (feature 07): delete every active SBLSYL-REG-* rule through the UI. Delete is a soft delete
 * on 4.2.27.22023 (SBYL_Rules.IsActive = 0, observed 2026-11-26); the global teardown then removes the suite rows
 * from SpcTemplate and SBYL_Rules only (QA owner rule).
 */
import { SblSylGrid } from '@pages/SblSylExtraPages';
import { activeSuiteRules, suiteTemplateIds } from '@core/sblSylData';
import { expect, Then, When } from './fixtures';

When('for each SBLSYL-REG-* rule the user clicks the "Delete" button in the "Delete" column', async ({ rulesPage, scenarioState }) => {
  const rules = activeSuiteRules().map((r) => String(r.Rule_Name));
  expect(rules.length, 'active suite rules to delete').toBeGreaterThan(0);
  const messages: Record<string, string[]> = {};
  for (const r of rules) messages[r] = await rulesPage.delete(r);
  scenarioState.set('deleted', rules);
  scenarioState.set('deleteMessages', messages);
});
Then('the message {string} is displayed', async ({ dialogLog, scenarioState }, msg: string) => {
  const messages = scenarioState.get('deleteMessages') as Record<string, string[]>;
  const missing = Object.entries(messages)
    .filter(([, m]) => !m.some((x) => x.includes(msg)))
    .map(([r]) => r);
  expect(missing, `rules whose delete did not show "${msg}" (native dialogs: ${dialogLog.join(' | ')})`).toEqual([]);
});
Then('the rule no longer appears in the "SBL\\/SYL Rules" window', async ({ page, rulesPage, scenarioState }) => {
  await rulesPage.open();
  for (const r of scenarioState.get('deleted') as string[]) expect(await page.locator('tr.jqgrow', { hasText: r }).count(), r).toBe(0);
});
Then('dbo.SBYL_Rules holds no active row for any SBLSYL-REG-* rule', async () => {
  expect(activeSuiteRules()).toEqual([]);
});
Then('the "Realtime SBL\\/SYL Templates" window, searched for Devices {string} and {string}, lists no SBLSYL-REG-* template', async ({ page, templatePage }, d1: string, d2: string) => {
  await templatePage.open();
  await templatePage.selectDevices([d1, d2]);
  await templatePage.search();
  const ids = suiteTemplateIds();
  expect(await new SblSylGrid(page).rowsWithIds(ids).count()).toBe(0);
});
