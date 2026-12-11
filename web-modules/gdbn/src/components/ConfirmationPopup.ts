import { type Locator, type Page } from '@playwright/test';

import { assertWaferWritesAllowed } from '@core/safety';

/**
 * The "Confirmation Required" popup the Automate Business Rules grid opens when
 * a row checkbox is ticked (Yes / No / Cancel) or unticked / deleted (Yes / No).
 * Recon (ab-05) reached it as a visible jQuery-UI / bootstrap dialog holding
 * that title, so it is located by role first and its title text second.
 */
export class ConfirmationPopup {
  constructor(private readonly page: Page) {}

  get root(): Locator {
    return this.page.locator('.ui-dialog, .modal, .bootbox').filter({ hasText: 'Confirmation Required' }).filter({ visible: true }).last();
  }

  button(name: 'Yes' | 'No' | 'Cancel'): Locator {
    return this.root.locator('button, input[type="button"]').filter({ visible: true }).filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).or(this.root.locator(`input[type="button"][value="${name}"]`)).first();
  }

  async text(): Promise<string> {
    return (await this.root.innerText()).replace(/\s+/g, ' ').trim();
  }

  async buttonNames(): Promise<string[]> {
    return (await this.root.locator('button, input[type="button"]').filter({ visible: true }).evaluateAll((bs) => bs.map((b) => (b as HTMLInputElement).value || b.textContent || ''))).map((t) => t.trim()).filter((t) => t && t !== '×');
  }

  /**
   * Clicks a choice. `startsProcessing` marks the choices that create wafers
   * (Yes / No when automating) so the wafer-write guard can stop them.
   */
  async choose(name: 'Yes' | 'No' | 'Cancel', startsProcessing: boolean): Promise<void> {
    if (startsProcessing) assertWaferWritesAllowed(`automation confirmation "${name}"`);
    await this.button(name).click();
    await this.root.waitFor({ state: 'hidden', timeout: 30_000 });
  }
}
