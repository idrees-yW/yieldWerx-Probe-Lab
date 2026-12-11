/**
 * Read-only web recon for SPC coverage wave 2 (TC-SPC-REG-045..075) on the current build. Observes the templates grid
 * (columns, filters, sort, pager, column chooser, Search with no device), the chart window (Setting menu items, Edit
 * Settings fields, tooltip, Data Summary, filter edges) and the MR2 / Failure Summary option lists. Clicks nothing that
 * changes data (no Save, no Reject, no Deactivate). Output: reports/recon/wave2/<part>.json + screenshots.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { SpcChartPage, SpcReportPage, SpcTemplatesPage } from '../src/pages/SpcPages';

const OUT = path.join(__dirname, '..', 'reports', 'recon', 'wave2');
fs.mkdirSync(OUT, { recursive: true });
const save = (name: string, v: unknown): void => {
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(v, null, 1));
  console.log(`[${name}] ${JSON.stringify(v).slice(0, 3000)}`);
};
const ids = (): Record<string, number> => {
  const f = path.join(__dirname, '..', 'reports', 'spc-templates.json');
  const list = JSON.parse(fs.readFileSync(f, 'utf8')) as { id: number; intended: string }[];
  return Object.fromEntries(list.map((t) => [t.intended, t.id]));
};

test.describe.configure({ mode: 'default' });
test.setTimeout(20 * 60_000);

test('grid', async ({ page }) => {
  const http: string[] = [];
  page.on('response', (r) => { if (r.status() >= 400) http.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  const dialogs: string[] = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); void d.accept(); });
  const tp = new SpcTemplatesPage(page);
  await tp.open();
  const cols = await page.evaluate(() => [...document.querySelectorAll('.ui-jqgrid-htable th')].map((th) => ({ id: th.id, text: (th.textContent ?? '').trim(), visible: (th as HTMLElement).offsetParent !== null, sortable: !!th.querySelector('.s-ico') })));
  const filters = await page.evaluate(() => [...document.querySelectorAll('.ui-search-toolbar input, .ui-search-toolbar select')].map((e) => ({ name: (e as HTMLInputElement).name, id: e.id, tag: e.tagName })));
  const pager = await page.evaluate(() => ({
    sizes: [...document.querySelectorAll('select.ui-pg-selbox option')].map((o) => (o as HTMLOptionElement).value),
    buttons: [...document.querySelectorAll('.ui-pg-button')].map((b) => b.id),
    pageInput: !!document.querySelector('input.ui-pg-input'),
    info: (document.querySelector('.ui-paging-info')?.textContent ?? '').trim(),
  }));
  const chooser = await page.evaluate(() => [...document.querySelectorAll('a, button, span, div')].filter((e) => /column/i.test((e.getAttribute('title') ?? '') + (e.textContent ?? '').slice(0, 30)) && (e as HTMLElement).offsetParent !== null).slice(0, 10).map((e) => ({ tag: e.tagName, id: e.id, cls: e.className, title: e.getAttribute('title'), text: (e.textContent ?? '').trim().slice(0, 40) })));
  const rows = await page.evaluate(() => [...document.querySelectorAll('tr.jqgrow')].slice(0, 8).map((tr) => Object.fromEntries([...tr.querySelectorAll('td')].map((td) => [td.getAttribute('aria-describedby') ?? '', (td.textContent ?? '').trim().slice(0, 60)]))));
  await page.screenshot({ path: path.join(OUT, 'grid.png') });
  // Search with no device
  await tp.selectDevices([]);
  const resp = page.waitForResponse((r) => r.url().includes('GenerateSPCTempateGridReport'), { timeout: 20_000 }).catch(() => null);
  await page.locator('input[value="Search"], button:has-text("Search")').filter({ visible: true }).first().click();
  const r = await resp;
  await page.waitForTimeout(3000);
  const msgs = await page.evaluate(() => [...document.querySelectorAll('.field-validation-error, .validation-summary-errors, .alert, .error, .text-danger, .toast, .ui-dialog, .modal.in, .modal.show, .swal2-popup, .bootbox')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 200)));
  await page.screenshot({ path: path.join(OUT, 'search-no-device.png') });
  const dateIds = await page.evaluate(() => [...document.querySelectorAll('input')].filter((i) => /date/i.test(i.id)).map((i) => ({ id: i.id, value: (i as HTMLInputElement).value, readonly: (i as HTMLInputElement).readOnly })));
  const devices = await page.evaluate(() => [...((document.querySelector('#SelectedDevices') as HTMLSelectElement | null)?.options ?? [])].map((o) => o.text.trim()));
  save('grid', { cols, filters, pager, chooser, rows, noDeviceSearch: { status: r?.status() ?? 'no request', msgs, dialogs: [...dialogs] }, dateIds, devices, http });
});

test('chart', async ({ page }) => {
  const t = ids();
  const id = t['SPC-REG-CX-YBW']!;
  const cp = new SpcChartPage(page);
  await cp.viewChart(id);
  await page.waitForTimeout(3000);
  const panel = cp.panel(id);
  const headerText = (await panel.innerText()).replace(/\s+/g, ' ');
  // setting menu items (open the cog, read, close with Escape)
  await panel.locator('.icon-cog, .fa-cog, [class*="cog"]').first().click();
  await page.waitForTimeout(800);
  const menu = await panel.evaluate((p) => [...p.querySelectorAll('ul.dropdown-menu li, .dropdown-menu a')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => (e.textContent ?? '').trim()).filter(Boolean));
  await page.screenshot({ path: path.join(OUT, 'setting-menu.png') });
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  // Options menu
  const optBtn = panel.getByText('Options', { exact: true }).first();
  let options: string[] = [];
  if (await optBtn.count()) {
    await optBtn.click();
    await page.waitForTimeout(800);
    options = await page.evaluate(() => [...document.querySelectorAll('.dropdown-menu a, .dropdown-menu li')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => (e.textContent ?? '').trim()).filter(Boolean));
    await page.mouse.click(5, 5);
  }
  // Edit Settings dialog fields (opened, read, closed without saving)
  await cp.settingsMenu(id, 'Edit Settings');
  const d = page.locator(`#SettingsDialog_ChartPanel_${id}`);
  await d.waitFor({ state: 'visible', timeout: 60_000 }).catch(() => undefined);
  const fields = await d.evaluate((el) => [...el.querySelectorAll('input, select, textarea, button')].map((e) => ({ tag: e.tagName, type: (e as HTMLInputElement).type, id: e.id, name: (e as HTMLInputElement).name, value: (e as HTMLInputElement).type === 'checkbox' ? String((e as HTMLInputElement).checked) : (e as HTMLInputElement).value, disabled: (e as HTMLInputElement).disabled, visible: (e as HTMLElement).offsetParent !== null, text: (e.textContent ?? '').trim().slice(0, 30), attrs: Object.fromEntries([...e.attributes].filter((a) => /^(min|max|maxlength|pattern|data-val.*|required)$/.test(a.name)).map((a) => [a.name, a.value])) }))).catch(() => []);
  const dlgButtons = await page.evaluate(() => [...document.querySelectorAll('.ui-dialog-buttonpane button, .modal-footer button, .ui-dialog-titlebar-close')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => ({ text: (e.textContent ?? '').trim(), cls: e.className, title: e.getAttribute('title') })));
  await page.screenshot({ path: path.join(OUT, 'edit-settings.png') });
  // tooltip: hover the first data point
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
  await cp.viewChart(id);
  const box = await page.evaluate((tid) => {
    type HC = { charts: ({ renderTo: HTMLElement; plotLeft: number; plotTop: number; series: { name: string; points: { plotX: number; plotY: number }[] }[] } | undefined)[] };
    const c = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).filter((x) => x!.renderTo.closest(`#ChartPanel_${tid}`)).at(-1);
    if (!c) return null;
    const s = c.series.find((x) => !/^(LCL|UCL|CTL|USL|LSL)$/i.test(x.name))!;
    const p = s.points[0]!;
    const r = c.renderTo.getBoundingClientRect();
    return { x: r.x + c.plotLeft + p.plotX, y: r.y + c.plotTop + p.plotY };
  }, id);
  let tooltip = '';
  if (box) {
    await page.mouse.move(box.x, box.y);
    await page.waitForTimeout(1200);
    tooltip = await page.evaluate(() => [...document.querySelectorAll('.highcharts-tooltip')].map((e) => (e.textContent ?? '').trim()).join(' | '));
    await page.screenshot({ path: path.join(OUT, 'tooltip.png') });
  }
  const sortOptions = await page.evaluate((tid) => [...((document.querySelector(`#ddlFilterSortOrder_${tid}`) as HTMLSelectElement | null)?.options ?? [])].map((o) => o.text), id);
  save('chart', { id, headerText, menu, options, fields, dlgButtons, tooltip, sortOptions });
});

test('reports', async ({ page }) => {
  const rp = new SpcReportPage(page);
  const out: Record<string, unknown> = {};
  for (const which of ['mr2', 'failureSummary'] as const) {
    await rp.open(which);
    out[which] = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('select')].map((s) => [s.id || s.name, { multiple: s.multiple, options: [...s.options].map((o) => o.text.trim()).slice(0, 40) }])));
    out[`${which}-buttons`] = await page.evaluate(() => [...document.querySelectorAll('input[type=submit], input[type=button], button')].filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => ((e as HTMLInputElement).value || e.textContent || '').trim()));
    await page.screenshot({ path: path.join(OUT, `${which}.png`) });
  }
  save('reports', out);
});

test('dashboard', async ({ page }) => {
  await page.goto('/Dashboard/index?isSpc=True');
  await page.waitForTimeout(8000);
  const panels = await page.locator('[id^="ChartPanel_"]').evaluateAll((es) => [...new Set(es.map((e) => e.id))]);
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 1500);
  await page.screenshot({ path: path.join(OUT, 'dashboard.png') });
  save('dashboard', { panels, text });
});
