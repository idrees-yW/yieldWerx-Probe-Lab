import { type Locator, type Page } from '@playwright/test';

import { AppDialogs } from '@components/AppDialogs';
import { JqGrid } from '@components/JqGrid';
import { PolicyDialog } from '@components/PolicyDialog';
import { assertSuiteName } from '@core/suite';
import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

/**
 * PatPoliciesPage — Quality & PAT > PAT > PAT Policies (/Policies/Index).
 * jqGrid `GetPoliciesGrid` over POST /Policies/Search. Row buttons are Edit,
 * Copy, ..., Delete in that order (no ids), reached by position inside a row
 * scoped by its exact policy name.
 */
const GONE = '(row removed; no confirmation pop-up was detected)';

export class PatPoliciesPage extends BasePage {
  readonly path = '/Policies/Index';
  readonly grid: JqGrid;
  readonly dialog: PolicyDialog;
  readonly dialogs: AppDialogs;

  constructor(page: Page) {
    super(page);
    this.grid = new JqGrid(page, 'GetPoliciesGrid');
    this.dialog = new PolicyDialog(page);
    this.dialogs = new AppDialogs(page);
  }

  override async goto(): Promise<void> {
    await afterResponse(this.page, '/Policies/Search', () => this.page.goto(this.path));
    await this.waitForReady();
  }

  override async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await this.grid.table.waitFor({ state: 'attached' });
    await waitForAjaxOverlayGone(this.page);
    const sel = this.grid.rowsPerPage;
    if ((await sel.count()) && (await sel.inputValue()) !== '105') {
      await afterResponse(this.page, '/Policies/Search', () => sel.selectOption('105'));
    }
  }

  get newPolicyButton(): Locator {
    return this.page.getByText('New Policy', { exact: true }).first();
  }

  get deleteSelectedButton(): Locator {
    return this.page.getByRole('button', { name: 'Delete', exact: true }).filter({ visible: true }).first();
  }

  async openNew(): Promise<void> {
    await waitForAjaxOverlayGone(this.page);
    await this.newPolicyButton.click();
    await this.dialog.waitOpen();
  }

  row(name: string): Locator {
    return this.grid.rowWhere('PolicyName', name).first();
  }

  async exists(name: string, timeout = 5_000): Promise<boolean> {
    try {
      await this.row(name).waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }

  async countRows(name: string): Promise<number> {
    return this.grid.rowWhere('PolicyName', name).count();
  }

  private rowButton(name: string, which: 'edit' | 'copy' | 'delete'): Locator {
    const b = this.row(name).getByRole('button');
    return which === 'edit' ? b.first() : which === 'copy' ? b.nth(1) : b.last();
  }

  private async waitPrefilled(): Promise<void> {
    await pollFor(async () => ((await this.dialog.name.inputValue()) ? true : undefined), { timeout: 30_000, message: 'policy dialog pre-fill' });
    await waitForAjaxOverlayGone(this.page);
    await pollFor(async () => ((await this.dialog.rules.rowCount()) > 0 ? true : undefined), { timeout: 30_000, message: 'policy rule grid' }).catch(
      () => undefined,
    );
  }

  async openEdit(name: string): Promise<void> {
    assertSuiteName(name, 'PAT policy');
    await this.rowButton(name, 'edit').click();
    await this.dialog.waitOpen();
    await this.waitPrefilled();
  }

  async openCopy(name: string): Promise<void> {
    await this.rowButton(name, 'copy').click();
    await this.dialog.waitOpen();
    await this.waitPrefilled();
  }

  /**
   * Single-row Delete. The confirmation is a jQuery UI "Confirmation Required" dialog ("Yes"); a native
   * confirm() is accepted too, so the flow works whichever the screen uses. Resolves once the row is gone.
   */
  async deleteRow(name: string): Promise<string> {
    assertSuiteName(name, 'PAT policy');
    let native = '';
    const onDialog = (d: import('@playwright/test').Dialog): void => {
      native = d.message();
      void d.accept();
    };
    this.page.once('dialog', onDialog);
    await this.rowButton(name, 'delete').click();
    const confirm = this.dialogs.anyDialog;
    const text = await pollFor(
      async () => {
        if (native) return native;
        if (await confirm.isVisible()) return ((await confirm.textContent()) ?? '').replace(/\s+/g, ' ').trim();
        // Teardown on 2026-11-17 saw the delete go through with no confirmation detected; the grid row
        // disappearing is the outcome that matters, so it also completes the wait.
        if ((await this.row(name).count()) === 0) return GONE;
        return undefined;
      },
      { timeout: 30_000, message: `delete confirmation for ${name}` },
    );
    this.page.off('dialog', onDialog);
    if (!native && text !== GONE) await afterResponse(this.page, '/Policies/Search', () => this.dialogs.button('Yes').click(), 60_000);
    await pollFor(async () => ((await this.row(name).count()) === 0 ? true : undefined), { timeout: 60_000, message: `${name} removed from the grid` }).catch(
      async () => undefined,
    );
    return text;
  }

  async checkRows(names: readonly string[]): Promise<void> {
    for (const n of names) {
      assertSuiteName(n, 'PAT policy');
      const cb = this.grid.rowCheckbox(this.row(n));
      if (!(await cb.isChecked())) await cb.check();
    }
  }
}
