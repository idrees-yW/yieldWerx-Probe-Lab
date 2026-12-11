import { type Locator } from '@playwright/test';

import { type Credentials } from '@core/config';
import { BasePage } from './BasePage';

/**
 * LoginPage — the sign-in screen (/Account/Login). The "Login" control is an
 * <a onclick="..."> styled as a button, not a real <button> — recon confirmed
 * this, so the locator below targets role "link", not "button". Getting the
 * role wrong is the most common way a first Playwright locator silently
 * matches nothing.
 */
export class LoginPage extends BasePage {
  readonly path = '/Account/Login';

  get username(): Locator {
    return this.page.getByRole('textbox', { name: 'User name' });
  }

  get password(): Locator {
    return this.page.getByRole('textbox', { name: 'Password' });
  }

  get submit(): Locator {
    return this.page.getByRole('link', { name: 'Login' });
  }

  /**
   * Fill credentials and submit. `waitForURL` resolves once the app redirects
   * away from /Account/Login — a real signal that the server accepted the
   * login, instead of guessing at a fixed delay.
   */
  async signIn(credentials: Credentials): Promise<void> {
    await this.goto();
    await this.username.fill(credentials.username);
    await this.password.fill(credentials.password);
    await this.submit.click();
    await this.page.waitForURL((url) => !url.pathname.startsWith('/Account/Login'));
  }
}
