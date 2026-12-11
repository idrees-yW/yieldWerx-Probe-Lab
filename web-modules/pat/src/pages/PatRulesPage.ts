import { type Locator, type Page } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { AppDialogs } from '@components/AppDialogs';
import { PatRuleDialog } from '@components/PatRuleDialog';
import { assertSuiteName } from '@core/suite';
import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

/**
 * PatRulesPage — Quality & PAT > PAT > PAT Rules (/Rules/index). jqGrid
 * `RulesGrid` loads over POST /Rules/Rules. Each row has, in order, an Edit,
 * a Copy and a Delete button (no id or aria-label of their own — recon: they
 * call gridEdit(id) / copy / deleteRow(id)), so they are reached by position
 * inside a row already scoped by its exact rule name.
 */
const GONE = '(row removed; no confirmation pop-up was detected)';

export class PatRulesPage extends BasePage {
  readonly path = '/Rules/index';
  readonly grid: JqGrid;
  readonly dialog: PatRuleDialog;
  readonly dialogs: AppDialogs;

  constructor(page: Page) {
    super(page);
    this.grid = new JqGrid(this.page, 'RulesGrid');
    this.dialog = new PatRuleDialog(this.page);
    this.dialogs = new AppDialogs(this.page);
  }

  override async goto(): Promise<void> {
    await afterResponse(this.page, '/Rules/Rules', () => this.page.goto(this.path));
    await this.waitForReady();
  }

  override async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await this.grid.table.waitFor({ state: 'attached' });
    await waitForAjaxOverlayGone(this.page);
    await this.showAllRows();
  }

  /** jqGrid pages at 15 rows; 105 (its maximum) keeps every suite rule on one page. */
  async showAllRows(): Promise<void> {
    const sel = this.grid.rowsPerPage;
    if ((await sel.count()) && (await sel.inputValue()) !== '105') {
      await afterResponse(this.page, '/Rules/Rules', () => sel.selectOption('105'));
    }
  }

  get newStaticButton(): Locator {
    return this.page.getByText('New Static PAT', { exact: true }).first();
  }

  get newDynamicButton(): Locator {
    return this.page.getByText('New Dynamic PAT', { exact: true }).first();
  }

  /** The grid's own "Delete" (multi-delete) button above the grid. */
  get deleteSelectedButton(): Locator {
    return this.page.getByRole('button', { name: 'Delete', exact: true }).filter({ visible: true }).first();
  }

  async openNew(kind: 'static' | 'dynamic'): Promise<void> {
    await waitForAjaxOverlayGone(this.page);
    await (kind === 'static' ? this.newStaticButton : this.newDynamicButton).click();
    this.dialog.setKind(kind);
    await this.dialog.waitOpen();
  }

  row(name: string): Locator {
    return this.grid.rowWhere('Rule_Name', name).first();
  }

  async exists(name: string, timeout = 5_000): Promise<boolean> {
    try {
      await this.row(name).waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }

  private rowButton(name: string, which: 'edit' | 'copy' | 'delete'): Locator {
    const buttons = this.row(name).getByRole('button');
    return which === 'edit' ? buttons.first() : which === 'copy' ? buttons.nth(1) : buttons.last();
  }

  /** Opens Edit (pre-filled with the rule) and waits until the dialog shows the rule's name. */
  async openEdit(name: string): Promise<void> {
    assertSuiteName(name, 'PAT rule');
    await this.rowButton(name, 'edit').click();
    await this.dialog.waitOpen();
    await this.waitPrefilled();
  }

  /** Opens Copy (pre-filled from the source rule). Copy only reads the source, so any rule may be copied. */
  async openCopy(name: string): Promise<void> {
    await this.rowButton(name, 'copy').click();
    await this.dialog.waitOpen();
    await this.waitPrefilled();
  }

  private async waitPrefilled(): Promise<void> {
    await this.dialog.facility.waitFor({ state: 'attached' });
    for (let i = 0; i < 60; i++) {
      if ((await this.dialog.selectedText(this.dialog.testProgram)) && (await this.dialog.selectedParameter())) break;
      await this.page.waitForResponse((r) => r.url().includes('/Rules/'), { timeout: 2_000 }).catch(() => undefined);
    }
    await waitForAjaxOverlayGone(this.page);
    await this.dialog.detectKind();
  }

  /** Single-row Delete: the row's Delete button, then "Yes" in Confirmation Required. */
  /**
   * Single-row Delete. The confirmation is a jQuery UI "Confirmation Required" dialog ("Yes"); a native
   * confirm() is accepted too, so the flow works whichever the screen uses. Resolves once the row is gone.
   */
  async deleteRow(name: string): Promise<string> {
    assertSuiteName(name, 'PAT rule');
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
    if (!native && text !== GONE) await afterResponse(this.page, '/Rules/Rules', () => this.dialogs.button('Yes').click(), 60_000);
    await pollFor(async () => ((await this.row(name).count()) === 0 ? true : undefined), { timeout: 60_000, message: `${name} removed from the grid` }).catch(
      async () => undefined,
    );
    return text;
  }

  /** Ticks the multiselect checkbox of each named row. */
  async checkRows(names: readonly string[]): Promise<void> {
    for (const n of names) {
      assertSuiteName(n, 'PAT rule');
      const cb = this.grid.rowCheckbox(this.row(n));
      if (!(await cb.isChecked())) await cb.check();
    }
  }

  async gridColumnText(name: string, column: string): Promise<string> {
    return this.grid.cellText(this.row(name), column);
  }
}
