/**
 * Page objects of the yieldWerx Web SBL/SYL module (Closed Loop Monitoring > SBL/SYL). Locators and actions only, no
 * assertions. Every locator was harvested on build 4.2.27.22023 during the headed recon of 2026-11-26
 * (web-modules/gdbn/reports/sbl-syl-recon/). The app has no data-testid; controls carry stable HTML ids.
 */
import type { Locator, Page } from '@playwright/test';
import { currentUser } from '@core/currentUser';

export interface RuleOptions {
  name: string;
  description?: string;
  facility: string;
  workCenter?: string;
  device?: string;
  testProgram?: string;
  /** Bin# values to tick, or 'first-pass-and-fail' for the first P and the first F bin of the grid */
  bins: string[] | 'first-pass-and-fail';
  monitorBy?: 'Wafer' | 'Lot';
  deviceLevel?: boolean;
  monitorSbl?: boolean;
  monitorSyl?: boolean;
  sblRobust?: boolean;
  sylRobust?: boolean;
  initialSylMean?: string;
  initialSylStdev?: string;
  email: string;
}

export class SblSylRulesPage {
  constructor(private readonly page: Page) {}
  readonly dialog = (): Locator => this.page.locator('.modal:has(#Rule_Name)').first();
  tab(name: 'General' | 'Parameter' | 'SBL' | 'SYL'): Locator {
    return this.dialog().locator('.nav-tabs a').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first();
  }
  row(rule: string): Locator {
    // exact Rule Name cell: a substring match also hits SBLSYL-REG-CX-WAFER-DEV for SBLSYL-REG-CX-WAFER (2026-11-27)
    const exact = new RegExp(`^\\s*${rule.replace(/[^A-Za-z0-9-]/g, '\\$&')}\\s*$`);
    return this.page.locator('tr.jqgrow').filter({ has: this.page.locator('td').filter({ hasText: exact }) }).first();
  }
  async open(): Promise<void> {
    await this.page.goto('/SBYL/index');
    await this.page.locator('tr.jqgrow, .ui-jqgrid').first().waitFor({ state: 'attached', timeout: 60_000 });
  }
  async openNew(): Promise<void> {
    await this.open();
    await this.page.getByText('New SBL/SYL Rule', { exact: true }).filter({ visible: true }).first().click();
    await this.dialog().waitFor({ state: 'visible', timeout: 30_000 });
  }
  async select(id: string, label?: string): Promise<string> {
    await this.page.waitForFunction((i) => [...((document.querySelector(`.modal select#${i}`) as HTMLSelectElement | null)?.options ?? [])].length > 0, id, { timeout: 30_000 });
    const sel = this.dialog().locator(`select#${id}`);
    const current = (): Promise<string> => sel.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim() ?? '');
    let choice = '';
    // a cascade reload can replace the list (and the selection) after a pick: re-select until the choice sticks
    for (let attempt = 0; attempt < 4; attempt++) {
      if (label) await this.page.waitForFunction(([i, l]) => [...((document.querySelector(`.modal select#${i}`) as HTMLSelectElement | null)?.options ?? [])].some((o) => o.text.trim() === l), [id, label] as const, { timeout: 30_000 }).catch(() => undefined);
      const all = await this.options(id);
      choice = label ?? all.find((o) => o && !/select/i.test(o)) ?? '';
      await sel.selectOption({ label: choice });
      // the Parameter lists are list boxes and the app reads the CLICKED item: with selectOption only, Calculate
      // (GetBinInfos) was sent with testprograms=POSTBAKE while PREBAKE showed selected (2026-11-27)
      const isListBox = await sel.evaluate((s: HTMLSelectElement) => s.multiple || s.size > 1);
      if (isListBox) await sel.locator('option').filter({ hasText: new RegExp(`^\\s*${choice.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) }).first().click().catch(() => undefined);
      await this.page.waitForTimeout(2500);
      if ((await current()) === choice) break;
    }
    return choice;
  }
  options(id: string): Promise<string[]> {
    return this.dialog().locator(`select#${id}`).evaluate((s: HTMLSelectElement) => [...s.options].map((o) => o.text.trim()));
  }
  /** the visible "Monitor By :" drop down (Wafer Sort: #MonitorBy; Final Test shows its own Screen select) */
  visibleSelectAfter(label: string): Locator {
    return this.dialog().locator(`xpath=.//*[normalize-space(text())="${label}"]/following::select[1]`).first();
  }
  async parameters(o: Pick<RuleOptions, 'facility' | 'workCenter' | 'device' | 'testProgram'>): Promise<Record<string, string>> {
    await this.tab('Parameter').click();
    return {
      facility: await this.select('Facility', o.facility),
      workCenter: await this.select('Work_Center', o.workCenter),
      device: await this.select('Device', o.device),
      testProgram: await this.select('Test_Program', o.testProgram),
    };
  }
  /** ticks bins by the Bin# column (cell 2); returns "bin:P/F" of the ticked rows */
  async tickBins(bins: RuleOptions['bins']): Promise<string[]> {
    const rows = this.dialog().locator('#BinsGrid tr.jqgrow');
    // the Bins grid loads asynchronously after the test program is chosen: wait for its rows (race seen 2026-11-27)
    await rows.first().waitFor({ state: 'attached', timeout: 30_000 }).catch(() => undefined);
    // ... and until it stops redrawing (row count stable for 1.5 s)
    let last = -1;
    for (let i = 0; i < 20; i++) {
      const n = await rows.count();
      if (n > 0 && n === last) break;
      last = n;
      await this.page.waitForTimeout(1500);
    }
    const picked: string[] = [];
    const wanted: string[] = [];
    let pass = false;
    let fail = false;
    const k = await rows.count();
    for (let i = 0; i < k; i++) {
      const c = (await rows.nth(i).locator('td').allInnerTexts()).map((x) => x.trim());
      const want = bins === 'first-pass-and-fail' ? (c[4] === 'P' && !pass) || (c[4] === 'F' && !fail) : bins.includes(c[2] ?? '');
      if (!want) continue;
      await rows.nth(i).locator('input[type=checkbox]').first().check();
      picked.push(`${c[2]}:${c[4]}`);
      wanted.push(c[2] ?? '');
      if (c[4] === 'P') pass = true;
      if (c[4] === 'F') fail = true;
    }
    // a late redraw can drop a tick: re-tick any wanted bin that is no longer ticked
    for (let attempt = 0; attempt < 3; attempt++) {
      await this.page.waitForTimeout(1000);
      let fixed = 0;
      for (let i = 0; i < (await rows.count()); i++) {
        const bin = ((await rows.nth(i).locator('td').nth(2).innerText().catch(() => '')) ?? '').trim();
        const cb = rows.nth(i).locator('input[type=checkbox]').first();
        if (wanted.includes(bin) && !(await cb.isChecked().catch(() => true))) {
          await cb.check();
          fixed++;
        }
      }
      if (!fixed) break;
    }
    return picked;
  }
  /** binds Calculate on the active tab and returns the green limit text and the Wafer Bins Details rows */
  private lastDetails: string[] = [];
  async calculate(): Promise<{ green: string[]; details: string[] }> {
    await this.dialog().locator('input[value="Calculate"]').filter({ visible: true }).first().click();
    const pop = this.page.locator('.modal').filter({ hasText: /Bins Details/ }).filter({ visible: true }).filter({ hasNot: this.page.locator('#Rule_Name') }).last();
    let details: string[] = [];
    if (await pop.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false)) {
      await this.page.waitForTimeout(1500);
      // the dialog is reused: when a second Calculate (e.g. robust after standard) is clicked, wait until its
      // contents differ from the previous ones instead of reading the stale table (TC-008, 2026-11-27)
      const read = (): Promise<string[]> => pop.locator('tr').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').trim()).join(' | ')).filter((x) => x.replace(/[ |]/g, '')));
      details = await read();
      for (let i = 0; i < 20 && this.lastDetails.length && details.join('|') === this.lastDetails.join('|'); i++) {
        await this.page.waitForTimeout(500);
        details = await read();
      }
      this.lastDetails = details;
      await pop.locator('.close, [data-dismiss=modal]').filter({ visible: true }).first().click().catch(async () => this.page.keyboard.press('Escape'));
    } else {
      await this.page.waitForTimeout(3000);
    }
    const green = await this.dialog().getByText(/S[BY]L1\s*:/).filter({ visible: true }).allInnerTexts().catch(() => []);
    return { green: green.map((g) => g.split('\n')[0]!.trim()), details };
  }
  async fillRule(o: RuleOptions): Promise<{ bins: string[]; sbl: { green: string[]; details: string[] }; syl: { green: string[]; details: string[] } }> {
    await this.tab('General').click();
    await this.dialog().locator('#Rule_Name').fill(o.name);
    await this.dialog().locator('#Description').fill(o.description ?? 'SBL/SYL regression suite');
    await this.parameters(o);
    const bins = await this.tickBins(o.bins);
    if (o.monitorBy && o.monitorBy !== 'Wafer') {
      await this.dialog().locator('select#MonitorBy').selectOption({ label: o.monitorBy });
      await this.page.waitForTimeout(1500);
    }
    if (o.deviceLevel) await this.dialog().locator('#IsDeviceRule').check();
    let sbl = { green: [] as string[], details: [] as string[] };
    let syl = { green: [] as string[], details: [] as string[] };
    await this.tab('SBL').click();
    if (o.monitorSbl === false) await this.dialog().locator('#IsExecuteSBL1').uncheck();
    else {
      await this.dialog().locator('#EmailsForSBL1').fill(o.email);
      await this.dialog().locator('#EmailsForSBL2').fill(o.email);
      if (o.sblRobust) await this.dialog().locator('#IsSblRobustStatisticsCalculation').check();
      sbl = await this.calculate();
    }
    await this.tab('SYL').click();
    if (o.monitorSyl === false) await this.dialog().locator('#IsExecuteSYL1').uncheck();
    else {
      if (o.sylRobust) await this.dialog().locator('#IsSylRobustStatisticsCalculation').check();
      else {
        if (o.initialSylMean) await this.dialog().locator('#InitialSYLMeanValue').fill(o.initialSylMean);
        if (o.initialSylStdev) await this.dialog().locator('#InitialSYLStdevValue').fill(o.initialSylStdev);
      }
      await this.dialog().locator('#EmailsForSYL1').fill(o.email);
      await this.dialog().locator('#EmailsForSYL2').fill(o.email);
      syl = await this.calculate();
    }
    return { bins, sbl, syl };
  }
  async save(): Promise<void> {
    // QA owner rule (2026-11-26): every e-mail field carries the owner's address; an empty one also blocks Save
    for (const id of ['EmailsForSBL1', 'EmailsForSBL2', 'EmailsForSYL1', 'EmailsForSYL2']) {
      const f = this.dialog().locator(`#${id}`);
      const enabled = await f.evaluate((e) => !(e as HTMLInputElement).disabled).catch(() => false);
      if (enabled && !(await f.inputValue().catch(() => 'x'))) await f.evaluate((e, v) => ((e as HTMLInputElement).value = v), currentUser().email);
    }
    await this.dialog().locator('input[value="Save"], button:has-text("Save")').filter({ visible: true }).first().click();
    // read whatever the app answers (validation or success) so a refused Save is reported, not silently skipped
    let msg = '';
    for (let i = 0; i < 40 && !msg; i++) {
      msg = (await this.page.locator('.toast, .alert, .bootbox-body, .gritter-item, .notify, [class*="toast"], .field-validation-error, .error').filter({ visible: true }).allInnerTexts().catch((): string[] => [])).join(' ').replace(/\s+/g, ' ').trim();
      if (!msg) await this.page.waitForTimeout(250);
    }
    this.lastSaveMessage = msg;
    console.log(`[save] ${msg || '(no message)'}`);
    await this.page.waitForTimeout(4000);
  }
  lastSaveMessage = '';
  async cancel(): Promise<void> {
    await this.dialog().locator('input[value="Cancel"], button:has-text("Cancel")').filter({ visible: true }).first().click().catch(() => this.page.keyboard.press('Escape'));
    await this.page.waitForTimeout(1500);
  }
  async execute(rule: string): Promise<string> {
    await this.open();
    await this.row(rule).getByText('EXECUTE', { exact: true }).first().click();
    // the success toast is short-lived: poll from the click instead of reading once after a delay
    let msg = '';
    for (let i = 0; i < 60 && !msg; i++) {
      msg = (await this.page.locator('.toast, .alert, .bootbox-body, .gritter-item, .notify, [class*="toast"]').filter({ visible: true }).allInnerTexts().catch((): string[] => [])).join(' ').replace(/\s+/g, ' ').trim();
      if (!msg) await this.page.waitForTimeout(250);
    }
    await this.page.waitForTimeout(20_000);
    return msg;
  }
  async edit(rule: string): Promise<void> {
    await this.open();
    await this.row(rule).locator('td').nth(1).locator('button').first().click();
    await this.dialog().waitFor({ state: 'visible', timeout: 30_000 });
  }
  async rowCells(rule: string): Promise<string[]> {
    // the jqGrid container exists before its rows arrive: wait for the rule's row itself
    await this.row(rule).waitFor({ state: 'visible', timeout: 60_000 });
    return (await this.row(rule).locator('td').allInnerTexts()).map((c) => c.trim());
  }
  async delete(rule: string): Promise<string[]> {
    await this.open();
    await this.row(rule).locator('td').last().locator('button, a, i, span').first().click();
    await this.page.waitForTimeout(2500);
    const shown = await this.page.locator('.bootbox, .modal, .toast, .alert').filter({ visible: true }).allInnerTexts().catch((): string[] => []);
    await this.page.locator('.bootbox button, .modal button').filter({ hasText: /^(OK|Yes|Delete|Confirm)$/i }).filter({ visible: true }).first().click().catch(() => undefined);
    await this.page.waitForTimeout(4000);
    shown.push(...(await this.page.locator('.toast, .alert').filter({ visible: true }).allInnerTexts().catch((): string[] => [])));
    return shown.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
}

export class SblSylTemplatePage {
  constructor(private readonly page: Page) {}
  async open(): Promise<void> {
    await this.page.goto('/Spc/SBLSYLTemplateReport');
    await this.page.waitForTimeout(4000);
  }
  rows(): Locator {
    return this.page.locator('tr.jqgrow');
  }
  async selectDevices(devices: string[] | 'All'): Promise<string[]> {
    return this.page.evaluate((want) => {
      const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
      if (!s) return [];
      for (const o of [...s.options]) o.selected = want === 'All' || want.includes(o.text.trim());
      s.dispatchEvent(new Event('change', { bubbles: true }));
      return [...s.selectedOptions].map((o) => o.text.trim());
    }, devices);
  }
  async search(): Promise<void> {
    await this.page.getByRole('button', { name: 'Search' }).or(this.page.locator('input[value="Search"]')).filter({ visible: true }).first().click();
    await this.page.waitForTimeout(3000);
    // the jqGrid reloads asynchronously: wait for its loading overlay to go and the row count to settle
    await this.page.locator('.loading.ui-state-default, [id^="load_"]').filter({ visible: true }).first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
    // the page-level "Loading..." overlay can stay for minutes on this grid (2026-11-27): wait it out
    const t0 = Date.now();
    await this.page.getByText('Loading...', { exact: true }).filter({ visible: true }).first().waitFor({ state: 'hidden', timeout: 180_000 }).catch(() => undefined);
    if (Date.now() - t0 > 20_000) console.log(`[templates] grid "Loading..." took ${Math.round((Date.now() - t0) / 1000)} s`);
    // the grid pages at 10 rows: show 100 so every template of the search is on screen (run 5: 12 templates, 2 pages)
    const size = this.page.locator('select.ui-pg-selbox').filter({ visible: true }).first();
    if ((await size.count()) && (await size.inputValue()) !== '100') {
      await size.selectOption('100');
      await this.page.waitForTimeout(3000);
      await this.page.getByText('Loading...', { exact: true }).filter({ visible: true }).first().waitFor({ state: 'hidden', timeout: 180_000 }).catch(() => undefined);
    }
    let last = -1;
    for (let i = 0; i < 20; i++) {
      const n = await this.page.locator('tr.jqgrow').filter({ visible: true }).count();
      if (n === last && n > 0) break;
      last = n;
      await this.page.waitForTimeout(1500);
    }
  }
  async reset(): Promise<void> {
    await this.page.getByRole('button', { name: 'Reset' }).or(this.page.locator('input[value="Reset"]')).filter({ visible: true }).first().click();
    await this.page.waitForTimeout(5000);
  }
  actionsOf(templateId: number): Locator {
    return this.page.locator('tr.jqgrow', { has: this.page.locator(`td[aria-describedby$="_Id"]`, { hasText: new RegExp(`^${templateId}$`) }) }).first();
  }
}

export interface ChartHeader {
  lots: number;
  wafers: number;
  units: number;
  other: number;
  average: string;
  occ1: number;
  occ2: number;
  text: string;
}
export class SblSylChartPage {
  constructor(private readonly page: Page) {}
  async viewChart(templateId: number): Promise<void> {
    // the same URL the template grid's "View Chart" link opens
    await this.page.goto(`/Spc/Index?rs=local&p2=${templateId}&RequestType=ViewChart&isSpc=False`);
    await this.page.locator('#btn-refresh-charts').waitFor({ state: 'visible', timeout: 120_000 });
    await this.page.waitForTimeout(12_000);
  }
  async updateSettings(templateId: number): Promise<void> {
    await this.page.goto(`/Spc/Index?rs=local&p2=${templateId}&RequestType=UpdateSettings&isSpc=False`);
    await this.page.locator('#SpcTemplate_MaxPointsToDraw').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 120_000 });
  }
  async openRealtime(): Promise<void> {
    await this.page.goto('/sbyl/RealTimeSpc?isSpc=False');
    await this.page.locator('#btn-refresh-charts').waitFor({ state: 'visible', timeout: 120_000 });
    await this.page.waitForTimeout(12_000);
  }
  /** chart header; with a template id it is read from that template's own panel (the Realtime page shows several) */
  async header(templateId?: number): Promise<ChartHeader> {
    const scope = templateId ? this.page.locator(`#ChartPanel_${templateId}`).filter({ visible: true }).first() : this.page.locator('body');
    const grab = (t: string): string => (t.match(/Device Name[\s\S]{0,700}/)?.[0] ?? '').replace(/\s+/g, ' ');
    let text = grab(await scope.innerText().catch(() => ''));
    // the header may sit outside the panel on the single-template View Chart page: fall back to the whole page
    if (!text) text = grab(await this.page.locator('body').innerText());
    const num = (re: RegExp): number => Number((text.match(re)?.[1] ?? 'NaN').replace(/,/g, ''));
    return {
      lots: num(/Lot Count:\s*([\d,]+)/),
      // "Lot Count" precedes "Wafer Count" in the header: prefer the wafer/screen count, fall back to the lot count (lot rules)
      wafers: /Wafer Count:/.test(text) ? num(/Wafer Count:\s*([\d,]+)/) : /Screen Count:/.test(text) ? num(/Screen Count:\s*([\d,]+)/) : num(/Lot Count:\s*([\d,]+)/),
      units: num(/Dies Count \(S[BY]L\/Other\):\s*([\d,]+)/),
      other: num(/Dies Count \(S[BY]L\/Other\):\s*[\d,]+\/([\d,]+)/),
      average: text.match(/Average Mean:\s*([\d.]+%)/)?.[1] ?? '',
      occ1: num(/S[BY]L1 Failure Occurrences:\s*(\d+)/),
      occ2: num(/S[BY]L2 Failure Occurrences:\s*(\d+)/),
      text,
    };
  }
  /** wafer labels of the points drawn on the live Highcharts chart (data series "NewSeries") */
  plotted(templateId?: number): Promise<string[]> {
    return this.page.evaluate((tid) => {
      type HC = { charts: ({ renderTo: HTMLElement; series: { name: string; points: { y: number | null; category?: string | { name?: string } }[] }[] } | undefined)[] };
      const all = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean);
      // with a template id, use the chart drawn inside that template's panel (the Realtime page draws one chart per template)
      const own = tid ? all.filter((c) => c!.renderTo.closest(`#ChartPanel_${tid}`)) : [];
      const chart = (own.length ? own : all).at(-1);
      const data = chart?.series.find((s) => s.name === 'NewSeries') ?? chart?.series[0];
      return (data?.points ?? []).filter((p) => p.y !== null).map((p) => (typeof p.category === 'object' ? String(p.category?.name ?? '') : String(p.category ?? '')));
    }, templateId);
  }
  /**
   * Opens the chart's filter panel. "Filter Options" toggles #collapsePanel_<id> (class "in" = open) and the open/closed
   * state persists across page loads (2026-11-28 evidence: docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-28-filter-options-*).
   * Runs 4-6 failed because the panel was closed and the clicks hit the chart thumbnail; this is not an app defect.
   */
  async openFilter(templateId: number): Promise<void> {
    const wrap = this.page.locator(`#collapsePanel_${templateId}`).first();
    await wrap.scrollIntoViewIfNeeded();
    const isOpen = async (): Promise<boolean> => / in( |$)|^in /.test(` ${(await wrap.getAttribute('class')) ?? ''} `);
    if (!(await isOpen())) {
      await this.page.locator(`#ChartPanel_${templateId}`).first().getByText('Filter Options', { exact: true }).first().click();
      for (let i = 0; i < 30 && !(await isOpen()); i++) await this.page.waitForTimeout(500);
      await this.page.waitForTimeout(800);
    }
  }
  async filter(templateId: number, o: { points: 'passed' | 'limit1' | 'limit2'; from?: string; to?: string; sort?: string; inactive?: boolean }): Promise<void> {
    await this.openFilter(templateId);
    await this.page.locator(`input[name="rdFilterPassFail_${templateId}"][value="${o.points}"]`).first().check();
    for (const [sel, v] of [[`#tbFilterStartDate_${templateId}`, o.from], [`#tbFilterEndDate_${templateId}`, o.to]] as const) {
      if (v)
        await this.page.evaluate(([s, val]) => {
          // read-only datepickers: set the value and fire change (as the SBL/SYL Template dates)
          const e = document.querySelector(s) as HTMLInputElement;
          e.value = val;
          e.dispatchEvent(new Event('change', { bubbles: true }));
        }, [sel, v] as const);
    }
    if (o.sort) await this.page.locator(`#ddlFilterSortOrder_${templateId}`).selectOption({ label: o.sort });
    if (o.inactive !== undefined) await this.page.locator(`#cbShowInactiveWafers_${templateId}`).first().setChecked(o.inactive);
    await this.page.locator(`#btnRefreshFilter_${templateId}`).click();
    await this.page.waitForTimeout(8000);
  }
  async resetFilter(templateId: number): Promise<void> {
    await this.openFilter(templateId);
    await this.page.locator(`#btnCancelFilter_${templateId}`).click();
    await this.page.waitForTimeout(8000);
  }
  async refreshCharts(): Promise<void> {
    await this.page.locator('#btn-refresh-charts').click();
    await this.page.waitForTimeout(10_000);
  }
}

