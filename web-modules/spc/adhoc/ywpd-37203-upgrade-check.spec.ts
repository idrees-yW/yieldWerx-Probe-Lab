/**
 * YWPD-37203 upgrade scenarios on the QA owner's spare IIS site "WebApp" (http://localhost:9091). Checks whether the
 * site starts, the login works, the footer version, and that the main AMG pages open. STEP names the evidence files.
 * No login state is reused (a fresh context on the spare site); credentials come from .env.qa at run time.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, chromium } from '@playwright/test';
import { LoginPage } from '../src/pages/LoginPage';
import { credentialsFor, loadConfig } from '../src/core/config';
import { OUT } from './ywpd-37203-lib';

const BASE = process.env.CHECK_BASE ?? 'http://localhost:9091';
const STEP = process.env.STEP ?? 'check';

test('spare site check', async () => {
  test.setTimeout(10 * 60_000);
  const dir = path.join(OUT, 'upgrade');
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ headless: false, args: ['--start-maximized'] });
  const ctx = await browser.newContext({ viewport: null, baseURL: BASE });
  const page = await ctx.newPage();
  const res: Record<string, unknown> = { step: STEP, at: new Date().toISOString() };
  try {
    const first = await page.goto('/', { timeout: 180_000 }).catch((e) => { res.firstLoadError = String(e).split('\n')[0]; return null; });
    res.firstStatus = first?.status() ?? null;
    const body = ((await page.locator('body').innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ');
    res.errorPage = /Server Error|Runtime Error|Could not load file or assembly|Configuration Error|Parser Error|HTTP Error 5\d\d/i.test(body);
    res.bodyStart = body.slice(0, 600);
    await page.screenshot({ path: path.join(dir, `${STEP}-first.png`) });
    if (!res.errorPage && first && first.status() < 500) {
      const cfg = loadConfig();
      await new LoginPage(page).signIn(credentialsFor(cfg, 'qa'));
      res.version = ((await page.getByText(/^\s*Version \d+\.\d+/).first().textContent().catch(() => '')) ?? '').trim();
      res.loggedIn = Boolean(res.version);
      const pages: Record<string, number | string> = {};
      for (const p of ['/AssemblyMap/index', '/assemblymap/ManualAMGPolicySelection', '/Spc/index?isSpc=True', '/PAT/ManualPatSelectionNew?Type=2']) {
        const r = await page.goto(p).catch(() => null);
        const t = ((await page.locator('body').innerText().catch(() => '')) ?? '');
        pages[p] = r ? (/Server Error|Could not load file or assembly/i.test(t) ? `${r.status()} ERROR PAGE` : r.status()) : 'no response';
      }
      res.pages = pages;
      await page.screenshot({ path: path.join(dir, `${STEP}-after-login.png`) });
    }
  } finally {
    fs.writeFileSync(path.join(dir, `${STEP}.json`), JSON.stringify(res, null, 1));
    console.log(JSON.stringify(res, null, 1));
    await browser.close();
  }
});
