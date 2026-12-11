/**
 * Read-only recon (QA owner, 2026-11-26): SBL/SYL web module. Opens the Closed Loop Monitoring menu, every SBL/SYL
 * page, and the "New SBL/SYL Rule" window (every tab), and records menus, buttons, tabs, inputs, selects (with their
 * options) and grid columns, plus screenshots. Never clicks Save / Delete / Execute.
 * Output: reports/sbl-syl-recon/recon-sbl-syl/<page>.json + .png
 * Run: npx playwright test --config playwright.adhoc.config.ts adhoc/recon-sbl-syl.spec.ts
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'reports/sbl-syl-recon/recon-sbl-syl';
const FORBIDDEN = /^(save|delete|execute|yes|ok|run|apply|automate|submit)$/i;

async function inventory(page: Page, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const data = await page.evaluate(() => {
    const vis = (e: Element): boolean => {
      const r = (e as HTMLElement).getBoundingClientRect();
      const s = getComputedStyle(e as HTMLElement);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const label = (e: Element): string => {
      const id = e.getAttribute('id');
      const l = id ? document.querySelector(`label[for="${id}"]`) : null;
      return (l?.textContent ?? e.closest('label')?.textContent ?? e.getAttribute('placeholder') ?? e.getAttribute('aria-label') ?? '').trim().replace(/\s+/g, ' ');
    };
    const pick = (sel: string) => [...document.querySelectorAll(sel)].filter(vis);
    return {
      url: location.pathname + location.search,
      title: document.title,
      headings: pick('h1,h2,h3,h4,.modal-title,legend').map((e) => (e.textContent ?? '').trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 60),
      buttons: pick('button,input[type=button],input[type=submit],a.btn').map((e) => ({ id: e.id, text: ((e as HTMLInputElement).value || e.textContent || '').trim().replace(/\s+/g, ' ') })).filter((b) => b.text || b.id).slice(0, 120),
      tabs: pick('.nav-tabs a,[role=tab]').map((e) => (e.textContent ?? '').trim()).filter(Boolean),
      inputs: pick('input:not([type=button]):not([type=submit]):not([type=hidden]),textarea').map((e) => ({ id: e.id, name: e.getAttribute('name'), type: e.getAttribute('type'), label: label(e), value: (e as HTMLInputElement).type === 'checkbox' ? String((e as HTMLInputElement).checked) : (e as HTMLInputElement).value, disabled: (e as HTMLInputElement).disabled })).slice(0, 200),
      selects: pick('select').map((e) => ({ id: e.id, label: label(e), multiple: (e as HTMLSelectElement).multiple, disabled: (e as HTMLSelectElement).disabled, options: [...(e as HTMLSelectElement).options].map((o) => o.text.trim()).slice(0, 60) })),
      gridColumns: pick('.ui-jqgrid-htable th, table thead th').map((e) => (e.textContent ?? '').trim()).filter(Boolean).slice(0, 120),
      links: pick('a').map((e) => ({ text: (e.textContent ?? '').trim().replace(/\s+/g, ' '), href: e.getAttribute('href') })).filter((l) => l.text && /sbl|syl|spc|closed loop/i.test(l.text + (l.href ?? ''))).slice(0, 60),
    };
  });
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(data, null, 1));
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  console.log(`[${name}] ${data.url} | tabs ${data.tabs.length} buttons ${data.buttons.length} inputs ${data.inputs.length} selects ${data.selects.length} cols ${data.gridColumns.length}`);
}

test('recon SBL/SYL (read-only)', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  // the side menu: expand "Closed Loop Monitoring" and record every SBL/SYL / SPC entry
  const clm = page.getByText('Closed Loop Monitoring', { exact: false }).first();
  await clm.click().catch(() => undefined);
  await page.waitForTimeout(1500);
  for (const t of ['SPC', 'SBL/SYL']) {
    const m = page.getByText(t, { exact: true }).first();
    if (await m.isVisible().catch(() => false)) { await m.click().catch(() => undefined); await page.waitForTimeout(1200); }
  }
  await inventory(page, '00-menu');
  const links = (JSON.parse(fs.readFileSync(path.join(OUT, '00-menu.json'), 'utf8')) as { links: { text: string; href: string | null }[] }).links.filter((l) => l.href && l.href !== '#' && /sbl|syl/i.test(l.text + l.href));
  console.log(`SBL/SYL links: ${JSON.stringify(links)}`);
  let i = 1;
  for (const l of links) {
    await page.goto(l.href as string);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(2500);
    const tag = `${String(i++).padStart(2, '0')}-${l.text.replace(/\W+/g, '-').toLowerCase()}`;
    await inventory(page, tag);
    // open "New ..." creation windows read-only and walk every tab
    const newBtn = page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first();
    if (await newBtn.isVisible().catch(() => false)) {
      await newBtn.click();
      await page.waitForTimeout(3000);
      await inventory(page, `${tag}-new`);
      const tabs = page.locator('.modal .nav-tabs a, .modal [role=tab]').filter({ visible: true });
      const n = await tabs.count();
      for (let t = 0; t < n; t++) {
        const name = ((await tabs.nth(t).textContent()) ?? `tab${t}`).trim();
        if (FORBIDDEN.test(name)) continue;
        await tabs.nth(t).click().catch(() => undefined);
        await page.waitForTimeout(1500);
        await inventory(page, `${tag}-new-tab-${name.replace(/\W+/g, '-').toLowerCase()}`);
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
    }
  }
});
