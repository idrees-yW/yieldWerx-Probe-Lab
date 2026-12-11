import { type Locator, type Page } from '@playwright/test';

import { createLogger, type Logger } from '@core/logger';

/**
 * BaseComponent — foundation for reusable PAT component objects (a data
 * table, a dialog, a nav widget), scoped to a root Locator so the same class
 * serves any screen that hosts it. Same rules as a page: locators and actions
 * only, testId-first, no assertions.
 */
export abstract class BaseComponent {
  protected readonly page: Page;
  protected readonly root: Locator;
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

const escapeText = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Links (tabs, menu entries) in this app wrap their caption in icon markup, so
 * their accessible name is not the bare caption; match the trimmed visible text.
 */
export function linkWithText(scope: Locator | Page, text: string): Locator {
  return scope.getByRole('link', { includeHidden: true }).filter({ hasText: new RegExp(`^\\s*${escapeText(text)}\\s*$`) });
}
