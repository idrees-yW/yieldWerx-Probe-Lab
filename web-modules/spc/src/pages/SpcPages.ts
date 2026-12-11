/**
 * Page objects - yieldWerx Web SPC (Closed Loop Monitoring > SPC), build 4.2.27.22023. Locators and actions only.
 * URLs and ids observed in the read-only recon of 2026-11-27/28 (web-modules/sbl-syl/reports/spc-recon/).
 */
import type { Locator, Page } from '@playwright/test';

export const SPC_URL = {
  dashboard: '/Dashboard/index?isSpc=True',
  realtime: '/Spc/index?isSpc=True',
  templates: '/',
  failureSummary: '/Reports/SPCFailuresSummaryReport',
  mr2: '/Reports/MR2',
} as const;

/** waits for the jqGrid / page "Loading..." overlay to go */
async function settle(page: Page, extraMs = 1500): Promise<void> {
  await page.getByText('Loading...', { exact: true }).filter({ visible: true }).first().waitFor({ state: 'hidden', timeout: 180_000 }).catch(() => undefined);
  // the page-wide spinner cover (#dim-cover) blocks every click while a grid request runs (run 5: Reject intercepted)
  const t0 = Date.now();
  await page.locator('#dim-cover').filter({ visible: true }).first().waitFor({ state: 'hidden', timeout: 180_000 }).catch(async () => {
    const info = await page.evaluate(() => {
      const c = document.getElementById('dim-cover');
      const st = c ? getComputedStyle(c) : null;
      return { display: st?.display, opacity: st?.opacity, z: st?.zIndex, rows: document.querySelectorAll('tr.jqgrow').length, url: location.href };
    }).catch(() => ({}));
    console.log(`[settle] #dim-cover still shown after 180 s ${JSON.stringify(info)}`);
    await page.screenshot({ path: `reports/dim-cover-${Date.now()}.png` }).catch(() => undefined);
  });
  if (Date.now() - t0 > 30_000) console.log(`[settle] #dim-cover shown for ${Math.round((Date.now() - t0) / 1000)} s`);
  await page.waitForTimeout(extraMs);
}

