/**
 * SBL/SYL remaining functionality, headed, tolerant (each step logged + screenshot; a failing step does not stop the
 * rest). QA owner 2026-11-26: "cover all the available functionality in the application".
 * Covers TC-SBLSYL-REG-001/002/003/005/006 (rule form), 009/010 Lot + device-level rules, 001/016/017 Final Test,
 * 011 NULL storage, 012/013/014 edit + version prompt + cancel, 015 template filters, 021 Edit Settings save,
 * 027 Hold/Release, 028 delete. Creates only SBLSYL-REG-* rules.
 * Evidence: reports/sbl-syl-recon/remaining/NN-<step>.png + log.json
 */
import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';

const OUT = 'reports/sbl-syl-recon/remaining';
const EMAIL = 'muhammad.idrees@yieldwerx.com';
const log: Record<string, unknown>[] = [];
let n = 0;
async function step(page: Page, name: string, fn: () => Promise<unknown>): Promise<void> {
  const tag = `${String(++n).padStart(2, '0')}-${name}`;
  let error: string | null = null;
  let result: unknown = null;
  try {
    result = await fn();
  } catch (e) {
    error = (e as Error).message.split('\n')[0] ?? String(e);
  }
  await page.waitForTimeout(1000);
  const messages = await page.locator('.toast, .alert, .bootbox-body, .modal-body p').filter({ visible: true }).allInnerTexts().catch(() => []);
  await page.screenshot({ path: `${OUT}/${tag}.png`, fullPage: true }).catch(() => undefined);
  log.push({ step: tag, error, result, messages: messages.map((m) => m.trim().replace(/\s+/g, ' ')).filter(Boolean) });
  fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1));
  console.log(`[${tag}] ${error ? 'ERROR ' + error : 'ok'} | msgs ${JSON.stringify(messages).slice(0, 200)} | ${(JSON.stringify(result) ?? '').slice(0, 500)}`);
}
const modal = (page: Page) => page.locator('.modal:has(#Rule_Name)').first();
const tab = (page: Page, name: string) => modal(page).locator('.nav-tabs a').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first();
const opts = (page: Page, id: string) => modal(page).locator(`select#${id}`).evaluate((s: HTMLSelectElement) => [...s.options].map((o) => o.text.trim()));
const selected = (page: Page, id: string) => modal(page).locator(`select#${id}`).evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim() ?? '');
async function openNew(page: Page): Promise<void> {
  await page.goto('/SBYL/index');
  await page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
  await modal(page).waitFor({ state: 'visible', timeout: 30_000 });
}
async function cancel(page: Page): Promise<void> {
  await modal(page).locator('input[value="Cancel"], button:has-text("Cancel")').filter({ visible: true }).first().click().catch(() => page.keyboard.press('Escape'));
  await page.waitForTimeout(1500);
}
async function pick(page: Page, id: string, label?: string): Promise<string> {
  await page.waitForFunction((i) => [...((document.querySelector(`.modal select#${i}`) as HTMLSelectElement | null)?.options ?? [])].length > 0, id, { timeout: 30_000 });
  const all = await opts(page, id);
  const choice = label ?? all.find((o) => o && !/select/i.test(o)) ?? '';
  await modal(page).locator(`select#${id}`).selectOption({ label: choice });
  await page.waitForTimeout(2500);
  return choice;
}
async function params(page: Page, p: { facility: string; wc?: string; device?: string; tp?: string }): Promise<Record<string, string>> {
  await tab(page, 'Parameter').click();
  return { facility: await pick(page, 'Facility', p.facility), wc: await pick(page, 'Work_Center', p.wc), device: await pick(page, 'Device', p.device), tp: await pick(page, 'Test_Program', p.tp) };
}
async function tickBins(page: Page, bins: string[] | 'first-pass-and-fail'): Promise<string[]> {
  const rows = modal(page).locator('#BinsGrid tr.jqgrow');
  const k = await rows.count();
  const picked: string[] = [];
  let pass = false;
  let fail = false;
  for (let i = 0; i < k; i++) {
    const c = (await rows.nth(i).locator('td').allInnerTexts()).map((x) => x.trim());
    const want = bins === 'first-pass-and-fail' ? (c[4] === 'P' && !pass) || (c[4] === 'F' && !fail) : bins.includes(c[2] ?? '');
    if (want) {
      await rows.nth(i).locator('input[type=checkbox]').first().check();
      picked.push(`${c[2]}:${c[4]}`);
      if (c[4] === 'P') pass = true;
      if (c[4] === 'F') fail = true;
    }
  }
  return picked;
}
async function saveRule(page: Page, name: string, extra?: (p: Page) => Promise<void>): Promise<unknown> {
  await tab(page, 'General').click();
  await modal(page).locator('#Rule_Name').fill(name);
  await modal(page).locator('#Description').fill('SBL/SYL regression (remaining functions)');
  if (extra) await extra(page);
  await tab(page, 'SBL').click();
  await modal(page).locator('#EmailsForSBL1').fill(EMAIL);
  await modal(page).locator('#EmailsForSBL2').fill(EMAIL).catch(() => undefined);
  await tab(page, 'SYL').click();
  await modal(page).locator('#EmailsForSYL1').fill(EMAIL);
  await modal(page).locator('#EmailsForSYL2').fill(EMAIL).catch(() => undefined);
  await modal(page).locator('input[value="Save"], button:has-text("Save")').filter({ visible: true }).first().click();
  await page.waitForTimeout(5000);
  return query(`select ID, Rule_Name, MonitorBy, IsDeviceRule, Facility, Work_Center, Device, Test_Program, PassBinNumbers, FailBinNumbers, Status from SBYL_Rules where Rule_Name='${name}'`);
}
async function execute(page: Page, name: string): Promise<unknown> {
  await page.goto('/SBYL/index');
  await page.waitForTimeout(3000);
  await page.locator('tr.jqgrow', { hasText: name }).first().getByText('EXECUTE', { exact: true }).first().click();
  await page.waitForTimeout(25_000);
  await page.reload();
  await page.waitForTimeout(3000);
  return {
    row: ((await page.locator('tr.jqgrow', { hasText: name }).first().innerText()) ?? '').replace(/\s+/g, ' '),
    templates: query(`select t.Id, t.Type, t.Name from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name='${name}'`),
  };
}

