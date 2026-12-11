/**
 * Steps shared by every feature: login, menu navigation, generic messages.
 */
import { menuName } from '@pages/BasePage';
import { Given, Then, When, expect } from './fixtures';

Given('the user is logged in to yieldWerx Web', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('domcontentloaded');
  expect(new URL(page.url()).pathname.startsWith('/Account/Login'), 'the saved session must still be valid').toBe(false);
  await expect(page.getByRole('link', { name: menuName('GDBN / GDBN-Z') })).toBeVisible();
});

/** Menu item -> the route it must land on (left menu hrefs, recon ab-01). */
const ROUTE: Record<string, RegExp> = {
  'GDBN Dashboard': /\/GDBNDashboard\/Index/i,
  'GDBN-Z Dashboard': /\/GDBNZDashboard\/Index/i,
  'GDBN / GDBN-Z Bin Colors': /\/GDBN\/UpdateBinColors/i,
  'GDBN Filters': /\/GDBN\/AddFilters/i,
  'GDBN / GDBN-Z Rules': /\/GDBNRules\/index/i,
  'GDBN / GDBN-Z Policies': /\/Policies\/IndexG/i,
  'Manual GDBN / GDBN-Z': /\/GDBN\/ManualGDBNSelection/i,
  'Automate Business Rules': /\/AutomateBusinessRules\/GDBNAutomate/i,
};

Given('the user opens {string} under the {string} menu', async ({ binColorsPage, page }, item: string, group: string) => {
  await binColorsPage.openFromMenu(group, item);
  const route = ROUTE[item];
  expect(route, `no route known for menu item "${item}"`).toBeDefined();
  await expect(page).toHaveURL(route as RegExp);
});

When('the user clicks {string} on the {string} popup', async ({ confirmationPopup }, button: string, title: string) => {
  expect(title).toBe('Confirmation Required');
  await expect(confirmationPopup.root).toBeVisible({ timeout: 30_000 });
  const choice = button as 'Yes' | 'No' | 'Cancel';
  // Yes / No on an automate (tick) popup start processing; on un-automate / delete they do not.
  const isAutomate = /historical/i.test(await confirmationPopup.text());
  await confirmationPopup.choose(choice, isAutomate && choice !== 'Cancel');
});

Then('a success message is shown', async ({ notifications, dialogLog }) => {
  await expect
    .poll(async () => [...(await notifications.texts()), ...dialogLog].join(' | '), { timeout: 120_000, message: 'a success message' })
    .toMatch(/success/i);
});
