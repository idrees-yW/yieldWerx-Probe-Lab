import { type Locator, type Page } from '@playwright/test';

import { waitForAjaxOverlayGone } from '@core/waits';
import { BaseComponent } from './BaseComponent';

/** Where each "Quality & PAT > PAT > <item>" menu entry lands. */
export const PAT_MENU_PATHS: Record<string, RegExp> = {
  'PAT Dashboard': /\/PATDashboard\/Index/i,
  'PAT Radial Zones': /\/PAT\/PATRadialZones/i,
  'PAT Rules': /\/Rules\/index/i,
  'PAT Policies': /\/Policies\/Index/i,
  'Manual PAT': /\/PAT\/ManualPatSelectionNew/i,
  'Automate Business Rules': /\/AutomateBusinessRules\/Index\?IsGDBN=False/i,
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * SideMenu — the left accordion menu. "Quality & PAT" and "PAT" are
 * accordion toggles; the leaf entries are plain links. Menu links carry icon
 * markup, so their accessible name is not the bare caption: they are matched
 * by visible text. "Automate Business Rules" exists under both PAT and GDBN,
 * so a leaf is resolved by its href target rather than by position.
 */
export class SideMenu extends BaseComponent {
  constructor(page: Page) {
    super(page, page.locator('body'));
  }

  private linkByText(text: string): Locator {
    return this.page.getByRole('link').filter({ hasText: new RegExp(`^\\s*${escapeRe(text)}\\s*$`) });
  }

  /** Opens "<section>" > "<group>" > "<item>" and waits for the target page to load. */
  async open(section: string, group: string, item: string): Promise<void> {
    const target = PAT_MENU_PATHS[item];
    if (!target) throw new Error(`Unknown PAT menu item "${item}"`);
    await waitForAjaxOverlayGone(this.page);
    const candidates = this.linkByText(item);
    const pick = async (): Promise<Locator | undefined> => {
      const n = await candidates.count();
      for (let i = 0; i < n; i++) {
        const c = candidates.nth(i);
        const href = (await c.getAttribute('href')) ?? '';
        if (target.test(href) && (await c.isVisible())) return c;
      }
      return undefined;
    };
    let link = await pick();
    if (!link) {
      for (const name of [section, group]) {
        const t = this.linkByText(name).first();
        if ((await t.count()) && (await t.isVisible())) await t.click();
        link = await pick();
        if (link) break;
      }
    }
    if (!link) throw new Error(`Menu entry "${section}" > "${group}" > "${item}" is not reachable`);
    try {
      await Promise.all([this.page.waitForURL(target, { timeout: 15_000 }), link.click({ timeout: 10_000 })]);
    } catch {
      // A nav flyout or the home page's loading cover can sit over the menu; the entry was found
      // and is visible, so follow its own link target.
      const href = await link.getAttribute('href');
      if (!href) throw new Error(`Menu entry "${item}" has no link target`);
      await this.page.goto(href);
    }
    await this.page.waitForLoadState('domcontentloaded');
  }
}
