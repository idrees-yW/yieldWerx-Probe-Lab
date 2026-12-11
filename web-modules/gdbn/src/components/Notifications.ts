import { type Locator, type Page } from '@playwright/test';

/**
 * Notifications — the app's transient messages. Recon on 4.2.27.22021:
 * success / error toasts are bootstrap-growl alerts ("Success! Rule has been
 * saved", "Error! Please select a policy"); they carry no role or id, so the
 * class is the only hook (documented exception to the no-CSS rule, as in
 * waits.ts). Native window.alert / confirm texts are captured by the
 * `dialogLog` fixture instead.
 */
export class Notifications {
  constructor(private readonly page: Page) {}

  get success(): Locator {
    return this.page.locator('.bootstrap-growl.alert-success');
  }

  get error(): Locator {
    return this.page.locator('.bootstrap-growl.alert-error, .bootstrap-growl.alert-danger');
  }

  get all(): Locator {
    return this.page.locator('.bootstrap-growl');
  }

  /** Texts of every visible in-page modal / jQuery-UI dialog / bootbox. */
  async modalTexts(): Promise<string[]> {
    return (await this.page.locator('.modal, .ui-dialog, .bootbox').filter({ visible: true }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  }

  /** A visible in-page prompt that mentions a version (YWPD-TC-8764 / 8766). */
  get versionPrompt(): Locator {
    return this.page.locator('.modal, .ui-dialog, .bootbox').filter({ visible: true }).filter({ hasText: /version/i }).last();
  }

  /** Texts of every growl currently in the DOM (visible or fading). */
  async texts(): Promise<string[]> {
    return this.all.evaluateAll((els) => els.map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').replace(/^×\s*/, '').trim()));
  }
}
