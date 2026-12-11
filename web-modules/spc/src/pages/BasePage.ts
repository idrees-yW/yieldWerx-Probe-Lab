import { type Locator, type Page } from '@playwright/test';

import { createLogger, type Logger } from '@core/logger';
import { waitForAjaxOverlayGone, waitForPageCoverGone } from '@core/waits';

/** Menu links carry an icon-font glyph in their accessible name (" GDBN / GDBN-Z "); match the words only. */
export const menuName = (text: string): RegExp =>
  new RegExp(`^[^A-Za-z0-9]*${text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}[^A-Za-z0-9]*$`);

/** Left-menu group name -> the collapsible list id it expands (recon r1 page HTML). */
const MENU_GROUP_ID: Record<string, string> = {
  'GDBN / GDBN-Z': 'GDBN-report',
  PAT: 'PAT-report',
};

/**
 * BasePage — the thin foundation every GDBN page object extends. Locators and
 * actions only, never assertions — steps assert on what a page returns.
 */
export abstract class BasePage {
  protected readonly page: Page;
  protected readonly log: Logger;

  /** Route relative to baseURL. */
  abstract readonly path: string;

  constructor(page: Page) {
    this.page = page;
    this.log = createLogger(this.constructor.name);
  }

  async goto(): Promise<void> {
    this.log.debug(`goto ${this.path}`);
    // A page that is still submitting (e.g. after Save) aborts the next navigation once; retry it.
    // The app may redirect more than once after a Save, so retry a few times with a short pause.
    for (let attempt = 1; ; attempt++) {
      try {
        await this.page.goto(this.path);
        break;
      } catch (e: unknown) {
        if (attempt >= 4 || !/ERR_ABORTED|interrupted/i.test(String(e))) throw e;
        await this.page.waitForLoadState('domcontentloaded').catch(() => undefined);
        await this.page.waitForTimeout(1_000);
      }
    }
    await this.waitForReady();
  }

  /**
   * Readiness after navigation. Waits on DOM content and the app's AJAX
   * overlay only — never `networkidle`.
   */
  async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await waitForPageCoverGone(this.page).catch(() => undefined);
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  /**
   * Opens a page the way a user does: expand the left-menu group, then click
   * the item inside that group (both GDBN and PAT have an "Automate Business
   * Rules" item, so the item is looked up inside its own group only).
   */
  async openFromMenu(group: string, item: string): Promise<void> {
    const groupId = MENU_GROUP_ID[group];
    if (!groupId) throw new Error(`Unknown menu group "${group}"`);
    if (!this.page.url().startsWith('http')) await this.page.goto('/');
    await this.waitForReady();
    const list = this.page.getByTestId(groupId);
    const link = list.getByRole('link', { name: menuName(item) });
    // Bootstrap collapse: a closed group still reports its links as visible, so the
    // group's own "in" class is the open/closed signal (live run evidence).
    const isOpen = (): Promise<boolean> => list.evaluate((e) => e.classList.contains('in'));
    if (!(await isOpen())) {
      if (groupId === 'PAT-report') await this.page.getByRole('link', { name: menuName('Quality & PAT') }).click();
      await this.page.getByRole('link', { name: menuName(group) }).click();
      await list.locator('xpath=self::*[contains(concat(" ", @class, " "), " in ")]').waitFor({ state: 'attached', timeout: 10_000 });
      await this.page.waitForFunction((id) => {
        const e = document.getElementById(id);
        return !!e && !e.classList.contains('collapsing');
      }, groupId);
    }
    await link.click();
    await this.waitForReady();
  }

  /**
   * Grid Delete buttons ask for confirmation either through a native confirm
   * (accepted by the `dialogLog` fixture) or an in-page modal. This clicks the
   * in-page modal's affirmative button when one appears; returns whether it did.
   */
  async confirmIfAsked(timeoutMs = 5_000): Promise<boolean> {
    const btn = this.page
      .locator('.modal, .ui-dialog, .bootbox')
      .filter({ visible: true })
      .getByRole('button', { name: /^(Yes|OK|Ok|Delete|Confirm)$/ })
      .first();
    try {
      await btn.waitFor({ state: 'visible', timeout: timeoutMs });
    } catch {
      return false;
    }
    await btn.click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    return true;
  }

  /** The display name in the top-right user menu (e.g. "Michael Justin"). */
  async loggedInDisplayName(): Promise<string> {
    return ((await this.page.locator('li.user-avatar > a').first().textContent()) ?? '').replace(/\s+/g, ' ').trim();
  }

  protected byTestId(testId: string): Locator {
    return this.page.getByTestId(testId);
  }

  url(): string {
    return this.page.url();
  }
}