test('SBL/SYL remaining functions', async ({ page }) => {
  test.setTimeout(90 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  page.on('dialog', (d) => {
    log.push({ dialog: d.message() });
    void d.accept();
  });

  // ---- rule form (001, 002, 003, 005, 006)
  await step(page, 'form-final-test-facility', async () => {
    await openNew(page);
    const p = await params(page, { facility: 'FINAL TEST' });
    return { p, monitorBy: await opts(page, 'MonitorBy'), monitorSel: await selected(page, 'MonitorBy'), screenType: await modal(page).locator('select[id^="TemplateTypesBy"]').filter({ visible: true }).first().evaluate((s: HTMLSelectElement) => ({ id: s.id, sel: s.selectedOptions[0]?.text, all: [...s.options].map((o) => o.text) })), includeInYield: await modal(page).getByText(/Include in Yield/i).count(), mes: await modal(page).getByText(/MES Integration/i).count() };
  });
  await cancel(page);
  await step(page, 'form-wafer-sort-facility', async () => {
    await openNew(page);
    const p = await params(page, { facility: 'CUSTOMER X', wc: 'WAFER SORT', device: '4670', tp: 'PREBAKE' });
    return { p, monitorBy: await opts(page, 'MonitorBy'), waferTypes: await opts(page, 'TemplateTypesByWafer'), yieldOn: await opts(page, 'YieldCalculationOn') };
  });
  await step(page, 'form-monitor-unchecked-grays-tab', async () => {
    const out: Record<string, unknown> = {};
    for (const [t, cb] of [['SBL', '#IsExecuteSBL1'], ['SYL', '#IsExecuteSYL1']] as const) {
      await tab(page, t).click();
      const box = modal(page).locator(cb);
      out[`${t}-checkbox-label`] = await box.evaluate((e) => (e.closest('label')?.textContent ?? e.parentElement?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40));
      await box.uncheck();
      await page.waitForTimeout(800);
      out[`${t}-unchecked-enabled`] = await modal(page).locator('.tab-pane.active input:not([type=checkbox]), .tab-pane.active button, .tab-pane.active input[type=button]').evaluateAll((es) => es.filter((e) => (e as HTMLElement).getBoundingClientRect().width > 0).map((e) => `${e.id || (e as HTMLInputElement).value}:${!(e as HTMLInputElement).disabled && !(e as HTMLInputElement).readOnly}`));
      await box.check();
    }
    return out;
  });
  await step(page, 'form-sigma-user-values', async () => {
    const out: Record<string, string> = {};
    await tab(page, 'SBL').click();
    for (const [id, v] of [['SBLSignamValue', '2.5'], ['SBL2SignamValue', '3.5']] as const) {
      await modal(page).locator(`#${id}`).fill(v);
      out[id] = await modal(page).locator(`#${id}`).inputValue();
    }
    await tab(page, 'SYL').click();
    for (const [id, v] of [['SYLSignamValue', '-2.5'], ['SYL2SignamValue', '-3.5']] as const) {
      await modal(page).locator(`#${id}`).fill(v);
      out[id] = await modal(page).locator(`#${id}`).inputValue();
    }
    return out;
  });
  await cancel(page);

  // ---- 009/010: Lot and device-level rules, created + executed
  for (const v of [
    { name: 'SBLSYL-REG-CX-LOT', monitor: 'Lot', device: false },
    { name: 'SBLSYL-REG-CX-WAFER-DEV', monitor: 'Wafer', device: true },
  ]) {
    await step(page, `create-${v.name}`, async () => {
      await openNew(page);
      await params(page, { facility: 'CUSTOMER X', wc: 'WAFER SORT', device: '4670', tp: 'PREBAKE' });
      const bins = await tickBins(page, ['0', '1', '2']);
      await modal(page).locator('select#MonitorBy').selectOption({ label: v.monitor });
      await page.waitForTimeout(1500);
      if (v.device) await modal(page).locator('#IsDeviceRule').check();
      return { bins, saved: await saveRule(page, v.name) };
    });
    await step(page, `execute-${v.name}`, async () => execute(page, v.name));
  }

  // ---- 001/016/017: Final Test rule (screen monitoring)
  await step(page, 'create-SBLSYL-REG-FT-SCREEN', async () => {
    await openNew(page);
    const p = await params(page, { facility: 'FINAL TEST' });
    const bins = await tickBins(page, 'first-pass-and-fail');
    return { p, bins, saved: await saveRule(page, 'SBLSYL-REG-FT-SCREEN') };
  });
  await step(page, 'execute-SBLSYL-REG-FT-SCREEN', async () => execute(page, 'SBLSYL-REG-FT-SCREEN'));
  await step(page, 'template-grid-ft-work-center-and-view-chart', async () => {
    const t = query(`select t.Id from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name='SBLSYL-REG-FT-SCREEN'`);
    await page.goto('/Spc/SBLSYLTemplateReport');
    await page.waitForTimeout(5000);
    const rows = await page.locator('tr.jqgrow').filter({ hasText: /FINAL TEST/ }).evaluateAll((rs) => rs.map((r) => (r.textContent ?? '').replace(/\s+/g, ' ').slice(0, 200)));
    let chart = '';
    if (t[0]) {
      await page.goto(`/Spc/Index?rs=local&p2=${String(t[0].Id)}&RequestType=ViewChart&isSpc=False`);
      await page.waitForTimeout(15_000);
      chart = await page.locator('body').innerText().then((s) => (s.match(/Device Name[\s\S]{0,400}/)?.[0] ?? '').replace(/\s+/g, ' '));
    }
    return { templates: t, rows, chart };
  });

  // ---- 015: template grid filters + Reset
  await step(page, 'template-filters-and-reset', async () => {
    await page.goto('/Spc/SBLSYLTemplateReport');
    await page.waitForTimeout(5000);
    const before = await page.locator('tr.jqgrow').count();
    const found = await page.evaluate(() => {
      const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
      if (!s) return 'no #SelectedDevices';
      for (const o of [...s.options]) o.selected = o.text.trim() === '4670';
      s.dispatchEvent(new Event('change', { bubbles: true }));
      return [...s.selectedOptions].map((o) => o.text);
    });
    await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).filter({ visible: true }).first().click().catch(() => undefined);
    await page.waitForTimeout(5000);
    const after = await page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => r.querySelectorAll('td')[4]?.textContent?.trim()));
    await page.getByRole('button', { name: 'Reset' }).or(page.locator('input[value="Reset"]')).filter({ visible: true }).first().click().catch(() => undefined);
    await page.waitForTimeout(5000);
    return { before, devicesSelected: found, devicesShownAfterSearch: after, afterReset: await page.locator('tr.jqgrow').count() };
  });

  // ---- 021: Edit (Update) Settings save on the suite SBL template
  await step(page, 'update-settings-save', async () => {
    const t = query(`select top 1 t.Id from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name='SBLSYL-REG-CX-RULE' and t.Type like 'SBL%'`)[0]!;
    const id = String(t.Id);
    await page.goto(`/Spc/Index?rs=local&p2=${id}&RequestType=UpdateSettings&isSpc=False`);
    await page.waitForTimeout(10_000);
    await page.locator('#SpcTemplate_MaxPointsToDraw').fill('5');
    await page.getByRole('button', { name: /Save/i }).or(page.locator('input[value*="Save"]')).filter({ visible: true }).first().click();
    await page.waitForTimeout(6000);
    const db = query(`select MaxPointsToDraw from SpcTemplate where Id=${id}`);
    await page.goto(`/Spc/Index?rs=local&p2=${id}&RequestType=ViewChart&isSpc=False`);
    await page.waitForTimeout(15_000);
    const drawn = await page.evaluate(() => {
      type HC = { charts: ({ series: { name: string; points: { y: number | null }[] }[] } | undefined)[] };
      const c = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
      return c?.series.find((s) => s.name === 'NewSeries')?.points.filter((p) => p.y !== null).length ?? null;
    });
    // restore 25
    await page.goto(`/Spc/Index?rs=local&p2=${id}&RequestType=UpdateSettings&isSpc=False`);
    await page.waitForTimeout(10_000);
    await page.locator('#SpcTemplate_MaxPointsToDraw').fill('25');
    await page.getByRole('button', { name: /Save/i }).or(page.locator('input[value*="Save"]')).filter({ visible: true }).first().click();
    await page.waitForTimeout(5000);
    return { savedMaxPoints: db, drawnWithMax5: drawn, restored: query(`select MaxPointsToDraw from SpcTemplate where Id=${id}`) };
  });

  // ---- 012/013/014: edit (version prompt), grid columns, cancel
  await step(page, 'rule-grid-columns', async () => {
    await page.goto('/SBYL/index');
    await page.waitForTimeout(4000);
    const visible = await page.locator('.ui-jqgrid-htable th').filter({ visible: true }).allInnerTexts();
    await page.getByText('Columns', { exact: true }).filter({ visible: true }).first().click().catch(() => undefined);
    await page.waitForTimeout(1500);
    const chooser = await page.locator('.ui-dialog, .modal').filter({ visible: true }).allInnerTexts().catch(() => []);
    await page.keyboard.press('Escape');
    return { visible: visible.map((v) => v.trim()).filter(Boolean), chooser: chooser.map((c) => c.replace(/\s+/g, ' ').slice(0, 600)) };
  });
  await step(page, 'rule-edit-cancel-saves-nothing', async () => {
    const before = query(`select * from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-LOT'`)[0];
    await page.goto('/SBYL/index');
    await page.waitForTimeout(3000);
    await page.locator('tr.jqgrow', { hasText: 'SBLSYL-REG-CX-LOT' }).first().locator('td').nth(1).locator('button').first().click();
    await modal(page).waitFor({ state: 'visible' });
    await modal(page).locator('#Description').fill('changed then cancelled');
    await cancel(page);
    const after = query(`select * from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-LOT'`)[0];
    return { unchanged: JSON.stringify(before) === JSON.stringify(after), description: after?.Description };
  });
  await step(page, 'rule-edit-save-version-prompt', async () => {
    const before = query(`select ID, Description, Version, ModifiedBy, ModifiedOn from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-LOT'`);
    await page.goto('/SBYL/index');
    await page.waitForTimeout(3000);
    await page.locator('tr.jqgrow', { hasText: 'SBLSYL-REG-CX-LOT' }).first().locator('td').nth(1).locator('button').first().click();
    await modal(page).waitFor({ state: 'visible' });
    await modal(page).locator('#Description').fill('edited by regression');
    await tab(page, 'Parameter').click();
    await page.waitForTimeout(6000);
    const binsShown = await modal(page).locator('#BinsGrid tr.jqgrow').count();
    if (binsShown) await tickBins(page, ['0', '1', '2']);
    await modal(page).locator('input[value="Save"], button:has-text("Save")').filter({ visible: true }).first().click();
    await page.waitForTimeout(3000);
    const prompt = await page.locator('.bootbox, .modal').filter({ visible: true }).filter({ hasNot: page.locator('#Rule_Name') }).allInnerTexts().catch(() => []);
    await page.locator('.bootbox button, .modal button').filter({ hasText: /^(OK|Yes|Confirm)$/i }).filter({ visible: true }).first().click().catch(() => undefined);
    await page.waitForTimeout(5000);
    const stillOpen = await modal(page).isVisible().catch(() => false);
    if (stillOpen) await cancel(page);
    return { binsShownInEdit: binsShown, prompt: prompt.map((p) => p.replace(/\s+/g, ' ').slice(0, 300)), stillOpen, before, after: query(`select ID, Description, Version, ModifiedBy, ModifiedOn from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-LOT'`) };
  }).catch(() => undefined);

  // ---- 027: Hold / Release from the Wafer Processed List Per Device (dashboard, row click)
  await step(page, 'dashboard-hold-release', async () => {
    await page.goto('/Dashboard/IndexSbyl?isSpc=False');
    await page.waitForTimeout(4000);
    await page.evaluate(() => {
      const el = document.querySelector('#FromDate') as HTMLInputElement | null;
      const jq = (window as unknown as { $?: (e: Element) => { datepicker?: (a: string, b: Date) => void } }).$;
      try {
        if (el) jq?.(el).datepicker?.('setDate', new Date(2022, 0, 1));
      } catch {
        /* plain input */
      }
      if (el) el.value = '01/01/2022';
    });
    await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).filter({ visible: true }).first().click();
    await page.waitForTimeout(6000);
    await page.locator('tr.jqgrow', { hasText: 'SBLSYL-REG-CX-RULE' }).first().click();
    await page.waitForTimeout(15_000);
    const list = page.locator('table').filter({ hasText: 'Lot ID' }).filter({ visible: true }).last();
    const headers = await page.locator('.ui-jqgrid-htable th').filter({ visible: true }).allInnerTexts();
    const holdButtons = await page.getByText(/^\s*Hold\s*$/i).filter({ visible: true }).count();
    const out: Record<string, unknown> = { headers: headers.map((h) => h.trim()).filter(Boolean), holdButtons, listRows: await list.locator('tr').count().catch(() => 0) };
    if (holdButtons) {
      await page.getByText(/^\s*Hold\s*$/i).filter({ visible: true }).first().click();
      await page.waitForTimeout(5000);
      out.afterHold = await page.locator('.bootbox, .modal, .toast').filter({ visible: true }).allInnerTexts().catch(() => []);
      out.holdData = query(`select top 5 * from SBYL_Rules_HoldData order by 1 desc`);
      await page.locator('.bootbox button, .modal button').filter({ hasText: /^(OK|Yes|Close)$/i }).filter({ visible: true }).first().click().catch(() => undefined);
      await page.waitForTimeout(3000);
      const rel = page.getByText(/^\s*Release\s*$/i).filter({ visible: true });
      out.releaseButtons = await rel.count();
      if (await rel.count()) {
        await rel.first().click();
        await page.waitForTimeout(5000);
        out.afterRelease = await page.locator('.bootbox, .modal, .toast').filter({ visible: true }).allInnerTexts().catch(() => []);
        out.holdDataAfterRelease = query(`select top 5 * from SBYL_Rules_HoldData order by 1 desc`);
      }
    }
    return out;
  });

  // ---- 028: delete a suite rule through the UI (the Lot rule)
  await step(page, 'rule-delete', async () => {
    await page.goto('/SBYL/index');
    await page.waitForTimeout(3000);
    const row = page.locator('tr.jqgrow', { hasText: 'SBLSYL-REG-CX-LOT' }).first();
    await row.locator('td').last().locator('button, a, i, span').first().click().catch(async () => row.locator('[title*="Delete" i], .fa-trash, .glyphicon-trash').first().click());
    await page.waitForTimeout(2500);
    const confirm = await page.locator('.bootbox, .modal').filter({ visible: true }).allInnerTexts().catch(() => []);
    await page.locator('.bootbox button, .modal button').filter({ hasText: /^(OK|Yes|Delete|Confirm)$/i }).filter({ visible: true }).first().click().catch(() => undefined);
    await page.waitForTimeout(5000);
    await page.reload();
    await page.waitForTimeout(3000);
    return { confirm: confirm.map((c) => c.replace(/\s+/g, ' ').slice(0, 200)), inGrid: await page.locator('tr.jqgrow', { hasText: 'SBLSYL-REG-CX-LOT' }).count(), db: query(`select ID, Rule_Name, IsActive from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-LOT'`), templates: query(`select count(*) n from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name='SBLSYL-REG-CX-LOT'`) };
  });
});
