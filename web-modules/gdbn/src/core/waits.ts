import { type Page } from '@playwright/test';

/**
 * Waits for this app's page-wide AJAX loading spinner to clear, instead of a
 * fixed delay. Recon proved fixed waits unreliable here: a click on a tab or
 * button can land while `.modal1` still covers the page (from a cascading
 * dropdown's AJAX call), intercepting the click and hanging until Playwright's
 * own retry logic eventually times out.
 *
 * `.modal1` is a bare `<div class="modal1"></div>` with no id and no ARIA
 * role — a pure CSS spinner the app never gave a semantic hook. Raw CSS is
 * normally forbidden by the locator policy, but there is no alternative
 * selector for this element, so this one call is the documented exception.
 * Resolves immediately if the overlay isn't present at all.
 */
export async function waitForAjaxOverlayGone(page: Page): Promise<void> {
  await page.locator('.modal1').waitFor({ state: 'hidden', timeout: 15_000 });
}

/**
 * Waits for the page-load cover `#dim-cover` (a full-page div the app shows
 * while a page initialises) to stop intercepting clicks. Live run evidence:
 * a menu click right after navigation was refused with
 * "<div id="dim-cover"> intercepts pointer events".
 */
export async function waitForPageCoverGone(page: Page): Promise<void> {
  await page.getByTestId('dim-cover').waitFor({ state: 'hidden', timeout: 60_000 });
}
