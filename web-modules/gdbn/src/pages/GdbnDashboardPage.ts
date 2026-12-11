import { type Locator } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { BasePage } from './BasePage';

export type DashboardKind = 'GDBN' | 'GDBN-Z';

/** Table caption (as the case names it) -> grid id, per dashboard (recon r3). */
const GRID: Record<DashboardKind, Record<string, string>> = {
  GDBN: { 'Policies not Created/Automated': 'PolicynotfoundGrid', 'Policies Executed': 'Data_Summary', 'Wafer Processed List': 'DashboardGrid' },
  'GDBN-Z': { 'Policies not Created/Automated': 'PolicynotfoundGrid', 'Policies Executed': 'PolicyfoundGrid', 'Wafer Processed List': 'DashboardGrid' },
};

/** Wafer Processed List column header -> jqGrid column name. */
export const WAFER_LIST_COLUMN: Record<string, string> = {
  'Policy Name': 'PolicyName',
  Device: 'Device',
  'Test Program': 'Test_Program',
  'Lot ID': 'Lot_ID',
  'Wafer ID': 'Wafer_ID',
  'Bin Yield': 'Bin_YieldDisplay',
  'PAT Yield': 'DPAT_YieldDisplay',
  'GDBN Yield': 'GdbnYieldDisplay',
  'GDBNZ Yield': 'GdbnzYieldDisplay',
  'Yield Loss/Gain': 'Yield_Loss',
  'Wafer Status': 'Status',
  Description: 'ErrorMessage',
  'Wafer Active Status': 'IsActiveWafer',
};

/**
 * GDBN Dashboard (/GDBNDashboard/Index) and GDBN-Z Dashboard
 * (/GDBNZDashboard/Index): three jqGrids, each captioned "<name> (<total>)",
 * and the "Show Inactive Wafers" checkbox #show-inactive-wafer.
 */
export class GdbnDashboardPage extends BasePage {
  readonly path: string;

  constructor(
    page: ConstructorParameters<typeof BasePage>[0],
    readonly kind: DashboardKind = 'GDBN',
  ) {
    super(page);
    this.path = kind === 'GDBN' ? '/GDBNDashboard/Index' : '/GDBNZDashboard/Index';
  }

  table(caption: string): JqGrid {
    const id = GRID[this.kind][caption];
    if (!id) throw new Error(`Unknown dashboard table "${caption}"`);
    return new JqGrid(this.page, id);
  }

  caption(name: string): Locator {
    return this.page.getByText(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')} \\(\\d+\\)$`)).first();
  }

  /** The "(N)" total in a table's caption. */
  async captionTotal(name: string): Promise<number> {
    const t = (await this.caption(name).textContent()) ?? '';
    return Number(t.match(/\((\d+)\)\s*$/)?.[1] ?? NaN);
  }

  get showInactive(): Locator {
    return this.page.getByTestId('show-inactive-wafer');
  }

  async setShowInactive(on: boolean): Promise<void> {
    if ((await this.showInactive.isChecked()) !== on) {
      await this.showInactive.click();
      await this.table('Wafer Processed List').waitLoaded();
    }
  }

  async filterWaferListToPolicy(policy: string): Promise<void> {
    const list = this.table('Wafer Processed List');
    await list.search('PolicyName', policy);
  }
}
