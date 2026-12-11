import { type Locator, type Page } from '@playwright/test';

import { createLogger, type Logger } from '@core/logger';

/**
 * BasePage — the thin foundation every PAT page object extends. Locators and
 * actions only, never assertions — steps assert on what a page returns.
 */
export abstract class BasePage {
  protected readonly page: Page;
  protected readonly log: Logger;

  /** Route relative to baseURL, e.g. "/Rules/index". */
  abstract readonly path: string;

  constructor(page: Page) {
    this.page = page;
    this.log = createLogger(this.constructor.name);
  }

  async goto(): Promise<void> {
    this.log.debug(`goto ${this.path}`);
    await this.page.goto(this.path);
    await this.waitForReady();
  }

  /**
   * Readiness after navigation. Waits on DOM content only — never
   * `networkidle`. Override for a page whose readiness is a rendered heading.
   */
  async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
  }

  protected byTestId(testId: string): Locator {
    return this.page.getByTestId(testId);
  }

  url(): string {
    return this.page.url();
  }
}
