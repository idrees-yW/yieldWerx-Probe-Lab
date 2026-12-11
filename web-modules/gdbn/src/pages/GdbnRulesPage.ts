import { type Locator } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { BasePage } from './BasePage';

/**
 * GDBN / GDBN-Z Rules (/GDBNRules/index). Grid RulesGrid, Rule_Name column,
 * Edit in RulesGrid_Action, Delete in RulesGrid_Delete. Recon r1: the grid
 * on 4.2.27.22021 has no Version / Modified By / Modified Date columns.
 */
export class GdbnRulesPage extends BasePage {
  readonly path = '/GDBNRules/index';
  readonly grid = new JqGrid(this.page, 'RulesGrid');

  get newRuleButton(): Locator {
    return this.page.getByText('New GDBN / GDBN-Z Rule', { exact: true });
  }

  row(name: string): Locator {
    return this.grid.rowWith('Rule_Name', name);
  }

  async showAll(): Promise<void> {
    await this.grid.waitLoaded();
    await this.grid.setPageSize('105').catch(() => undefined);
  }

  async names(): Promise<string[]> {
    await this.showAll();
    return this.grid.column('Rule_Name');
  }

  async exists(name: string): Promise<boolean> {
    return (await this.names()).includes(name);
  }

  async clickEdit(name: string): Promise<void> {
    await this.grid.cellIn(this.row(name).first(), 'Action').getByRole('button').click();
  }

  async clickDelete(name: string): Promise<void> {
    await this.grid.cellIn(this.row(name).first(), 'Delete').getByRole('button').click();
  }

  /** Cell text of a named row by visible column header (for Version / Modified By / Modified Date). */
  async cellByHeader(name: string, header: string): Promise<string | null> {
    const headers = await this.grid.headers();
    if (!headers.includes(header)) return null;
    return this.row(name)
      .first()
      .evaluate((tr, h) => {
        const table = tr.closest('.ui-jqgrid');
        const ths = [...(table?.querySelectorAll('th') ?? [])].filter((t) => (t as HTMLElement).offsetWidth);
        const idx = ths.findIndex((t) => (t.textContent ?? '').trim() === h);
        const tds = [...tr.querySelectorAll('td')].filter((t) => (t as HTMLElement).offsetWidth);
        return idx >= 0 ? (tds[idx]?.textContent ?? '').trim() : null;
      }, header);
  }
}
