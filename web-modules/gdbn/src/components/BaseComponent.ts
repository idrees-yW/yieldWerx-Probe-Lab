import { type Locator, type Page } from '@playwright/test';

import { createLogger, type Logger } from '@core/logger';

/**
 * BaseComponent — foundation for reusable SWM component objects (a data
 * table, a dialog, a nav widget), scoped to a root Locator so the same class
 * serves any screen that hosts it. Same rules as a page: locators and actions
 * only, testId-first, no assertions.
 */
export abstract class BaseComponent {
  protected readonly page: Page;
  readonly root: Locator;
  protected readonly log: Logger;

  constructor(page: Page, root: Locator) {
    this.page = page;
    this.root = root;
    this.log = createLogger(this.constructor.name);
  }

  protected byTestId(testId: string): Locator {
    return this.root.getByTestId(testId);
  }
}
