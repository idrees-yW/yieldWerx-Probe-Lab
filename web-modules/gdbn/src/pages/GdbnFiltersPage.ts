import { type Locator } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { BasePage } from './BasePage';

/**
 * GDBN Filters (/GDBN/AddFilters). Grid GetGDBNFilterGrid: columns Name,
 * Filter_Type, Rows, Columns, Data; per-row Edit (button.grid-edit) and
 * Delete (button.griddelete). "New GDBN Filter" is a text tile.
 */
export class GdbnFiltersPage extends BasePage {
  readonly path = '/GDBN/AddFilters';
  readonly grid = new JqGrid(this.page, 'GetGDBNFilterGrid');

  get newFilterButton(): Locator {
    return this.page.getByText('New GDBN Filter', { exact: true });
  }

  row(name: string): Locator {
    return this.grid.rowWith('Name', name);
  }

  async names(): Promise<string[]> {
    await this.grid.waitLoaded();
    return this.grid.column('Name');
  }

  async typeOf(name: string): Promise<string> {
    return ((await this.grid.cellIn(this.row(name).first(), 'Filter_Type').textContent()) ?? '').trim();
  }

  async clickEdit(name: string): Promise<void> {
    await this.row(name).first().getByRole('button').first().click();
  }

  async clickDelete(name: string): Promise<void> {
    await this.grid.cellIn(this.row(name).first(), 'Delete').getByRole('button').click();
  }
}
