import { type Locator, type Page } from '@playwright/test';

import { waitForAjaxOverlayGone } from '@core/waits';
import { BaseComponent } from './BaseComponent';

/**
 * "Create Automate Business Policy Rule" dialog (#created-rule) on Automate
 * Business Rules (/AutomateBusinessRules/GDBNAutomate). Recon r3 / ab-03:
 * list boxes Facility, WorkCenter, DeviceName, TestProgram; policies jqGrid
 * #PoliciesGrid; "Run on Post PAT Wafers" is checkbox #IsPatRequired inside
 * #div-post-pat-wafer; Save #btn-save-automate-policy, Cancel #btn-cancel.
 * E-mail Notifications tab: textareas #FailureEmail (Error) / #SuccessEmail.
 */
export class AutomatePolicyDialog extends BaseComponent {
  constructor(page: Page) {
    super(page, page.getByTestId('created-rule'));
  }

  async waitOpen(): Promise<void> {
    await this.byTestId('btn-save-automate-policy').waitFor({ state: 'visible', timeout: 30_000 });
  }

  async isOpen(): Promise<boolean> {
    return this.byTestId('btn-save-automate-policy').isVisible();
  }

  tab(name: 'Policy Selection' | 'E-mail Notifications'): Locator {
    return this.root.locator('a[data-toggle="tab"]').filter({ hasText: name });
  }

  get selectionTable(): Locator {
    return this.byTestId('table-parameter');
  }

  async selectionColumnHeaders(): Promise<string[]> {
    // first header row only — the Policies cell hosts a nested jqGrid with its own Name / Type headers
    return (await this.selectionTable.locator('tr').first().locator('th').allInnerTexts()).map((t) => t.replace(/\(\d+\)/, '').replace(/\s+/g, ' ').trim());
  }

  get postPat(): Locator {
    return this.byTestId('IsPatRequired');
  }

  get postPatBlock(): Locator {
    return this.byTestId('div-post-pat-wafer');
  }

  get saveButton(): Locator {
    return this.byTestId('btn-save-automate-policy');
  }

  get cancelButton(): Locator {
    return this.byTestId('btn-cancel');
  }

  get errorEmails(): Locator {
    return this.byTestId('FailureEmail');
  }

  get successEmails(): Locator {
    return this.byTestId('SuccessEmail');
  }

  async emailTabText(): Promise<string> {
    return (await this.byTestId('misc').innerText()).replace(/\s+/g, ' ').trim();
  }

  private async pick(id: string, label: string): Promise<void> {
    const s = this.byTestId(id);
    await s.locator('option', { hasText: label }).first().waitFor({ state: 'attached', timeout: 30_000 });
    await s.selectOption({ label });
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  async select(facility: string, workCenter: string, device: string, testProgram: string): Promise<void> {
    await this.pick('Facility', facility);
    await this.pick('WorkCenter', workCenter);
    await this.pick('DeviceName', device);
    await this.pick('TestProgram', testProgram);
  }

  policyRow(name: string): Locator {
    return this.byTestId('PoliciesGrid').locator('tr.jqgrow').filter({ has: this.page.getByText(name, { exact: true }) });
  }

  async selectPolicy(name: string): Promise<void> {
    const row = this.policyRow(name).first();
    await row.waitFor({ state: 'visible', timeout: 30_000 });
    const cb = row.locator('input[type="checkbox"]');
    if (await cb.count()) await cb.first().check();
    else await row.getByText(name, { exact: true }).click();
  }

  async save(): Promise<void> {
    await this.saveButton.click();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
