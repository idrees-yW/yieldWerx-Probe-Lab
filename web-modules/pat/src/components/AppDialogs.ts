import { type Locator, type Page } from '@playwright/test';

import { createLogger, type Logger } from '@core/logger';

/**
 * AppDialogs — the three kinds of pop-up the PAT screens use:
 *  - jQuery UI dialogs ("Confirmation Required" with Yes / No / Cancel, and
 *    information pop-ups with OK), role="dialog";
 *  - Bootstrap growl toasts ("Success! Policy has been automated",
 *    "Error! Please select a policy"), class `bootstrap-growl` — no role, so
 *    reached by that class (documented raw-CSS exception);
 *  - native window.confirm/alert, which Playwright surfaces as page 'dialog'
 *    events (handled by the caller when a flow uses them).
 */
export class AppDialogs {
  private readonly page: Page;
  private readonly log: Logger;

  constructor(page: Page) {
    this.page = page;
    this.log = createLogger('AppDialogs');
  }

  /** The visible dialog whose text matches. */
  dialog(text: string | RegExp): Locator {
    return this.page.getByRole('dialog', { includeHidden: true }).filter({ hasText: text }).filter({ visible: true }).last();
  }

  /** Any visible dialog (topmost last). */
  get anyDialog(): Locator {
    return this.page.getByRole('dialog', { includeHidden: true }).filter({ visible: true }).last();
  }

  /** A visible button by its exact caption anywhere on the page (dialog buttons sit outside the dialog body). */
  button(name: string): Locator {
    return this.page.getByRole('button', { includeHidden: true, name, exact: true }).filter({ visible: true }).last();
  }

  /** Visible button captions of the topmost visible dialog. */
  async dialogButtons(dialog: Locator): Promise<string[]> {
    const names = await dialog.getByRole('button').evaluateAll((bs) =>
      bs.filter((b) => (b as HTMLElement).offsetWidth > 0).map((b) => ((b as HTMLInputElement).value || (b as HTMLElement).innerText || '').trim()),
    );
    return names.filter((n) => n && n !== '×' && n.toLowerCase() !== 'close');
  }

  /** Growl toasts currently shown. */
  get toasts(): Locator {
    return this.page.locator('.bootstrap-growl').filter({ visible: true });
  }

  /** Waits for a toast matching `text` and returns its text. */
  async waitForToast(text: string | RegExp, timeout = 20_000): Promise<string> {
    const t = this.page.locator('.bootstrap-growl').filter({ hasText: text }).first();
    await t.waitFor({ state: 'visible', timeout });
    const content = ((await t.textContent()) ?? '').replace(/^×/, '').replace(/\s+/g, ' ').trim();
    this.log.debug(`toast: ${content}`);
    return content;
  }

  /** Text of every visible toast seen within `ms` (for evidence when the expected one does not come). */
  async visibleToastTexts(): Promise<string[]> {
    return this.page
      .locator('.bootstrap-growl')
      .filter({ visible: true })
      .evaluateAll((es) => es.map((e) => (e as HTMLElement).innerText.replace(/^×/, '').replace(/\s+/g, ' ').trim()));
  }
}
