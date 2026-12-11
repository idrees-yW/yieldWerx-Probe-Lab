import { type Locator, type Page } from '@playwright/test';

import { waitForAjaxOverlayGone } from '@core/waits';
import { BaseComponent } from './BaseComponent';

/**
 * A jqGrid table (every list in this app). Root is the grid's wrapper
 * `gbox_<id>`; data cells carry aria-describedby="<id>_<column>", which is the
 * stable, order-independent way to read a column. The filter toolbar inputs
 * are `gs_<column>`, scoped to this grid because several grids on one page
 * reuse the same toolbar ids.
 */
export class JqGrid extends BaseComponent {
  constructor(
    page: Page,
    readonly gridId: string,
  ) {
    super(page, page.getByTestId(`gbox_${gridId}`));
  }

  get table(): Locator {
    return this.byTestId(this.gridId);
  }

  /** Data rows (jqGrid's hidden sizing row has no gridcell content and class jqgfirstrow). */
  get rows(): Locator {
    return this.table.locator('tr.jqgrow');
  }

  rowWith(column: string, value: string): Locator {
    return this.rows.filter({ has: this.cellLocator(column).getByText(value, { exact: true }) });
  }

  cellLocator(column: string): Locator {
    return this.page.locator(`td[aria-describedby="${this.gridId}_${column}"]`);
  }

  cellIn(row: Locator, column: string): Locator {
    return row.locator(`td[aria-describedby="${this.gridId}_${column}"]`);
  }

  async column(column: string): Promise<string[]> {
    return (await this.table.locator(`td[aria-describedby="${this.gridId}_${column}"]`).allInnerTexts()).map((t) => t.trim());
  }

  async headers(): Promise<string[]> {
    return (await this.root.locator('th').filter({ visible: true }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  /** Reads every row as { column: text } for the given columns. */
  async read(columns: string[]): Promise<Record<string, string>[]> {
    const n = await this.rows.count();
    const out: Record<string, string>[] = [];
    for (let i = 0; i < n; i++) {
      const row = this.rows.nth(i);
      const rec: Record<string, string> = {};
      for (const c of columns) rec[c] = ((await this.cellIn(row, c).first().textContent()) ?? '').replace(/\u00a0/g, ' ').trim();
      out.push(rec);
    }
    return out;
  }

  async setPageSize(size: string): Promise<void> {
    await this.root.locator('select.ui-pg-selbox').first().selectOption(size);
    await this.waitLoaded();
  }

  async pageSizeOptions(): Promise<string[]> {
    return this.root.locator('select.ui-pg-selbox').first().evaluate((s: HTMLSelectElement) => [...s.options].map((o) => o.text.trim()));
  }

  /** "View 1 - 15 of 730" → 730; empty grid → 0. */
  async total(): Promise<number> {
    const text = (await this.root.locator('.ui-paging-info').first().textContent().catch(() => '')) ?? '';
    const m = text.match(/of\s+([\d,]+)/);
    return m ? Number((m[1] as string).replace(/,/g, '')) : 0;
  }

  async search(column: string, value: string): Promise<void> {
    const input = this.root.getByTestId(`gs_${column}`);
    await input.fill(value);
    await input.press('Enter');
    await this.waitLoaded();
  }

  async waitLoaded(): Promise<void> {
    await this.byTestId(`load_${this.gridId}`).waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => undefined);
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }
}