export class SblSylDashboardPage {
  constructor(private readonly page: Page) {}
  async open(): Promise<void> {
    await this.page.goto('/Dashboard/IndexSbyl?isSpc=False');
    await this.page.waitForTimeout(4000);
  }
  /** Devices multi-select (hidden #SelectedDevices behind the chips) and From Date (read-only date picker) */
  async criteria(devices: string[] | 'All', fromDate?: string): Promise<void> {
    await this.page.evaluate(
      ([want, from]) => {
        const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
        if (s) {
          for (const o of [...s.options]) o.selected = want === 'All' || (want as string[]).includes(o.text.trim());
          s.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const el = document.querySelector('#FromDate') as HTMLInputElement | null;
        if (el && from) {
          type JQ = (e: Element) => { datepicker?: (a: string, b: Date) => void };
          const jq = (window as unknown as { $?: JQ }).$;
          const [m, d, y] = String(from).split('/').map(Number);
          try {
            jq?.(el).datepicker?.('setDate', new Date(y!, m! - 1, d!));
          } catch {
            /* plain input */
          }
          el.value = String(from);
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      },
      [devices, fromDate ?? ''] as const,
    );
  }
  async search(): Promise<void> {
    await this.page.getByRole('button', { name: 'Search' }).or(this.page.locator('input[value="Search"]')).filter({ visible: true }).first().click();
    await this.page.waitForTimeout(6000);
  }
  row(rule: string): Locator {
    // exact Rule Name cell: a substring match also hits SBLSYL-REG-CX-WAFER-DEV for SBLSYL-REG-CX-WAFER (2026-11-27)
    const exact = new RegExp(`^\\s*${rule.replace(/[^A-Za-z0-9-]/g, '\\$&')}\\s*$`);
    return this.page.locator('tr.jqgrow').filter({ has: this.page.locator('td').filter({ hasText: exact }) }).first();
  }
  async headers(): Promise<string[]> {
    return (await this.page.locator('.ui-jqgrid-htable th').filter({ visible: true }).allInnerTexts()).map((h) => h.trim()).filter(Boolean);
  }
  async counts(rule: string): Promise<{ lots: number; wafers: number; failedLots: number; failedWafers: number; cells: string[] }> {
    const cells = (await this.row(rule).locator('td').allInnerTexts()).map((c) => c.trim());
    const [lots, wafers, failedLots, failedWafers] = cells.slice(-4).map(Number) as [number, number, number, number];
    return { lots, wafers, failedLots, failedWafers, cells };
  }
}
