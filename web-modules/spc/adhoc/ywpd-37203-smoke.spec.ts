/**
 * YWPD-37203 smoke on 4.2.27.22024 (System.Reflection / System.Reflection.Metadata redirects were removed too):
 * open every page of the left menu once, then "Export to Excel" on SPC Failure Summary and MR2. Read-only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { SpcReportPage } from '../src/pages/SpcPages';
import { OUT, logOffset, logSince } from './ywpd-37203-lib';

const SKIP = /Logout|logoutForm|javascript|^#|Delete|Shrink|ViewChart|UpdateSettings|message-dialog/i;

test('YWPD-37203 smoke', async ({ page }) => {
  test.setTimeout(40 * 60_000);
  const dir = path.join(OUT, 'smoke');
  fs.mkdirSync(dir, { recursive: true });
  const off = logOffset();
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const links = await page.locator('a[href]').evaluateAll((as) => as.map((a) => [(a.textContent ?? '').replace(/\s+/g, ' ').trim(), a.getAttribute('href') ?? '']));
  const pages = [...new Map(links.filter(([t, h]) => t && h.startsWith('/') && !SKIP.test(h) && !SKIP.test(t)).map(([t, h]) => [h.toLowerCase(), [t, h]])).values()];
  const results: { page: string; url: string; status: number | null; title: string; errorPage: boolean }[] = [];
  for (const [t, h] of pages) {
    const resp = await page.goto(h!).catch(() => null);
    await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined);
    const body = (await page.locator('body').innerText().catch(() => '')).slice(0, 4000);
    const errorPage = /Server Error in|Runtime Error|Could not load file or assembly|An error occurred while processing|HTTP Error 500|Exception Details/i.test(body);
    results.push({ page: t!, url: h!, status: resp?.status() ?? null, title: await page.title(), errorPage });
    if (errorPage) await page.screenshot({ path: path.join(dir, `error-${h!.replace(/[^A-Za-z0-9]+/g, '_')}.png`) });
  }
  // Excel exports (built with the same Open XML / compression stack as the zip)
  const exports: Record<string, string> = {};
  const r = new SpcReportPage(page);
  for (const which of ['failureSummary', 'mr2'] as const) {
    try {
      await r.open(which);
      await r.choose('SelectedDevices', ['4670']).catch(() => []);
      await r.setDates('01/01/2020', new Date().toLocaleDateString('en-US')).catch(() => []);
      await r.search();
      const f = await r.exportExcel(dir);
      exports[which] = `${path.basename(f)} (${fs.statSync(f).size} bytes, zip signature ${fs.readFileSync(f).subarray(0, 2).toString() === 'PK' ? 'PK ok' : 'MISSING'})`;
    } catch (e) {
      exports[which] = `not exported: ${String(e).split('\n')[0]!.slice(0, 200)}`;
      await page.screenshot({ path: path.join(dir, `export-${which}.png`) });
    }
  }
  const log = logSince(off);
  const res = { pagesOpened: results.length, errorPages: results.filter((x) => x.errorPage || (x.status ?? 200) >= 400), results, exports, loadErrors: log.loadErrors, errors: log.errors.slice(0, 30) };
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify({ ...res, results: undefined }, null, 1));
});
