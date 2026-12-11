import { type Locator } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { BasePage } from './BasePage';

/**
 * GDBN / GDBN-Z Policies (/Policies/IndexG). Grid GetPoliciesGrid: PolicyName,
 * Type, Device, Test_Program; Edit in _Action, Delete in _Delete. Recon r1: no
 * Version / Modified By / Modified Date columns on 4.2.27.22021.
 */
export class GdbnPoliciesPage extends BasePage {
  readonly path = '/Policies/IndexG';
  readonly grid = new JqGrid(this.page, 'GetPoliciesGrid');

  get newPolicyButton(): Locator {
    return this.page.getByText('New Policy', { exact: true });
  }

  row(name: string): Locator {
    return this.grid.rowWith('PolicyName', name);
  }

  async names(): Promise<string[]> {
    await this.grid.waitLoaded();
    await this.grid.setPageSize('105').catch(() => undefined);
    return this.grid.column('PolicyName');
  }

  async clickEdit(name: string): Promise<void> {
    await this.grid.cellIn(this.row(name).first(), 'Action').getByRole('button').click();
  }

  async clickDelete(name: string): Promise<void> {
    await this.grid.cellIn(this.row(name).first(), 'Delete').getByRole('button').click();
  }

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