export class SpcTemplatesPage {
  constructor(private readonly page: Page) {}
  async open(): Promise<void> {
    await this.page.goto(SPC_URL.templates);
    await this.page.getByText('Realtime SPC Templates').first().waitFor({ state: 'visible', timeout: 120_000 });
    await settle(this.page);
  }
  /** Devices is a hidden multi-select (#SelectedDevices) behind the tag input, as on the SBL/SYL Template window */
  async selectDevices(devices: string[]): Promise<string[]> {
    return this.page.evaluate((want) => {
      const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
      if (!s) return [];
      for (const o of [...s.options]) o.selected = want.includes(o.text.trim());
      s.dispatchEvent(new Event('change', { bubbles: true }));
      return [...s.selectedOptions].map((o) => o.text.trim());
    }, devices);
  }
  /** Test Parameters (#SelectedParameters), loaded after a device is chosen: options whose text contains one of "want" */
  async selectParameters(want: string[]): Promise<string[]> {
    await this.page.waitForFunction(() => ((document.querySelector('#SelectedParameters') as HTMLSelectElement | null)?.options.length ?? 0) > 1, null, { timeout: 30_000 }).catch(() => undefined);
    return this.page.evaluate((w) => {
      const s = document.querySelector('#SelectedParameters') as HTMLSelectElement | null;
      if (!s) return [];
      for (const o of [...s.options]) o.selected = w.some((x) => o.text.replace(/\s+/g, ' ').includes(x.replace(/\s+/g, ' ')));
      s.dispatchEvent(new Event('change', { bubbles: true }));
      return [...s.selectedOptions].map((o) => o.text.trim());
    }, want);
  }
  async setDate(id: 'FromDate' | 'ToDate', value: string): Promise<string> {
    return this.page.evaluate(
      ([i, v]) => {
        const e = document.querySelector(`#${i}`) as HTMLInputElement | null;
        if (!e) return '';
        const jq = (window as unknown as { jQuery?: (el: Element) => { datepicker?: (m: string, d: Date) => void } }).jQuery;
        if (jq && jq(e).datepicker) jq(e).datepicker!('setDate', new Date(v));
        else e.value = v;
        e.dispatchEvent(new Event('change', { bubbles: true }));
        return e.value;
      },
      [id, value] as const,
    );
  }
  /**
   * Search. Known defect YWPD-38352: POST /GenerateSPCTempateGridReport answers 404 and the loading cover never clears.
   * It is detected ONCE per run; after that Search is not clicked again (QA owner 2026-12-08) and the default grid
   * (every template, as listed when the window opens) is used. `required` = the case tests Search itself: it fails at once
   * as the known defect instead of waiting.
   */
  async search(required = false): Promise<void> {
    if (SpcTemplatesPage.searchBroken) {
      if (required) throw new Error('known defect YWPD-38352: Search answers 404 (detected earlier in this run)');
      await this.pageSize100();
      return;
    }
    const resp = this.page.waitForResponse((r) => r.url().includes('GenerateSPCTempateGridReport'), { timeout: 60_000 }).catch(() => null);
    await this.page.locator('input[value="Search"], button:has-text("Search")').filter({ visible: true }).first().click();
    const r = await resp;
    if (r && r.status() === 404) {
      SpcTemplatesPage.searchBroken = true;
      console.log('[search] known defect YWPD-38352 (Search 404) detected once; Search is not clicked again in this run');
      await this.open();
      if (required) throw new Error('known defect YWPD-38352: Search answers 404');
      await this.pageSize100();
      return;
    }
    await settle(this.page, 500);
    await this.pageSize100();
  }
  static searchBroken = false;
  private async pageSize100(): Promise<void> {
    const size = this.page.locator('select.ui-pg-selbox').filter({ visible: true }).first();
    if ((await size.count()) && (await size.inputValue()) !== '100') {
      await size.selectOption('100');
      await settle(this.page, 2500);
    }
  }
  async reset(): Promise<void> {
    await this.page.locator('#btn-reset').first().click();
    await settle(this.page);
  }
  /** template ids listed (hidden Id column: textContent, deduplicated - frozen columns repeat rows) */
  ids(): Promise<number[]> {
    return this.page.locator('tr.jqgrow td[aria-describedby$="_Id"]').allTextContents().then((a) => [...new Set(a.map((x) => Number(x.trim())).filter((x) => x > 0))]);
  }
  row(id: number): Locator {
    return this.page.locator('tr.jqgrow', { has: this.page.locator('td[aria-describedby$="_Id"]', { hasText: new RegExp(`^\\s*${id}\\s*$`) }) }).first();
  }
  /** "Actions" cell: Reject is a form button, View Chart a link (observed 2026-11-28) */
  async actions(id: number): Promise<string[]> {
    return this.row(id).evaluate((tr) => {
      const out: string[] = [];
      tr.querySelectorAll('input[type=submit], a').forEach((e) => {
        const t = ((e as HTMLInputElement).value || e.textContent || '').trim();
        if (t) out.push(t);
      });
      return out;
    });
  }
  async reject(id: number): Promise<void> {
    // frozen columns render the row twice: click the visible copy of the Reject button (run 4 timed out on the hidden one)
    await settle(this.page, 500);
    const btn = this.page.locator(`form[action*="RejectSpcTemplate?chartId=${id}"] input[type=submit]`).filter({ visible: true }).first();
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await this.page.waitForLoadState('load');
    await settle(this.page, 3000);
  }
}

export interface SpcHeader {
  text: string;
  lots: number;
  wafers: number;
  passed: number;
  failed: number;
  averageYield: number;
  failures: number;
  of: number;
  lcl: number;
  summary: { lots: number; wafers: number; passed: number; failed: number; total: number; yield: number };
}

