import { type Locator, type Page } from '@playwright/test';

import { AppDialogs } from '@components/AppDialogs';
import { linkWithText } from '@components/BaseComponent';
import { JqGrid } from '@components/JqGrid';
import { assertSuiteName } from '@core/suite';
import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

export type ConfirmChoice = 'Yes' | 'No' | 'Cancel';

/**
 * AutomateBusinessRulesPage — Quality & PAT > PAT > Automate Business Rules
 * (/AutomateBusinessRules/Index?IsGDBN=False). jqGrid
 * `AutmateBusinessRuleGrid` (app's spelling) over
 * /AutomateBusinessRules/GetAutomatedPolicies. A row's leading checkbox is
 * the automate / un-automate toggle (recon: ticking it opens "Confirmation
 * Required — Are you sure you want to automate this policy?" with Yes / No /
 * Cancel). The hidden `AutomatedStatus` column carries Active / InActive.
 *
 * "Create Automate Business Policy Rule" opens `#created-rule` with Facility,
 * WorkCenter, DeviceName, TestProgram and the single-select `PoliciesGrid`,
 * which pre-selects its FIRST row as soon as it loads (recon 2026-11-13).
 * Save posts /PAT/SaveAutomatedPolicy.
 *
 * WAFER SAFETY: confirming "Yes" or "No" in the automate pop-up starts the PAT
 * service on historical / new data, which creates wafers. Those calls are
 * implemented (TC-PAT-REG-033/036/040...) but must only run in a
 * wafer-creating run (see README).
 */
export class AutomateBusinessRulesPage extends BasePage {
  readonly path = '/AutomateBusinessRules/Index?IsGDBN=False';
  readonly grid: JqGrid;
  readonly policies: JqGrid;
  readonly dialogs: AppDialogs;

  constructor(page: Page) {
    super(page);
    this.grid = new JqGrid(page, 'AutmateBusinessRuleGrid');
    this.policies = new JqGrid(page, 'PoliciesGrid');
    this.dialogs = new AppDialogs(page);
  }

  override async goto(): Promise<void> {
    await afterResponse(this.page, '/AutomateBusinessRules/GetAutomatedPolicies', () => this.page.goto(this.path));
    await this.waitForReady();
  }

