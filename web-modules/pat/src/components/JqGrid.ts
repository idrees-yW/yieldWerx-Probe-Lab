import { type Locator, type Page } from '@playwright/test';

import { pollFor } from '@core/waits';
import { BaseComponent } from './BaseComponent';

/**
 * JqGrid — the jqGrid tables every PAT screen uses. The grid's own <table>
 * carries a stable id (RulesGrid, GetPoliciesGrid, PATRadialZonesGrid,
 * AutmateBusinessRuleGrid, DashboardGrid ...) and its frame is `gbox_<id>`;
 * every cell carries `aria-describedby="<grid>_<column>"`, the column's own
 * stable name. Rows are `tr.jqgrow` — jqGrid's only row hook (the first
 * `<tr>` is an invisible sizing row), a documented raw-CSS exception scoped
 * inside this component.
 */
export class JqGrid extends BaseComponent {
  readonly gridId: string;

  constructor(page: Page, gridId: string) {
    super(page, page.getByTestId(`gbox_${gridId}`));
    this.gridId = gridId;
  }

  get table(): Locator {
    return this.page.getByTestId(this.gridId);
  }

  rows(): Locator {
    return this.table.locator('tr.jqgrow');
  }

  /** A data row whose cell (any column) reads exactly `text`. */
  rowWith(text: string): Locator {
    return this.rows().filter({ has: this.page.getByRole('gridcell', { includeHidden: true, name: text, exact: true }) });
  }

  /** A data row whose given column reads exactly `text`. */
  rowWhere(column: string, text: string): Locator {
    const exact = new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
    return this.rows().filter({ has: this.page.locator(`td[aria-describedby="${this.gridId}_${column}"]`, { hasText: exact }) });
  }

  cellLocator(column: string): Locator {
    return this.page.locator(`td[aria-describedby="${this.gridId}_${column}"]`);
  }

  cell(row: Locator, column: string): Locator {
    return row.locator(`td[aria-describedby="${this.gridId}_${column}"]`);
  }

  async cellText(row: Locator, column: string): Promise<string> {
    return ((await this.cell(row, column).first().textContent()) ?? '').replace(/00a0/g, ' ').trim();
  }

  /** Visible column header captions, left to right. */
  async visibleHeaders(): Promise<string[]> {
    return this.root.getByRole('columnheader', { includeHidden: true }).evaluateAll((ths) =>
      ths
        .filter((th) => (th as HTMLElement).offsetWidth > 0 && getComputedStyle(th).display !== 'none')
        .map((th) => (th as HTMLElement).innerText.trim()),
    );
  }

  /** Visible column ids (`<grid>_<column>`) left to right — independent of caption wording. */
  async visibleColumnIds(): Promise<string[]> {
    return this.root.getByRole('columnheader', { includeHidden: true }).evaluateAll((ths) =>
      ths.filter((th) => (th as HTMLElement).offsetWidth > 0 && getComputedStyle(th).display !== 'none').map((th) => th.id),
    );
  }

  filterInput(column: string): Locator {
    return this.root.getByTestId(`gs_${column}`);
  }

  async rowCount(): Promise<number> {
    return this.rows().count();
  }

  /** Waits until a row with the exact text renders (true) or the timeout passes (false). */
  async hasRow(text: string, timeout = 5_000): Promise<boolean> {
    try {
      await this.rowWith(text).first().waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }

  /** Waits until no row with the exact text is rendered. */
  async waitForRowGone(text: string, timeout = 30_000): Promise<void> {
    await pollFor(async () => ((await this.rowWith(text).count()) === 0 ? true : undefined), {
      timeout,
      message: `row "${text}" to leave grid ${this.gridId}`,
    });
  }

  /** The pager's rows-per-page select (jqGrid gives it only the `ui-pg-selbox` class). */
  get rowsPerPage(): Locator {
    return this.root.locator('select.ui-pg-selbox').first();
  }

  /** Row checkbox of a jqGrid multiselect row (`jqg_<grid>_<rowid>`). */
  rowCheckbox(row: Locator): Locator {
    return row.getByRole('checkbox', { includeHidden: true }).first();
  }
}
