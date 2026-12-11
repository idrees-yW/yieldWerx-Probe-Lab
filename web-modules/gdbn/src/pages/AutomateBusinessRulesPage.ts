import { type Locator } from '@playwright/test';

import { JqGrid } from '@components/JqGrid';
import { BasePage } from './BasePage';

/**
 * Automate Business Rules — GDBN (/AutomateBusinessRules/GDBNAutomate).
 * Recon r3: grid AutmateBusinessRuleGrid (the app's own spelling); the first
 * column is the automation checkbox jqg_AutmateBusinessRuleGrid_<id>
 * (ticking it opens "Confirmation Required"); PolicyName, LotProcessed,
 * WaferProcessed, PolicyLastRunDisplay, RequestStatus; Edit / Delete buttons.
 */
export class AutomateBusinessRulesPage extends BasePage {
  readonly path = '/AutomateBusinessRules/GDBNAutomate';
  readonly grid = new JqGrid(this.page, 'AutmateBusinessRuleGrid');

  get createButton(): Locator {
    return this.page.getByText('Create Automate Business Policy Rule', { exact: true });
  }

  row(policy: string): Locator {
    return this.grid.rowWith('PolicyName', policy);
  }

  async names(): Promise<string[]> {
    await this.grid.waitLoaded();
    return this.grid.column('PolicyName');
  }

  checkbox(policy: string): Locator {
    return this.row(policy).first().getByRole('checkbox');
  }

  async isTicked(policy: string): Promise<boolean> {
    return this.checkbox(policy).isChecked();
  }

  /** Clicks the row checkbox (it toggles automation through the confirmation popup). */
  async toggle(policy: string): Promise<void> {
    await this.checkbox(policy).click();
  }

  async clickDelete(policy: string): Promise<void> {
    await this.grid.cellIn(this.row(policy).first(), 'Delete').getByRole('button').click();
  }

  async reload(): Promise<void> {
    await this.goto();
    await this.grid.waitLoaded();
  }
}