  override async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await this.grid.table.waitFor({ state: 'attached' });
    await waitForAjaxOverlayGone(this.page);
  }

  async reload(): Promise<void> {
    await this.goto();
  }

  // ---- create dialog
  get createButton(): Locator {
    return this.page.getByText('Create Automate Business Policy Rule', { exact: true }).first();
  }
  get dialog(): Locator {
    return this.page.getByTestId('created-rule').filter({ visible: true }).last();
  }
  get facility(): Locator {
    return this.dialog.getByTestId('Facility');
  }
  get workCenter(): Locator {
    return this.dialog.getByTestId('WorkCenter');
  }
  get device(): Locator {
    return this.dialog.getByTestId('DeviceName');
  }
  get testProgram(): Locator {
    return this.dialog.getByTestId('TestProgram');
  }
  get errorEmails(): Locator {
    return this.dialog.getByTestId('FailureEmail');
  }
  get successEmails(): Locator {
    return this.dialog.getByTestId('SuccessEmail');
  }
  get saveButton(): Locator {
    return this.dialog.getByTestId('btn-save-automate-policy');
  }
  get cancelButton(): Locator {
    return this.dialog.getByTestId('btn-cancel');
  }
  dialogTab(name: 'Policy Selection' | 'E-mail Notifications'): Locator {
    return linkWithText(this.dialog, name).or(this.dialog.getByText(name, { exact: true })).first();
  }

  async openCreate(): Promise<void> {
    await waitForAjaxOverlayGone(this.page);
    await afterResponse(this.page, '/Policies/GetPolicies', () => this.createButton.click(), 30_000);
    await this.facility.waitFor({ state: 'visible', timeout: 20_000 });
    await waitForAjaxOverlayGone(this.page);
  }

  async selectedText(select: Locator): Promise<string> {
    return select.evaluate((s) => {
      const el = s as HTMLSelectElement;
      return el.selectedIndex >= 0 ? (el.options[el.selectedIndex]?.text ?? '').trim() : '';
    });
  }

  /** Selecting a Facility cascades Work Center / Device / Test Program and reloads the policies grid. */
  async selectFacility(facility: string): Promise<void> {
    await afterResponse(this.page, '/Policies/GetPolicies', () => this.facility.selectOption({ label: facility }), 60_000);
    await waitForAjaxOverlayGone(this.page);
  }

  async selectTestProgram(testProgram: string): Promise<void> {
    if ((await this.selectedText(this.testProgram)) === testProgram) return;
    await afterResponse(
      this.page,
      new RegExp(`/Policies/GetPolicies.*testProgram=${encodeURIComponent(testProgram)}`),
      () => this.testProgram.selectOption({ label: testProgram }),
      60_000,
    );
    await waitForAjaxOverlayGone(this.page);
  }

  policyRow(name: string): Locator {
    return this.policies.rowWith(name).first();
  }

  /** Names of the policies grid rows that are currently selected (highlighted). */
  async selectedPolicies(): Promise<string[]> {
    return this.policies
      .rows()
      .and(this.page.locator('[aria-selected="true"]'))
      .evaluateAll((rs) => rs.map((r) => (r as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
  }

  async selectPolicy(name: string): Promise<void> {
    assertSuiteName(name, 'PAT policy');
    const row = this.policyRow(name);
    await row.waitFor({ state: 'visible', timeout: 30_000 });
    await row.click();
    await pollFor(async () => ((await row.getAttribute('aria-selected')) === 'true' ? true : undefined), { timeout: 5_000, message: `policy ${name} selected` });
  }

  /** Save; returns the growl toast text shown. */
  async save(): Promise<string> {
    await this.saveButton.click();
    return this.dialogs.waitForToast(/success|error/i, 20_000);
  }

  async cancelCreate(): Promise<void> {
    await this.cancelButton.click();
    await this.dialog.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
  }

  // ---- grid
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

  automateCheckbox(name: string): Locator {
    return this.grid.rowCheckbox(this.row(name));
  }

  async isTicked(name: string): Promise<boolean> {
    return this.automateCheckbox(name).isChecked();
  }

  async automatedStatusCell(name: string): Promise<string> {
    return this.grid.cellText(this.row(name), 'AutomatedStatus');
  }

  /** Ticks or unticks the automate toggle; resolves once the Confirmation Required pop-up is shown. */
  async toggle(name: string): Promise<Locator> {
    assertSuiteName(name, 'automation entry');
    await this.automateCheckbox(name).click();
    const confirm = this.dialogs.dialog(/Confirmation Required|Are you sure/i);
    await confirm.waitFor({ state: 'visible', timeout: 15_000 });
    return confirm;
  }

  /**
   * Presses a confirmation button. "Yes"/"No" on the AUTOMATE pop-up start
   * the PAT service (wafer-creating); on the UN-AUTOMATE pop-up "Yes" turns
   * automation off and "No" keeps it. The caller owns that distinction.
   */
  async confirm(choice: ConfirmChoice): Promise<void> {
    const btn = this.dialogs.button(choice);
    await pollFor(async () => ((await btn.getAttribute('class'))?.includes('ui-state-disabled') ? undefined : true), {
      timeout: 30_000,
      message: `"${choice}" enabled`,
    }).catch(() => undefined);
    await btn.click();
  }

  /**
   * Turns automation OFF for a suite entry if (and only if) it is automated.
   * Guard: if the pop-up that opens is the AUTOMATE one (it mentions
   * historical wafers), it is cancelled and an error is thrown — answering it
   * would start the PAT service.
   */
  async unautomateIfAutomated(name: string): Promise<boolean> {
    if ((await this.automatedStatusCell(name)) !== 'Active' && !(await this.isTicked(name))) return false;
    const dlg = await this.toggle(name);
    const text = ((await dlg.textContent()) ?? '').replace(/\s+/g, ' ');
    if (/historical/i.test(text) || !/un-?automate/i.test(text)) {
      await this.confirm('Cancel').catch(async () => this.confirm('No'));
      throw new Error(`Expected the un-automate pop-up for "${name}" but got: ${text}`);
    }
    await afterResponse(this.page, '/AutomateBusinessRules/GetAutomatedPolicies', () => this.confirm('Yes'), 30_000).catch(
      async () => undefined,
    );
    await waitForAjaxOverlayGone(this.page);
    return true;
  }

  /** Deletes a suite automation entry: row Delete, then "Yes" on the delete confirmation. */
  async deleteEntry(name: string): Promise<string> {
    const dlg = await this.clickDelete(name);
    const text = ((await dlg.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    if (/historical|automate this policy/i.test(text)) {
      await this.confirm('Cancel').catch(async () => this.confirm('No'));
      throw new Error(`Unexpected pop-up on delete of "${name}": ${text}`);
    }
    await afterResponse(this.page, '/AutomateBusinessRules/GetAutomatedPolicies', () => this.confirm('Yes'), 30_000).catch(
      async () => undefined,
    );
    await waitForAjaxOverlayGone(this.page);
    return text;
  }

  rowDeleteButton(name: string): Locator {
    return this.row(name).getByRole('button').last();
  }

  async clickDelete(name: string): Promise<Locator> {
    assertSuiteName(name, 'automation entry');
    await this.rowDeleteButton(name).click();
    const confirm = this.dialogs.dialog(/Confirmation Required|Are you sure/i);
    await confirm.waitFor({ state: 'visible', timeout: 15_000 });
    return confirm;
  }

  async suiteEntries(): Promise<string[]> {
    const names = await this.grid.cellLocator('PolicyName').evaluateAll((tds) => tds.map((t) => (t.textContent ?? '').trim()));
    return names.filter((n) => n.startsWith('PAT-REG-'));
  }
}
