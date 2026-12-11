import { type Locator, type Page } from '@playwright/test';

import { waitForAjaxOverlayGone } from '@core/waits';
import { BaseComponent } from './BaseComponent';

/**
 * "Create Policy" dialog on GDBN / GDBN-Z Policies (#created-policy). Recon
 * ids: PolicyName, ddlSelection (Type: Device / Test Program), Device,
 * Test_Program, bintype (Hard Bin / Soft Bin); the rules table is jqGrid
 * #GetGDBNRuleGrid whose first column is a select radio per rule.
 */
export class PolicyDialog extends BaseComponent {
  constructor(page: Page) {
    super(page, page.getByTestId('created-policy'));
  }

  async waitOpen(): Promise<void> {
    await this.byTestId('PolicyName').waitFor({ state: 'visible', timeout: 30_000 });
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  async isOpen(): Promise<boolean> {
    return this.byTestId('PolicyName').isVisible();
  }

  async setName(name: string): Promise<void> {
    await this.byTestId('PolicyName').fill(name);
  }

  private async select(id: string, label: string): Promise<void> {
    const s = this.byTestId(id);
    await s.locator('option', { hasText: label }).first().waitFor({ state: 'attached', timeout: 30_000 });
    await s.selectOption({ label });
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  async setType(type: 'Device' | 'Test Program'): Promise<void> {
    await this.select('ddlSelection', type);
  }

  async setDevice(device: string): Promise<void> {
    await this.select('Device', device);
  }

  async setTestProgram(tp: string): Promise<void> {
    await this.select('Test_Program', tp);
  }

  async setBinType(binType: string): Promise<void> {
    await this.select('bintype', binType);
  }

  get rulesGrid(): Locator {
    return this.byTestId('GetGDBNRuleGrid');
  }

  ruleRow(name: string): Locator {
    return this.rulesGrid.locator('tr.jqgrow').filter({ has: this.page.locator('td[aria-describedby="GetGDBNRuleGrid_Rule_Name"]').getByText(name, { exact: true }) });
  }

  async ruleNames(): Promise<string[]> {
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    return this.rulesGrid.locator('td[aria-describedby="GetGDBNRuleGrid_Rule_Name"]').allInnerTexts();
  }

  async waitForRule(name: string): Promise<void> {
    try {
      await this.ruleRow(name).first().waitFor({ state: 'visible', timeout: 30_000 });
    } catch {
      throw new Error(`Rule "${name}" is not offered in the policy's rules table; offered: [${(await this.ruleNames()).join(', ')}]`);
    }
  }

  async selectRule(name: string): Promise<void> {
    await this.waitForRule(name);
    const row = this.ruleRow(name).first();
    const radio = row.locator('input[type="radio"]');
    if (await radio.count()) await radio.first().check();
    else await row.getByText(name, { exact: true }).click();
  }

  async save(): Promise<void> {
    await this.overlayGone();
    await this.byTestId('button-save').click();
  }

  /** The edit window keeps the app's loading overlay up while it loads the rules table; wait for it before acting. */
  private async overlayGone(): Promise<void> {
    await this.page.locator('.modal1').waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
  }

  async cancel(): Promise<void> {
    await this.overlayGone();
    await this.byTestId('cancel-btn').click();
  }

  async errorText(): Promise<string> {
    return ((await this.byTestId('error-message2').textContent().catch(() => '')) ?? '').trim();
  }
}
