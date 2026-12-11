/**
 * Steps shared by every SBL/SYL feature: login check, side-menu navigation, window checks and the generic
 * "the user clicks <button>" step, which acts on whatever window is in front (rule dialog, template or dashboard
 * filters, confirmation prompt).
 */
import { SblSylDashboardExtras, SblSylRuleFormPage } from '@pages/SblSylExtraPages';
import { webLogSize } from '@core/sblSylData';
import { expect, Given, Then, When } from './fixtures';

const MENU: Record<string, string> = {
  'SBL/SYL Rules': '/SBYL/index',
  'SBL/SYL Template': '/Spc/SBLSYLTemplateReport',
  'Realtime SBL/SYL': '/sbyl/RealTimeSpc?isSpc=False',
  'SBL/SYL Dashboard': '/Dashboard/IndexSbyl?isSpc=False',
};
/** window title (page heading) observed on 4.2.27.22023 for each window name the cases use */
const HEADING: Record<string, RegExp> = {
  'SBL/SYL Rules': /SBL\/SYL Rules/,
  'Realtime SBL/SYL Templates': /SBL\/SYL Template/,
  'SBL/SYL Dashboard': /SBL\/SYL Dashboard/,
};

Given('the user is logged in to yieldWerx Web', async ({ page }) => {
  await page.goto('/');
  await expect(page, 'the saved session must not land on the login page').not.toHaveURL(/login/i);
  await expect(page.getByText(/^\s*Version \d+\.\d+/).first()).toBeVisible({ timeout: 60_000 });
});

// "Realtime SBL/SYL" is bound by steps/realtime.steps.ts (main session); this step serves the other three windows.
Given(/^the user opens "(Closed Loop Monitoring)" > "(SBL\/SYL)" > "(SBL\/SYL Rules|SBL\/SYL Template|SBL\/SYL Dashboard)"$/, async ({ page, scenarioState }, top: string, group: string, item: string) => {
  expect(`${top} > ${group}`).toBe('Closed Loop Monitoring > SBL/SYL');
  const url = MENU[item];
  if (!url) throw new Error(`no menu entry "${item}" under Closed Loop Monitoring > SBL/SYL`);
  await page.goto(url);
  await page.waitForLoadState('load');
  await page.waitForTimeout(3000);
  scenarioState.set('window', item);
});

Then(/^the "(Create SBL\/SYL Rule|SBL\/SYL Rules|Realtime SBL\/SYL Templates|SBL\/SYL Dashboard)" window is (?:opened|displayed)$/,async ({ page }, name: string) => {
  if (name === 'Create SBL/SYL Rule') {
    const form = new SblSylRuleFormPage(page);
    await expect(form.dialog()).toBeVisible();
    expect(await form.title()).toContain('Create SBL/SYL Rule');
    return;
  }
  const heading = HEADING[name];
  if (!heading) throw new Error(`no known heading for the "${name}" window`);
  await expect(page.locator('h1, h2, h3, .page-title, .breadcrumb').filter({ hasText: heading }).first()).toBeVisible({ timeout: 60_000 });
});

When(/^the user clicks "(New SBL\/SYL Rule|Save|Cancel|OK|Search|Reset|Hold)"$/, async ({ page, rulesPage, templatePage, dashboardPage, scenarioState }, button: string) => {
  const dialogOpen = await rulesPage.dialog().isVisible().catch(() => false);
  switch (button) {
    case 'New SBL/SYL Rule':
      await page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
      await rulesPage.dialog().waitFor({ state: 'visible', timeout: 30_000 });
      return;
    case 'Save':
      await rulesPage.save();
      return;
    case 'Cancel':
      if (dialogOpen) await rulesPage.cancel();
      else await page.getByRole('button', { name: 'Cancel' }).filter({ visible: true }).first().click();
      return;
    case 'OK': {
      const ok = page.locator('.bootbox, .modal, .ui-dialog').filter({ visible: true }).filter({ hasNot: page.locator('#Rule_Name') }).getByRole('button', { name: /^(OK|Ok|Yes)$/ });
      await ok.first().click();
      await page.waitForTimeout(4000);
      return;
    }
    case 'Search':
      scenarioState.set('webLogOffset', webLogSize());
      if (page.url().includes('IndexSbyl')) await dashboardPage.search();
      else await templatePage.search();
      return;
    case 'Reset':
      await templatePage.reset();
      return;
    case 'Hold':
      await new SblSylDashboardExtras(page).clickAction('Hold');
      return;
    default:
      throw new Error(`the generic click step does not know the button "${button}"`);
  }
});