export class SpcChartPage {
  constructor(private readonly page: Page) {}
  panel(id: number): Locator {
    return this.page.locator(`#ChartPanel_${id}`).filter({ visible: true }).first();
  }
  /** the same URL the template grid's "View Chart" opens; the first view turns RequestStatus into "Live" */
  async viewChart(id: number): Promise<void> {
    await this.page.goto(`/Spc/Index?rs=local&p2=${id}&RequestType=ViewChart&isSpc=True`);
    await this.waitForChart(id);
  }
  async openRealtime(): Promise<void> {
    await this.page.goto(SPC_URL.realtime);
    await this.page.locator('#btn-refresh-charts').waitFor({ state: 'visible', timeout: 180_000 });
  }
  async waitForChart(id: number): Promise<void> {
    await this.page.locator(`#ChartPanel_${id}`).first().waitFor({ state: 'attached', timeout: 180_000 });
    for (let i = 0; i < 60 && !(await this.plotted(id)).length; i++) await this.page.waitForTimeout(2000);
    await this.page.waitForTimeout(1500);
  }
  async refreshCharts(): Promise<void> {
    await this.page.locator('#btn-refresh-charts').click();
    await this.page.waitForTimeout(3000);
  }
  /** y values of the chart's data series (not the limit lines), from the chart drawn inside the template's panel */
  plotted(id: number): Promise<{ label: string; y: number }[]> {
    return this.page.evaluate((tid) => {
      type HC = { charts: ({ renderTo: HTMLElement; series: { name: string; points: { y: number | null; category?: unknown }[] }[] } | undefined)[] };
      const all = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean);
      const own = all.filter((c) => c!.renderTo.closest(`#ChartPanel_${tid}`));
      const c = (own.length ? own : all).at(-1);
      const s = c?.series.find((x) => !/^(LCL|UCL|CTL|USL|LSL)$/i.test(x.name));
      return (s?.points ?? []).filter((p) => p.y !== null).map((p) => ({ label: typeof p.category === 'object' ? String((p.category as { name?: string })?.name ?? '') : String(p.category ?? ''), y: Number(p.y) }));
    }, id);
  }
  /** a named limit series (e.g. "LCL") of the chart */
  limitSeries(id: number, name: string): Promise<number[]> {
    return this.page.evaluate(
      ([tid, n]) => {
        type HC = { charts: ({ renderTo: HTMLElement; series: { name: string; points: { y: number | null }[] }[] } | undefined)[] };
        const all = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean);
        const c = (all.filter((x) => x!.renderTo.closest(`#ChartPanel_${tid}`)).at(-1) ?? all.at(-1))!;
        return (c?.series.find((s) => s.name === n)?.points ?? []).map((p) => Number(p.y));
      },
      [id, name] as const,
    );
  }
  async header(id: number): Promise<SpcHeader> {
    const text = (await this.panel(id).innerText()).replace(/\s+/g, ' ');
    const n = (re: RegExp): number => Number((text.match(re)?.[1] ?? 'NaN').replace(/,/g, ''));
    return {
      text,
      lots: n(/Lot Count:\s*([\d,]+)/),
      wafers: n(/Wafer Count:\s*([\d,]+)/),
      passed: n(/Dies Count \(P\/F\):\s*([\d,]+)/),
      failed: n(/Dies Count \(P\/F\):\s*[\d,]+\/([\d,]+)/),
      averageYield: n(/Average Yield:\s*([\d.]+)%/),
      failures: n(/Failure Occurrences:\s*(\d+)\s*Of/),
      of: n(/Failure Occurrences:\s*\d+\s*Of\s*(\d+)/),
      lcl: n(/SPC Lower Limit\s*=\s*([\d.]+)%/),
      summary: {
        lots: n(/No\. of Lots:\s*([\d,]+)/),
        wafers: n(/No\. of Wafers:\s*([\d,]+)/),
        passed: n(/Passed Units:\s*([\d,]+)/),
        failed: n(/Failed Units:\s*([\d,]+)/),
        total: n(/Total Units:\s*([\d,]+)/),
        yield: n(/Data Summary[\s\S]*?Yield:\s*([\d.]+)%/),
      },
    };
  }
  /** the chart's settings (cog) menu, then the item by its text */
  async settingsMenu(id: number, item: string): Promise<void> {
    await this.panel(id).locator('.icon-cog, .fa-cog, [class*="cog"]').first().click();
    await this.page.waitForTimeout(800);
    await this.panel(id).getByText(item, { exact: false }).filter({ visible: true }).first().click();
    await this.page.waitForTimeout(3000);
  }
  async openFilter(id: number): Promise<void> {
    const wrap = this.page.locator(`#collapsePanel_${id}`).first();
    await wrap.scrollIntoViewIfNeeded();
    const isOpen = async (): Promise<boolean> => / in( |$)|^in /.test(` ${(await wrap.getAttribute('class')) ?? ''} `);
    if (!(await isOpen())) {
      await this.panel(id).getByText('Filter Options', { exact: true }).first().click();
      for (let i = 0; i < 30 && !(await isOpen()); i++) await this.page.waitForTimeout(500);
      await this.page.waitForTimeout(800);
    }
  }
  /** radio values observed on the SBL/SYL charts: passed / limit1 / limit2; SPC has Passing / Failing Points */
  async filter(id: number, o: { points: string; from?: string; to?: string; sort?: string; inactive?: boolean }): Promise<void> {
    await this.openFilter(id);
    const radios = this.page.locator(`input[name="rdFilterPassFail_${id}"]`);
    // each radio's OWN label (the text right after it): the parent's text holds every label (run 3 picked "passed" for Failing)
    const labels = await radios.evaluateAll((rs) => rs.map((r) => ({ v: (r as HTMLInputElement).value, t: (r.nextSibling?.textContent ?? '').trim() || ((r.closest('label')?.textContent ?? '').trim()) })));
    const want = o.points.toLowerCase();
    const pick = labels.find((l) => l.t.toLowerCase().startsWith(want)) ?? labels.find((l) => l.v === o.points) ?? (want.startsWith('fail') ? labels.find((l) => l.v !== 'passed') : labels.find((l) => l.v === 'passed'));
    if (!pick) throw new Error(`no filter radio "${o.points}" (radios: ${JSON.stringify(labels)})`);
    await radios.and(this.page.locator(`[value="${pick.v}"]`)).first().check();
    for (const [sel, v] of [[`#tbFilterStartDate_${id}`, o.from], [`#tbFilterEndDate_${id}`, o.to]] as const) {
      if (v)
        await this.page.evaluate(([s, val]) => {
          // jQuery UI datepicker when present (a raw value may not be picked up: run 2 filtered every point out)
          const e = document.querySelector(s) as HTMLInputElement;
          const jq = (window as unknown as { jQuery?: (el: Element) => { datepicker?: (m: string, d: Date) => void } }).jQuery;
          if (jq && jq(e).datepicker) jq(e).datepicker!('setDate', new Date(val));
          else e.value = val;
          e.dispatchEvent(new Event('change', { bubbles: true }));
        }, [sel, v] as const);
    }
    console.log(`[filter] radio "${o.points}" -> value "${pick.v}" (radios ${JSON.stringify(labels)}); dates ${await this.page.locator(`#tbFilterStartDate_${id}`).inputValue().catch(() => '?')} .. ${await this.page.locator(`#tbFilterEndDate_${id}`).inputValue().catch(() => '?')}`);
    if (o.sort) await this.page.locator(`#ddlFilterSortOrder_${id}`).selectOption({ label: o.sort });
    if (o.inactive !== undefined) {
      const cb = this.page.locator(`#cbShowInactiveWafers_${id}`).first();
      if (await cb.count()) await cb.setChecked(o.inactive);
    }
    await this.page.locator(`#btnRefreshFilter_${id}`).click();
    await this.page.waitForTimeout(8000);
  }
  async resetFilter(id: number): Promise<void> {
    await this.openFilter(id);
    await this.page.locator(`#btnCancelFilter_${id}`).click();
    await this.page.waitForTimeout(8000);
  }
}

