// MR2 recon by real clicks on the tag inputs (read-only)
import fs from 'node:fs';
import { test } from '@playwright/test';
const OUT = 'reports/recon/pending';
test('recon MR2', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); }); page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300))); page.on('response', async (r) => { if (/GenerateMR2Report/i.test(r.url())) { console.log('POST', r.status(), r.request().postData()?.slice(0, 600)); console.log('BODY', (await r.text().catch(() => '?')).replace(/s+/g, ' ').slice(0, 1500)); } });
  await page.goto('/Reports/MR2');
  await page.waitForTimeout(6000);
  const widget = await page.evaluate(() => { const s = document.getElementById('SelectedChartType')!; return { cls: s.className, next: s.nextElementSibling?.outerHTML.slice(0, 600), parent: s.parentElement?.outerHTML.slice(0, 900) }; });
  console.log(JSON.stringify(widget));
  const pickTag = async (id: string, text: string) => {
    const r = await page.evaluate(([i, t]) => { const jq = (window as unknown as { $: (e: unknown) => { val: (v?: unknown) => unknown; trigger: (n: string) => unknown } }).$; const s = document.getElementById(i) as HTMLSelectElement; const vals = [...s.options].filter((o) => o.text.trim() === t).map((o) => o.value); const el = jq(s); el.val(vals); el.trigger('change'); el.trigger('chosen:updated'); return [...s.selectedOptions].map((o) => o.text); }, [id, text] as const);
    console.log(id, r);
    await page.waitForTimeout(2500);
  };
  await pickTag('SelectedDevices', '4670');
  await page.waitForTimeout(4000);
  await pickTag('SelectedChartType', 'Yield By Lot');
  await pickTag('SelectedBinType', 'Hard Bins');
  console.log('selected', JSON.stringify(await page.evaluate(() => ['SelectedDevices', 'SelectedChartType', 'SelectedBinType', 'SelectedParameters'].map((i) => [i, [...(document.getElementById(i) as HTMLSelectElement).selectedOptions].map((o) => o.text)]))));
  console.log('date inputs', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('input')].filter((e) => /date/i.test(e.name + e.id)).map((e) => ({ id: e.id, name: e.name, type: e.type, ro: e.readOnly, cls: e.className, v: e.value })))));
  await page.evaluate(() => { const jq = (window as unknown as { $: (s: string) => { datepicker?: (a: string, b: unknown) => void; val: (v: string) => void; trigger: (n: string) => void } }).$; for (const [n, v] of [['FromDate', '01/01/1996'], ['dFromDate', '01/01/1996'], ['ToDate', '12/31/2026'], ['dToDate', '12/31/2026']]) for (const sel of ['#' + n]) { const e = jq(sel); try { e.datepicker?.('setDate', v); } catch { /* not a datepicker */ } e.val(v); e.trigger('change'); } });
  await page.evaluate(() => {
    const jq = (window as unknown as { jQuery: (el: Element) => { datepicker: (m: string, d: Date) => void } }).jQuery;
    for (const [i, v] of [['FromDate', '01/01/2022'], ['ToDate', '12/09/2026']] as const) {
      const e = document.getElementById(i)!;
      jq(e).datepicker('setDate', new Date(v));
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  console.log('date inputs after', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('input')].filter((e) => /date/i.test(e.name + e.id)).map((e) => e.name + '=' + e.value))));
  await page.screenshot({ path: `${OUT}/mr2-picked.png` });
  await page.locator('input[type=submit][value="Search"]').click();
  await page.waitForTimeout(25_000);
  await page.screenshot({ path: `${OUT}/mr2-result2.png`, fullPage: true });
  const t = await page.evaluate(() => [...document.querySelectorAll('table')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => [...x.querySelectorAll('tr')].slice(0, 10).map((r) => [...r.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 25)))));
  fs.writeFileSync(`${OUT}/mr2-table.json`, JSON.stringify(t, null, 1));
  console.log('tables', JSON.stringify(t).slice(0, 2500));
  const exp = page.getByText(/Export to Excel/i).filter({ visible: true }).first();
  console.log('export buttons', await exp.count());
  if (await exp.count()) {
    const dl = page.waitForEvent('download', { timeout: 60_000 }).catch(() => null);
    await exp.click();
    const d = await dl;
    if (d) { await d.saveAs(`${OUT}/mr2-export-${d.suggestedFilename()}`); console.log('download', d.suggestedFilename()); }
  }
});
