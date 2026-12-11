/**
 * Steps shared by every PAT feature: login, menu navigation, recorded DB
 * counts, and the generic `the user clicks / checks / unchecks "<caption>"`
 * steps, which dispatch on the screen the scenario is on.
 */
import { credentialsFor } from '@core/config';
import { count } from '@core/db';
import { pollFor } from '@core/waits';
import { expect, Given, Then, When } from './fixtures';
import { need } from './support';

Given('the user is logged in to yieldWerx Web', async ({ page, loginPage, config }) => {
  await page.goto('/');
  if (new URL(page.url()).pathname.toLowerCase().startsWith('/account/login')) {
    await loginPage.signIn(credentialsFor(config, 'qa'));
  }
  await expect(page).not.toHaveURL(/\/Account\/Login/i);
});

When('the user opens {string} > {string} > {string}', async ({ sideMenu, rulesPage, policiesPage, zonesPage, manualPatPage, automatePage, dashboardPage }, section: string, group: string, item: string) => {
  await sideMenu.open(section, group, item);
  const ready: Record<string, () => Promise<void>> = {
    'PAT Rules': () => rulesPage.waitForReady(),
    'PAT Policies': () => policiesPage.waitForReady(),
    'PAT Radial Zones': () => zonesPage.waitForReady(),
    'Manual PAT': () => manualPatPage.waitForReady(),
    'Automate Business Rules': () => automatePage.waitForReady(),
    'PAT Dashboard': () => dashboardPage.waitForReady(),
  };
  await ready[item]?.();
});

// ---------------------------------------------------------------- recorded counts

const TABLES = {
  PAT_RulesDetails: 'from PAT_RulesDetails',
  PAT_Radial_Zones: 'from PAT_Radial_Zones',
  PAT_Policies: 'from PAT_Policies',
  PAT_AutomateBusinessRules: 'from PAT_AutomateBusinessRules',
} as const;

Given(/^the count of (PAT_RulesDetails|PAT_Radial_Zones|PAT_Policies|PAT_AutomateBusinessRules) rows is recorded$/, async ({ scenarioState }, table: keyof typeof TABLES) => {
  scenarioState.set(`count:${table}`, count(TABLES[table]));
});

Then(/^the count of (PAT_RulesDetails|PAT_Radial_Zones|PAT_Policies|PAT_AutomateBusinessRules) rows is unchanged$/, async ({ scenarioState }, table: keyof typeof TABLES) => {
  const before = need<number>(scenarioState, `count:${table}`);
  expect(count(TABLES[table]), `${table} row count`).toBe(before);
});

Given(/^the count of WAFER rows with Probing_Sequence (-?\d+) is recorded$/, async ({ scenarioState }, ps: string) => {
  scenarioState.set(`count:WAFER:${ps}`, count(`from WAFER where Probing_Sequence=${Number(ps)}`));
  scenarioState.set('recordedAt', new Date());
});

Then(/^the count of WAFER rows with Probing_Sequence (-?\d+) is unchanged$/, async ({ scenarioState }, ps: string) => {
  const before = need<number>(scenarioState, `count:WAFER:${ps}`);
  expect(count(`from WAFER where Probing_Sequence=${Number(ps)}`), `WAFER rows with Probing_Sequence ${ps}`).toBe(before);
});

// ---------------------------------------------------------------- generic clicks

When('the user clicks {string}', async ({ page, rulesPage, policiesPage, zonesPage, resultPage, automatePage, scenarioState }, caption: string) => {
  const path = new URL(page.url()).pathname.toLowerCase();
  switch (caption) {
    case 'New Static PAT':
      return rulesPage.openNew('static');
    case 'New Dynamic PAT':
      return rulesPage.openNew('dynamic');
    case 'New Policy':
      return policiesPage.openNew();
    case 'New PAT Radial Zone':
      return zonesPage.openNew();
    case 'Create Automate Business Policy Rule':
      return automatePage.openCreate();
    case 'Apply':
      return zonesPage.apply();
    case 'Clear Filter':
      await zonesPage.clearFilterButton.click();
      await pollFor(async () => ((await zonesPage.grid.filterInput('zoneName').inputValue()) === '' ? true : undefined), {
        timeout: 15_000,
        message: 'filters cleared',
      }).catch(() => undefined);
      return zonesPage.waitForReady();
    case 'EXECUTE':
      return resultPage.execute();
    case 'Down Grade / Scrape Die':
      await resultPage.downGradeButton.click();
      return;
    case 'Export': {
      await expect(resultPage.exportButton, '"Export" button on the Manual PAT result page').toHaveCount(1);
      const downloads: string[] = [];
      page.on('download', (d) => downloads.push(d.suggestedFilename()));
      await resultPage.exportButton.click();
      await pollFor(async () => (downloads.length ? true : undefined), { timeout: 60_000, message: 'chart downloads' });
      scenarioState.set('downloads', downloads);
      return;
    }
    case 'Save':
      if (path.startsWith('/rules')) {
        await rulesPage.dialog.saveButton.click();
        // Saving a dynamic rule was observed to take over a minute before the dialog closes.
        const closed = await rulesPage.dialog.waitClosed(90_000);
        if (!closed) {
          throw new Error(`Create PAT Rule did not close after Save; app refused with: ${await rulesPage.dialog.refusalSummary()}`);
        }
        await rulesPage.waitForReady();
        return;
      }
      if (path.startsWith('/policies')) {
        await policiesPage.dialog.saveButton.click();
        const closed = await policiesPage.dialog.waitClosed(90_000);
        if (!closed) throw new Error(`Create Policy did not close after Save: ${await policiesPage.dialogs.visibleToastTexts()}`);
        await policiesPage.waitForReady();
        return;
      }
      if (path.startsWith('/pat/patradialzones')) {
        scenarioState.set('zoneInfo', await zonesPage.saveAndReadInfo());
        return;
      }
      if (path.startsWith('/automatebusinessrules')) {
        const toast = await automatePage.save();
        scenarioState.set('toast', toast);
        expect(toast, 'Create Automate Business Policy Rule save toast').toMatch(/success/i);
        return;
      }
      throw new Error(`No "Save" handler for ${path}`);
    case 'Yes':
    case 'No':
    case 'Cancel':
      if (path.startsWith('/pat/patradialzones')) {
        await zonesPage.dialogs.button(caption).click();
        if (caption === 'Yes') {
          const info = zonesPage.dialogs.dialog(/Information/);
          await info.waitFor({ state: 'visible', timeout: 30_000 });
          scenarioState.set('zoneInfo', ((await info.textContent()) ?? '').replace(/\s+/g, ' ').trim());
        }
        return;
      }
      if (path.startsWith('/automatebusinessrules')) {
        const handler = scenarioState.get('onConfirm') as ((c: string) => Promise<void>) | undefined;
        if (!handler) throw new Error(`"${caption}" clicked with no pending Automate Business Rules confirmation`);
        return handler(caption);
      }
      throw new Error(`No "${caption}" handler for ${path}`);
    default:
      throw new Error(`No handler for clicking "${caption}" on ${path}`);
  }
});
