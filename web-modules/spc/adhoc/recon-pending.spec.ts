// Recon for the pending SPC cases (QA owner 2026-12-08 "complete remaining SPC testing"): MR2, Failure Summary and their
// exports, chart Options > Test Chart, Edit Settings dialog. Read-only: nothing is saved (Edit Settings is not saved,
// Test Chart is opened but "Plot on Chart" is not clicked).
import fs from 'node:fs';
import { test, type Page } from '@playwright/test';

const YBW = Number(process.env.RECON_YBW ?? 257);
const OUT = 'reports/recon/pending';
fs.mkdirSync(OUT, { recursive: true });
const log = (k: string, v: unknown): void => fs.appendFileSync(`${OUT}/recon.jsonl`, JSON.stringify({ k, v }) + '\n');
const controls = (page: Page, root = 'body') =>
  page.evaluate((r) => {
    const base = document.querySelector(r) ?? document.body;
    return [...base.querySelectorAll('select, input, button, textarea, a, label, li')]
      .filter((e) => (e as HTMLElement).offsetParent !== null)
      .map((e) => {
        const el = e as HTMLInputElement & HTMLSelectElement;
        return { tag: e.tagName, id: el.id, name: el.name, type: el.type, text: (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 50), value: e.tagName === 'SELECT' ? [...el.selectedOptions].map((o) => o.text).join('|') : String(el.value ?? '').slice(0, 40), disabled: el.disabled || undefined, readonly: el.readOnly || undefined, checked: el.type === 'checkbox' || el.type === 'radio' ? el.checked : undefined, onclick: e.getAttribute('onclick')?.slice(0, 80) };
      })
      .filter((c) => c.text || c.id || c.name || c.value);
  }, root);
const choose = (page: Page, id: string, texts: string[]) =>
  page.evaluate(
    ([i, t]) => {
      const s = document.getElementById(i) as HTMLSelectElement | null;
      if (!s) return 'no select';
      [...s.options].forEach((o) => (o.selected = t.includes(o.text.trim())));
      s.dispatchEvent(new Event('change', { bubbles: true }));
      ((window as unknown as { $?: (e: unknown) => { trigger: (n: string) => void; multiselect?: (c: string) => void } }).$?.(s))?.trigger('change');
      try { ((window as unknown as { $: (e: unknown) => { multiselect: (c: string) => void } }).$(s)).multiselect('refresh'); } catch { /* not a bootstrap multiselect */ }
      return [...s.selectedOptions].map((o) => o.text).join('|');
    },
    [id, texts] as const,
  );
const firstTable = (page: Page) =>
  page.evaluate(() => {
    const t = [...document.querySelectorAll('table')].filter((x) => x.getBoundingClientRect().width > 0).sort((a, b) => b.querySelectorAll('tr').length - a.querySelectorAll('tr').length)[0];
    if (!t) return null;
    return { id: t.id, html: t.outerHTML.replace(/\s+/g, ' ').slice(0, 4000), rows: [...t.querySelectorAll('tr')].slice(0, 12).map((r) => [...r.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30))) };
  });