export class SpcReportPage {
  constructor(private readonly page: Page) {}
  async open(which: 'mr2' | 'failureSummary'): Promise<void> {
    await this.page.goto(SPC_URL[which]);
    await this.page.locator('input[value="Search"], button:has-text("Search")').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 120_000 });
    await settle(this.page);
  }
  /**
   * A chosen.js multi-select filter (Devices, Chart Type, Bin Type ...): select the options whose visible text is in
   * "want" through jQuery and refresh the widget (recon 2026-12-08: clicks on the tag input do not open a usable list
   * and a plain value change is not seen by the widget). Returns the texts now selected.
   */
  async choose(id: string, want: string[]): Promise<string[]> {
    const got = await this.page.evaluate(
      ([i, w]) => {
        const s = document.getElementById(i) as HTMLSelectElement | null;
        if (!s) return [];
        const jq = (window as unknown as { jQuery: (e: Element) => { val: (v: string[]) => void; trigger: (n: string) => void } }).jQuery;
        const el = jq(s);
        el.val([...s.options].filter((o) => w.includes(o.text.trim())).map((o) => o.value));
        el.trigger('change');
        el.trigger('chosen:updated');
        return [...s.selectedOptions].map((o) => o.text.trim());
      },
      [id, want] as const,
    );
    await this.page.waitForTimeout(2500); // the device choice reloads the dependent lists
    return got;
  }
  /** From / To Date through the jQuery datepicker (a typed or assigned value is reset on Search; recon 2026-12-08) */
  async setDates(from: string, to: string): Promise<string[]> {
    return this.page.evaluate(
      ([f, t]) => {
        const jq = (window as unknown as { jQuery: (e: Element) => { datepicker: (m: string, d: Date) => void } }).jQuery;
        return ([['FromDate', f], ['ToDate', t]] as const).map(([i, v]) => {
          const e = document.getElementById(i) as HTMLInputElement;
          jq(e).datepicker('setDate', new Date(v));
          e.dispatchEvent(new Event('change', { bubbles: true }));
          return e.value;
        });
      },
      [from, to] as const,
    );
  }
  /** Search, waiting for the report request itself (GenerateMR2Report / the Failure Summary request) */
  async search(): Promise<string> {
    const resp = this.page.waitForResponse((r) => r.request().method() === 'POST' && /Generate|Report/i.test(r.url()), { timeout: 180_000 });
    await this.page.locator('input[type=submit][value="Search"]').click();
    const r = await resp;
    await settle(this.page, 3000);
    return r.request().postData() ?? '';
  }
  /** every visible row of the report table as trimmed cell texts (nested header rows included) */
  rows(): Promise<string[][]> {
    return this.page.evaluate(() => {
      const t = [...document.querySelectorAll('table')].filter((x) => x.getBoundingClientRect().width > 0).sort((a, b) => b.querySelectorAll('tr').length - a.querySelectorAll('tr').length)[0];
      if (!t) return [];
      return [...t.querySelectorAll('tr')]
        .filter((r) => !r.querySelector('table'))
        .map((r) => [...r.children].map((c) => (c.textContent ?? '').trim().replace(/\s+/g, ' ')));
    });
  }
  /** "Export to Excel": the downloaded file's path */
  async exportExcel(dir: string): Promise<string> {
    const dl = this.page.waitForEvent('download', { timeout: 120_000 });
    await this.page.getByRole('button', { name: /Export to Excel/i }).or(this.page.getByText(/Export to Excel/i)).filter({ visible: true }).first().click();
    const d = await dl;
    const file = `${dir}/${Date.now()}-${d.suggestedFilename()}`;
    await d.saveAs(file);
    return file;
  }
}

export class SpcDashboardPage {
  constructor(private readonly page: Page) {}
  async open(): Promise<void> {
    await this.page.goto(SPC_URL.dashboard);
    await this.page.waitForLoadState('load');
    await settle(this.page, 5000);
  }
  panelIds(): Promise<number[]> {
    return this.page.locator('[id^="ChartPanel_"]').evaluateAll((es) => [...new Set(es.map((e) => Number(e.id.match(/^ChartPanel_(\d+)$/)?.[1])).filter((n) => n > 0))]);
  }
}
