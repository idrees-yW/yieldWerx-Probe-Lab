/**
 * YWPD-37203 recon on the newly deployed build (QA owner 2026-12-09): log in, read the footer version, list the menu
 * links of the screens in scope and save each page's HTML for locator recon. Read-only: creates nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { login } from '../src/core/suite';
import { PROJECT_ROOT, authStatePath } from '../src/core/paths';

const OUT = path.join(PROJECT_ROOT, 'reports', 'ywpd-37203', 'recon');

test('YWPD-37203 recon', async ({ browser }) => {
  test.setTimeout(15 * 60_000);
  await login();
  fs.mkdirSync(OUT, { recursive: true });
  console.log('build:', fs.readFileSync(path.join(PROJECT_ROOT, 'reports', 'build.txt'), 'utf8').trim());
  const ctx = await browser.newContext({ storageState: authStatePath('qa'), viewport: null });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const links = await page.locator('a[href]').evaluateAll((as) => as.map((a) => `${(a.textContent ?? '').replace(/\s+/g, ' ').trim()} -> ${a.getAttribute('href')}`));
  fs.writeFileSync(path.join(OUT, 'menu-links.txt'), links.join('\n'));
  const want = /Assembly Map|Manual AMG|Manual PAT|Manual GDBN|Genealogy|Relationship/i;
  for (const l of links.filter((x) => want.test(x))) console.log('menu:', l);
  for (const l of links.filter((x) => want.test(x))) {
    const href = l.split(' -> ')[1];
    if (!href || href === '#' || href.startsWith('javascript')) continue;
    await page.goto(href).catch(() => undefined);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(3000);
    const name = href.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 60);
    fs.writeFileSync(path.join(OUT, `${name}.html`), await page.content());
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    console.log('saved', name, '| title:', await page.title());
  }
  await ctx.close();
});
