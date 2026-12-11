import { type Locator, type Page } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { afterResponse, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

export const DASHBOARD_GRIDS = {
  'Policies not Created/Automated': 'PolicynotfoundGrid',
  'Policies Executed': 'Data_Summary',
  'Wafer Processed List': 'DashboardGrid',
} as const;
export type DashboardGridName = keyof typeof DASHBOARD_GRIDS;

/**
 * PatDashboardPage — Quality & PAT > PAT > PAT Dashboard (/PATDashboard/Index).
 * Three jqGrids (ids above). "Show Inactive Wafers" is `show-inactive-wafer`;
 * toggling it reloads POST /PATDashboard/Dashboard?showInactive=<bool>.
 */
export class PatDashboardPage extends BasePage {
  readonly path = '/PATDashboard/Index';

  constructor(page: Page) {
    super(page);
  }

  override async goto(): Promise<void> {
    await afterResponse(this.page, '/PATDashboard/Dashboard', () => this.page.goto(this.path, { waitUntil: 'domcontentloaded' }));
    await this.waitForReady();
  }

  override async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await waitForAjaxOverlayGone(this.page);
  }

  grid(name: DashboardGridName): JqGrid {
    return new JqGrid(this.page, DASHBOARD_GRIDS[name]);
  }

  get showInactive(): Locator {
    return this.byTestId('show-inactive-wafer');
  }

  async setShowInactive(on: boolean): Promise<void> {
    if ((await this.showInactive.isChecked()) === on) return;
    await afterResponse(this.page, '/PATDashboard/Dashboard', () => this.showInactive.click());
    await waitForAjaxOverlayGone(this.page);
  }

  async filterWaferList(column: string, text: string): Promise<void> {
    const g = this.grid('Wafer Processed List');
    const input = g.filterInput(column);
    await input.fill(text);
    await afterResponse(this.page, '/PATDashboard/Dashboard', () => input.press('Enter')).catch(async () => undefined);
    await waitForAjaxOverlayGone(this.page);
  }

  async showAllRows(name: DashboardGridName): Promise<void> {
    const sel = this.grid(name).rowsPerPage;
    if ((await sel.count()) && (await sel.inputValue()) !== '105') await sel.selectOption('105');
    await waitForAjaxOverlayGone(this.page);
  }
}
