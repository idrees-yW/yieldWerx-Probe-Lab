/**
 * Read-only recon (QA owner, 2026-11-26): SBL/SYL "New SBL/SYL Rule" > Parameter tab cascades for a Wafer Sort
 * facility (CUSTOMER X) and the Final Test facility (FINAL TEST). Selects drop-down values only; never saves.
 * Output: reports/sbl-syl-recon/recon-sbl-syl/param-<facility>.json + .png
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';

const OUT = 'reports/sbl-syl-recon/recon-sbl-syl';
const snap = async (page: Page) =>
  page.evaluate(() => {
    const vis = (e: Element) => (e as HTMLElement).getBoundingClientRect().width > 0;
    return {
      selects: [...document.querySelectorAll('.modal select')].filter(vis).map((s) => ({ id: s.id, value: (s as HTMLSelectElement).selectedOptions[0]?.text ?? '', options: [...(s as HTMLSelectElement).options].map((o) => o.text.trim()) })),
      checkboxes: [...document.querySelectorAll('.modal input[type=checkbox]')].filter(vis).map((c) => ({ id: c.id, label: (c.closest('label')?.textContent ?? c.parentElement?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), checked: (c as HTMLInputElement).checked })),
      binGrid: [...document.querySelectorAll('.modal table tbody tr')].filter(vis).slice(0, 40).map((r) => (r.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 120)),
      labels: [...document.querySelectorAll('.modal label')].filter(vis).map((l) => (l.textContent ?? '').trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 80),
    };
  });

async function pickFirst(page: Page, id: string, prefer?: RegExp): Promise<string> {
  const sel = page.locator(`.modal select#${id}`);
  await page.waitForFunction((i) => (document.querySelector(`.modal select#${i}`) as HTMLSelectElement | null)?.options.length ?? 0, id, { timeout: 30_000 }).catch(() => undefined);
  const opts = await sel.evaluate((s: HTMLSelectElement) => [...s.options].map((o) => o.text.trim()));
  const choice = opts.find((o) => prefer?.test(o)) ?? opts.find((o) => o && !/select/i.test(o)) ?? '';
  if (choice) await sel.selectOption({ label: choice });
  await page.waitForTimeout(2500);
  return choice;
}

for (const [fac, wcPref, devPref, tpPref] of [
  ['CUSTOMER X', /WAFER SORT/, /4670/, /PREBAKE/],
  ['FINAL TEST', undefined, undefined, undefined],
] as const) {
  test(`Parameter tab cascade for ${fac}`, async ({ page }) => {
    test.setTimeout(6 * 60_000);
    await page.goto('/SBYL/index');
    await page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
    await page.waitForTimeout(2500);
    await page.locator('.modal .nav-tabs a', { hasText: 'Parameter' }).first().click();
    await page.waitForTimeout(1500);
    const chosen: Record<string, string> = {};
    chosen.Facility = await pickFirst(page, 'Facility', new RegExp(`^${fac}$`));
    chosen.Work_Center = await pickFirst(page, 'Work_Center', wcPref);
    chosen.Device = await pickFirst(page, 'Device', devPref);
    chosen.Test_Program = await pickFirst(page, 'Test_Program', tpPref);
    const after = await snap(page);
    fs.mkdirSync(OUT, { recursive: true });
    const tag = fac.replace(/\W+/g, '-').toLowerCase();
    fs.writeFileSync(`${OUT}/param-${tag}.json`, JSON.stringify({ chosen, ...after }, null, 1));
    await page.screenshot({ path: `${OUT}/param-${tag}.png`, fullPage: true });
    console.log(`[${fac}] chosen ${JSON.stringify(chosen)}`);
    for (const s of after.selects) console.log(`  ${s.id} = "${s.value}" of [${s.options.slice(0, 12).join(' / ')}]`);
    console.log(`  checkboxes ${after.checkboxes.map((c) => `${c.id}:${c.checked}`).join(', ')}`);
    console.log(`  bin rows ${after.binGrid.length}: ${after.binGrid.slice(0, 6).join(' || ')}`);
    await page.getByRole('button', { name: 'Cancel' }).filter({ visible: true }).first().click();
  });
}