test('recon pending SPC', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  // ---- MR2: Chart Type Yield By Lot (the only yield option), device 4670, Hard Bins, from 1996
  await page.goto('/Reports/MR2');
  await page.waitForTimeout(6000);
  log('mr2-devices', await choose(page, 'SelectedDevices', ['4670']));
  await page.waitForTimeout(3000);
  log('mr2-params-options', await page.evaluate(() => [...(document.getElementById('SelectedParameters') as HTMLSelectElement).options].map((o) => o.text)));
  log('mr2-chart', await choose(page, 'SelectedChartType', ['Yield By Lot']));
  log('mr2-bin', await choose(page, 'SelectedBinType', ['Hard Bins']));
  await page.locator('#FromDate').evaluate((e) => ((e as HTMLInputElement).value = '01/01/1996'));
  await page.locator('input[type=submit][value="Search"]').click();
  await page.waitForTimeout(20_000);
  log('mr2-table', await firstTable(page));
  log('mr2-controls-after', (await controls(page)).filter((c) => /export|excel|page|show/i.test(`${c.text} ${c.value} ${c.id}`)));
  await page.screenshot({ path: `${OUT}/mr2-result.png`, fullPage: true });
  const exp = page.getByText(/Export to Excel/i).filter({ visible: true }).first();
  if (await exp.count()) {
    const dl = page.waitForEvent('download', { timeout: 60_000 }).catch(() => null);
    await exp.click();
    const d = await dl;
    if (d) await d.saveAs(`${OUT}/mr2-export-${d.suggestedFilename()}`), log('mr2-export', d.suggestedFilename());
    else log('mr2-export', 'no download');
  }
  // ---- Failure Summary
  await page.goto('/Reports/SPCFailuresSummaryReport');
  await page.waitForTimeout(6000);
  log('fs-devices', await choose(page, 'SelectedDevices', ['4670']));
  await page.waitForTimeout(3000);
  log('fs-params-options', await page.evaluate(() => [...(document.getElementById('SelectedParameters') as HTMLSelectElement).options].map((o) => o.text)));
  await page.locator('#FromDate').evaluate((e) => ((e as HTMLInputElement).value = '01/01/1996'));
  await page.locator('input[type=submit][value="Search"]').click();
  await page.waitForTimeout(20_000);
  log('fs-table', await firstTable(page));
  await page.screenshot({ path: `${OUT}/fs-result.png`, fullPage: true });
  const exp2 = page.getByText(/Export to Excel/i).filter({ visible: true }).first();
  if (await exp2.count()) {
    const dl = page.waitForEvent('download', { timeout: 60_000 }).catch(() => null);
    await exp2.click();
    const d = await dl;
    if (d) await d.saveAs(`${OUT}/fs-export-${d.suggestedFilename()}`), log('fs-export', d.suggestedFilename());
    else log('fs-export', 'no download');
  }
  // ---- chart panel controls, Options menu, Edit Settings dialog (not saved)
  await page.goto('/Spc/index?isSpc=True');
  await page.locator(`#ChartPanel_${YBW}`).first().waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(10_000);
  log('panel-controls', await controls(page, `#ChartPanel_${YBW}`));
  await page.screenshot({ path: `${OUT}/charts.png`, fullPage: true });
  const options = page.locator(`#ChartPanel_${YBW}`).getByText(/Options/).first();
  if (await options.count()) {
    await options.click();
    await page.waitForTimeout(2000);
    log('options-open', await controls(page));
    await page.screenshot({ path: `${OUT}/options.png`, fullPage: true });
    const tc = page.getByText('Test Chart', { exact: false }).filter({ visible: true }).first();
    if (await tc.count()) {
      await tc.click();
      await page.waitForTimeout(3000);
      log('test-chart-dialog', await controls(page, '.modal.show, .modal.in, [role=dialog]'));
      await page.screenshot({ path: `${OUT}/test-chart.png`, fullPage: true });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
    }
  } else log('options', 'no Options in the panel');
  await page.reload();
  await page.locator(`#ChartPanel_${YBW}`).first().waitFor({ state: 'attached', timeout: 180_000 });
  await page.waitForTimeout(10_000);
  await page.locator(`#ChartPanel_${YBW}`).locator('.icon-cog, .fa-cog, [class*="cog"]').first().click();
  await page.waitForTimeout(1500);
  await page.getByText('Edit Settings').filter({ visible: true }).first().click();
  await page.waitForTimeout(6000);
  log('edit-settings', await controls(page, '.modal.show, .modal.in, [role=dialog]'));
  await page.screenshot({ path: `${OUT}/edit-settings.png`, fullPage: true });
  for (const tab of ['SPC Alarm Settings', 'SPC Rules']) {
    const t = page.getByText(tab).filter({ visible: true }).first();
    if (await t.count()) {
      await t.click();
      await page.waitForTimeout(1500);
      log(`edit-settings-${tab}`, await controls(page, '.modal.show, .modal.in, [role=dialog]'));
      await page.screenshot({ path: `${OUT}/edit-settings-${tab.replace(/\W+/g, '-')}.png`, fullPage: true });
    }
  }
});
