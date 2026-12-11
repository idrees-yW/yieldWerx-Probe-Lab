import { type Page, type Response } from '@playwright/test';

/**
 * Waits for this app's page-wide AJAX loading spinner to clear, instead of a
 * fixed delay. `.modal1` is a bare `<div class="modal1">` with no id and no
 * ARIA role — a pure CSS spinner the app never gave a semantic hook, so this
 * one raw-CSS call is the documented exception to the locator policy.
 * Resolves immediately if the overlay is not present.
 */
export async function waitForAjaxOverlayGone(page: Page, timeout = 60_000): Promise<void> {
  await page.locator('.modal1').first().waitFor({ state: 'hidden', timeout }).catch(() => undefined);
  // The home page also dims itself with #dim-cover while its dashboards load.
  await page.getByTestId('dim-cover').waitFor({ state: 'hidden', timeout: Math.min(timeout, 15_000) }).catch(() => undefined);
}

/**
 * Arms a wait for the next response whose URL contains `fragment` BEFORE the
 * action that triggers it runs, then runs the action. The app's cascading
 * dropdowns and jqGrids load over XHR; waiting on the actual response is the
 * deterministic alternative to a fixed sleep.
 */
export async function afterResponse<T>(
  page: Page,
  fragment: string | RegExp,
  action: () => Promise<T>,
  timeout = 60_000,
): Promise<{ result: T; response: Response }> {
  const matcher = (r: Response): boolean =>
    typeof fragment === 'string' ? r.url().includes(fragment) : fragment.test(r.url());
  const waiting = page.waitForResponse(matcher, { timeout });
  const result = await action();
  const response = await waiting;
  return { result, response };
}

/**
 * Polls `probe` until it returns a non-undefined value or the timeout passes.
 * Used for state the app updates on its own schedule (a jqGrid that renders
 * after its XHR, a DB row a background service writes). The interval is a
 * polling cadence, not a fixed wait for a result.
 */
export async function pollFor<T>(
  probe: () => Promise<T | undefined> | T | undefined,
  { timeout = 30_000, interval = 500, message = 'condition' }: { timeout?: number; interval?: number; message?: string } = {},
): Promise<T> {
  const deadline = Date.now() + timeout;
  let lastError: unknown;
  for (;;) {
    try {
      const v = await probe();
      if (v !== undefined) return v;
    } catch (e) {
      lastError = e;
    }
    if (Date.now() >= deadline) {
      const why = lastError instanceof Error ? ` (last error: ${lastError.message})` : '';
      throw new Error(`Timed out after ${timeout}ms waiting for ${message}${why}`);
    }
    await new Promise((r) => setTimeout(r, interval));
  }
}
