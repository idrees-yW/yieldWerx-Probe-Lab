import { type Download, type Locator } from '@playwright/test';

import { assertWaferWritesAllowed } from '@core/safety';
import { waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

/**
 * Manual GDBN / GDBN-Z — selection page (/GDBN/ManualGDBNSelection?Type=1)
 * and result page (/GDBN/ManualGDBNView). Recon r4 / mg-01 / mg-02:
 *  - selection list boxes Facility, WorkCenter, DeviceName, TestProgram,
 *    Lots (multi); wafers jqGrid WafersGrid whose row id is the
 *    Wafer_Sequence (checkbox jqg_WafersGrid_<seq>); policies jqGrid
 *    PoliciesGrid (an automated policy is not offered).
 *  - result buttons: sfm-raw-data-detail, all-wafers, sfm-wafer-map,
 *    rule-detail-gdbn, gdbn-z, sfm-summary, filter-iteration-info,
 *    histogram-map-tab (Stats), wafer-map-tab, <n>_legend, btn-die-lost
 *    (Die Loss Zoom), gdbn-export (PRINT MAP TO EXPORT), generate-assembly-map,
 *    btn-down-grade, btn-save-to-yieldwerx, print-map-all; panels open in
 *    #my-dialog; GDBN-Z opens #my-dialog1 with all-sfm-wafer,
 *    all-gdbnz-wafer; the MZ save is #btn-save-gdbnz-to-yieldwerx.
 *  - header labels label[for=SelectedLots|SelectedWafers|DeviceName|TestProgram|PolicyName].
 */
export class ManualGdbnPage extends BasePage {
  readonly path = '/GDBN/ManualGDBNSelection?Type=1';

  // ---------- selection ----------

  async choose(id: string, label: string): Promise<void> {
    const s = this.byTestId(id);
    await s.locator('option', { hasText: label }).first().waitFor({ state: 'attached', timeout: 60_000 });
    const selected = await s.evaluate((e: HTMLSelectElement) => [...e.selectedOptions].map((o) => o.text.trim()));
    if (selected.length !== 1 || selected[0] !== label) {
      await s.selectOption({ label });
      await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    }
  }

  async options(id: string): Promise<string[]> {
    return this.byTestId(id).evaluate((e: HTMLSelectElement) => [...e.options].map((o) => o.text.trim()));
  }

  async waitForOptions(id: string, timeoutMs = 30_000): Promise<string[]> {
    await this.byTestId(id).locator('option').first().waitFor({ state: 'attached', timeout: timeoutMs }).catch(() => undefined);
    return this.options(id);
  }

  async selectHeader(facility: string, workCenter: string, device: string, testProgram: string): Promise<void> {
    await this.choose('Facility', facility);
    await this.choose('WorkCenter', workCenter);
    await this.choose('DeviceName', device);
    await this.choose('TestProgram', testProgram);
  }

  async selectFirst(id: string): Promise<string> {
    const opts = await this.waitForOptions(id);
    const first = opts[0];
    if (!first) throw new Error(`No option offered in ${id}`);
    await this.choose(id, first);
    return first;
  }

  get wafersGrid(): Locator {
    return this.byTestId('WafersGrid');
  }

  async selectLots(lots: string[]): Promise<void> {
    const s = this.byTestId('Lots');
    for (const l of lots) await s.locator('option', { hasText: l }).first().waitFor({ state: 'attached', timeout: 60_000 });
    await s.selectOption(lots.map((label) => ({ label })));
    await this.wafersGrid.locator('tr.jqgrow').first().waitFor({ state: 'visible', timeout: 60_000 });
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  /** Grid rows as { seq, waferId, probe } — probe "1" or "M" (merged). */
  async waferRows(): Promise<{ seq: number; waferId: string; probe: string; lot: string }[]> {
    return this.wafersGrid.locator('tr.jqgrow').evaluateAll((rs) =>
      rs.map((r) => {
        const cell = (c: string): string => (r.querySelector(`td[aria-describedby="WafersGrid_${c}"]`)?.textContent ?? '').trim();
        return { seq: Number(r.id), waferId: cell('Wafer_ID'), probe: cell('Probing_Sequence'), lot: cell('Lot_ID') };
      }),
    );
  }

  /**
   * Ticks exactly the given wafers (merged "M" preferred over probe 1, as the
   * recon scripts proved) and returns their Wafer_Sequences, in the same order.
   */
  async selectWafers(waferIds: string[]): Promise<number[]> {
    const rows = await this.waferRows();
    const chosen = waferIds.map((w) => {
      const r = rows.find((x) => x.waferId === w && x.probe === 'M') ?? rows.find((x) => x.waferId === w && x.probe === '1');
      if (!r) throw new Error(`Wafer ${w} not offered in the Wafers grid`);
      return r.seq;
    });
    for (const r of rows) {
      const cb = this.byTestId(`jqg_WafersGrid_${r.seq}`);
      const want = chosen.includes(r.seq);
      if ((await cb.isChecked()) !== want) await cb.setChecked(want);
    }
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    return chosen;
  }

  /**
   * Ticks exactly the wafers with these Wafer_Sequences (the grid row id) across every selected lot — the lot-aware
   * form of selectWafers, used for "all source wafers" where Wafer_IDs repeat between lots.
   */
  async selectWaferSequences(seqs: number[]): Promise<void> {
    const rows = await this.waferRows();
    const offered = new Set(rows.map((r) => r.seq));
    const missing = seqs.filter((s) => !offered.has(s));
    if (missing.length)
      throw new Error(`Wafer_Sequence(s) ${missing.join(', ')} not offered in the Wafers grid (${rows.length} rows shown; a paged grid would hide rows)`);
    for (const r of rows) {
      const cb = this.byTestId(`jqg_WafersGrid_${r.seq}`);
      const want = seqs.includes(r.seq);
      if ((await cb.isChecked()) !== want) await cb.setChecked(want);
    }
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  get policiesGrid(): Locator {
    return this.byTestId('PoliciesGrid');
  }

  async offeredPolicies(): Promise<string[]> {
    return (await this.page.locator('table.ui-jqgrid-btable:not(#WafersGrid) tr.jqgrow').filter({ visible: true }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  }

  /**
   * The policy row can sit in more than one grid (recon mg-02 located it by
   * scanning every jqGrid row for the name next to a "T.P" / "D" type cell), so
   * the row is looked up across all visible grids except the wafers grid.
   */
  async selectPolicy(name: string): Promise<void> {
    const row = this.page
      .locator('table.ui-jqgrid-btable:not(#WafersGrid) tr.jqgrow')
      .filter({ visible: true })
      .filter({ has: this.page.getByText(name, { exact: true }) })
      .first();
    try {
      await row.waitFor({ state: 'visible', timeout: 60_000 });
    } catch {
      throw new Error(`Policy "${name}" is not offered on Manual GDBN / GDBN-Z; offered: [${(await this.offeredPolicies()).join(' | ')}]`);
    }
    await row.getByText(name, { exact: true }).click();
  }

  get calculateButton(): Locator {
    return this.page.getByRole('button', { name: 'Calculate Manual GDBN / GDBN-Z' });
  }

  /** Clicks Calculate; resolves when the result page is loaded or the selection page reacted. */
  async calculate(): Promise<void> {
    await this.calculateButton.click();
    await Promise.race([
      this.page.waitForURL(/ManualGDBNView/, { timeout: 300_000 }).then(() => this.waitForResult()),
      this.page.locator('.bootstrap-growl').first().waitFor({ state: 'visible', timeout: 300_000 }),
    ]);
  }

  restrictionNote(): Locator {
    return this.page.getByText("Manual GDBN / GDBN-Z calculation cannot be performed on 'Final Test' work center.");
  }

  async waitForWaferRows(): Promise<void> {
    await this.wafersGrid.locator('tr.jqgrow').first().waitFor({ state: 'visible', timeout: 60_000 });
  }

  /** Visible text of the open tab panes / legends (Stats, Legend). */
  async visiblePanelText(): Promise<string> {
    return (await this.page.locator('.tab-content, .legend, [id$="_legend"]').filter({ visible: true }).allInnerTexts()).join(' ').trim();
  }

  async bodyText(): Promise<string> {
    return (await this.page.locator('body').innerText()).replace(/\s+/g, ' ');
  }

  // ---------- result ----------

  async waitForResult(): Promise<void> {
    await this.byTestId('btn-down-grade').waitFor({ state: 'visible', timeout: 300_000 });
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    await this.page.waitForFunction(() => {
      const w = window as unknown as { Highcharts?: { charts: ({ series: unknown[] } | undefined)[] } };
      return (w.Highcharts?.charts ?? []).filter(Boolean).length >= 4;
    }, null, { timeout: 120_000 });
  }

  isResultPage(): boolean {
    return /ManualGDBNView/.test(this.page.url());
  }

  async header(): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const f of ['SelectedLots', 'SelectedWafers', 'DeviceName', 'TestProgram', 'PolicyName'])
      out[f] = ((await this.page.locator(`label[for="${f}"]`).first().textContent()) ?? '').trim();
    return out;
  }

  /** Chart titles shown on the wafer-map row: "SFM WAFER", "BINARY WAFER", "BIN WAFER". */
  async waferMapTitles(): Promise<string[]> {
    return this.page.getByText(/^\s*(SFM|BINARY|BIN) WAFER\s*$/i).filter({ visible: true }).allInnerTexts();
  }

  button(name: string): Locator {
    return this.page.getByRole('button', { name, exact: true }).filter({ visible: true });
  }

  async statsText(): Promise<string> {
    await this.byTestId('histogram-map-tab').click();
    return (await this.page.getByText(/Original Yield:/).filter({ visible: true }).first().evaluate((e) => e.closest('div')?.parentElement?.textContent ?? ''))
      .replace(/\s+/g, ' ');
  }

  /** Visible text of the SFM WAFER block ("Original Yield: 91.7679 ... Dies Count (T/P/F): 741/680/50"). */
  async sfmWaferText(): Promise<string> {
    return (await this.page.locator('body').innerText()).replace(/\s+/g, ' ');
  }

  /** Whether the last panel Close was a real mouse click (false = dispatched after the click was refused). */
  lastCloseWasRealClick = true;

  /** Number of bootstrap modal backdrops currently in the DOM. */
  async backdropCount(): Promise<number> {
    await this.page.waitForFunction(() => document.querySelectorAll('.modal-backdrop').length === 0, null, { timeout: 10_000 }).catch(() => undefined);
    return this.page.locator('.modal-backdrop').count();
  }

  /** The open panel: a visible modal that has a "Close" control (the page also keeps an empty, visible #created-rule modal). */
  get panelDialog(): Locator {
    return this.page.locator('.modal').filter({ visible: true }).filter({ has: this.page.getByText('Close', { exact: true }) }).last();
  }

  /** Opens a panel by its button and returns the dialog text; closes nothing. */
  async openPanel(buttonId: string): Promise<string> {
    await this.byTestId(buttonId).click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    const dialog = this.panelDialog;
    await dialog.waitFor({ state: 'visible', timeout: 60_000 });
    await dialog.getByText('Close', { exact: true }).last().waitFor({ state: 'visible', timeout: 60_000 });
    return (await dialog.innerText()).replace(/\s+/g, ' ').trim();
  }

  /**
   * Rule Details "Fields / Details" as label -> value. The values sit in read-only text boxes, which innerText
   * does not include, so each input is paired with the label text of its own row.
   */
  async panelFieldValues(): Promise<Record<string, string>> {
    return this.panelDialog.evaluate((d) => {
      const out: Record<string, string> = {};
      const inputs = [...d.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=hidden]):not([type=button]):not([type=submit]), textarea')];
      // Labels: leaf text elements in document order, minus the dialog chrome. When they pair 1:1 with the inputs, zip them.
      const chrome = new Set(['Rule Details', 'Fields', 'Details', 'Close', '×', '']);
      const labels = [...d.querySelectorAll('*')]
        .filter((e) => e.children.length === 0 && !(e instanceof HTMLInputElement) && !(e instanceof HTMLTextAreaElement))
        .map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim())
        .filter((t) => !chrome.has(t));
      if (labels.length === inputs.length) {
        labels.forEach((l, i) => (out[l] = (inputs[i]?.value ?? '').trim()));
        return out;
      }
      for (const input of inputs) {
        let row: Element | null = input.parentElement;
        while (row && row !== d && !(row.textContent ?? '').trim()) row = row.parentElement;
        const label = (row?.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (label && !(label in out)) out[label] = input.value.trim();
      }
      return out;
    });
  }

  /** The bin legend modal a chart's "Legend" link opens (title "Legend", only an × to close it). */
  get legendDialog(): Locator {
    return this.page.locator('.modal').filter({ visible: true }).filter({ hasText: 'Die Label' }).last();
  }

  async openLegend(linkId: string): Promise<string> {
    await this.byTestId(linkId).click();
    await this.legendDialog.waitFor({ state: 'visible', timeout: 30_000 });
    return (await this.legendDialog.innerText()).replace(/\s+/g, ' ').trim();
  }

  async closeLegend(): Promise<void> {
    await this.legendDialog.locator('button.close, .close').first().click();
    await this.legendDialog.waitFor({ state: 'hidden', timeout: 15_000 });
    await this.backdropCount();
  }

  async closeTopDialog(): Promise<void> {
    const d = this.panelDialog;
    if (!(await d.count())) return;
    // A real user click first (TC-021 classification evidence); dispatch only if the fade keeps it "not stable".
    const close = d.getByText('Close', { exact: true }).last();
    this.lastCloseWasRealClick = await close
      .click({ timeout: 10_000 })
      .then(() => true)
      .catch(async () => {
        // run 2026-12-08 (TC-029): the dialog finished closing between count() and the click; a dispatch then waited
        // 60 s for a Close that no longer exists. A dialog that is already gone needs no click.
        await close.dispatchEvent('click', undefined, { timeout: 5_000 }).catch(() => undefined);
        return false;
      });
    await this.page.waitForFunction(() => !document.querySelector('.modal.fade.in .modal-backdrop, .modal-backdrop.fade:not(.in)'), null, { timeout: 5_000 }).catch(() => undefined);
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  async closeAllDialogs(): Promise<void> {
    for (let i = 0; i < 6 && (await this.panelDialog.count()); i++) {
      await this.closeTopDialog();
      await this.panelDialog.last().waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
    }
  }

  /** Die tooltip check: hovers the first die of the given Highcharts container and returns the tooltip text. */
  async hoverFirstDie(containerId: string): Promise<string> {
    // With many wafers the chart may sit below the visible part of its window; bring it into view first.
    await this.page
      .locator(`[id="${containerId}"]`)
      .scrollIntoViewIfNeeded()
      .catch(() => undefined);
    const pos = await this.page.evaluate((id) => {
      const w = window as unknown as {
        Highcharts: { charts: ({ renderTo: HTMLElement; plotLeft: number; plotTop: number; container: HTMLElement; series: { points: { plotX: number; plotY: number }[] }[] } | undefined)[] };
      };
      const c = w.Highcharts.charts.find((x) => x && x.renderTo.id === id);
      const p = c?.series[0]?.points.find((q) => q.plotX !== undefined);
      if (!c || !p) return null;
      const r = c.container.getBoundingClientRect();
      return { x: r.left + c.plotLeft + p.plotX, y: r.top + c.plotTop + p.plotY };
    }, containerId);
    if (!pos) return '';
    await this.page.mouse.move(pos.x, pos.y);
    const tip = this.page.locator('.highcharts-tooltip').filter({ visible: true }).last();
    await tip.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
    // With 20 wafer charts in the window there are many tooltip elements; the shown one is not necessarily the last
    // (TC-GDBN-REG-021 2026-11-25: "X Position:3 Y Position:7 Value:0" on screen, empty text read). Take the first
    // visible one that has text.
    const shown = async (): Promise<string> =>
      ((await this.page.locator('.highcharts-tooltip').filter({ visible: true }).allTextContents().catch(() => [] as string[])).map((t) => t.trim()).find(Boolean) ?? '');
    const text = await shown();
    if (text) return text;
    // In the 20-wafer All SFM Wafers window the computed point can sit under another layer of the scrolled dialog and
    // the mouse never reaches it (TC-GDBN-REG-021, 2026-11-24 and -25): fire the chart's own hover on that die instead.
    await this.page.evaluate((id) => {
      const w = window as unknown as { Highcharts: { charts: ({ renderTo: HTMLElement; series: { points: { plotX?: number; onMouseOver: () => void }[] }[] } | undefined)[] } };
      w.Highcharts.charts.find((x) => x && x.renderTo.id === id)?.series[0]?.points.find((q) => q.plotX !== undefined)?.onMouseOver();
    }, containerId);
    await tip.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
    return shown();
  }

  /** Closes the Die Loss "Zoom" modal (its × button). */
  async closeZoom(): Promise<void> {
    const zoom = this.page.locator('.modal').filter({ visible: true }).filter({ hasText: 'Zoom' }).last();
    await this.page.keyboard.press('Escape');
    if (await zoom.isVisible().catch(() => false)) await zoom.getByRole('button', { name: '×' }).first().click().catch(() => undefined);
    if (await zoom.isVisible().catch(() => false)) await zoom.locator('.close').first().click().catch(() => undefined);
    await zoom.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => undefined);
  }

  /** Highcharts container ids of the charts rendered inside the top dialog. */
  async dialogChartIds(): Promise<string[]> {
    return this.panelDialog.evaluate((d) => [...d.querySelectorAll('.highcharts-container')].map((c) => c.parentElement?.id ?? ''));
  }

  /** x/y axis extremes of the chart whose title text matches. */
  async chartExtremes(title: string, inDialog = false): Promise<{ x: number[]; y: number[] } | null> {
    return this.page.evaluate(
      ({ title, inDialog }) => {
        const w = window as unknown as {
          Highcharts: { charts: ({ title?: { textStr?: string }; renderTo: HTMLElement; xAxis: { getExtremes(): { min: number; max: number } }[]; yAxis: { getExtremes(): { min: number; max: number } }[] } | undefined)[] };
        };
        const cs = w.Highcharts.charts.filter((c) => c && (c.title?.textStr ?? '').trim() === title && (!inDialog || c.renderTo.closest('.modal')));
        const c = cs[cs.length - 1];
        if (!c) return null;
        const x = c.xAxis[0]?.getExtremes();
        const y = c.yAxis[0]?.getExtremes();
        return { x: [x?.min ?? NaN, x?.max ?? NaN], y: [y?.min ?? NaN, y?.max ?? NaN] };
      },
      { title, inDialog },
    );
  }

  async chartTitles(): Promise<string[]> {
    return this.page.evaluate(() => {
      const w = window as unknown as { Highcharts?: { charts: ({ title?: { textStr?: string } } | undefined)[] } };
      return (w.Highcharts?.charts ?? []).filter(Boolean).map((c) => c?.title?.textStr ?? '').filter(Boolean);
    });
  }

  async clickAndDownload(buttonId: string): Promise<Download[]> {
    const downloads: Download[] = [];
    const onDl = (d: Download): void => {
      downloads.push(d);
    };
    this.page.on('download', onDl);
    try {
      const first = this.page.waitForEvent('download', { timeout: 60_000 });
      await this.byTestId(buttonId).click();
      await first;
      await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    } finally {
      this.page.off('download', onDl);
    }
    return downloads;
  }

  // ---------- writes (guarded) ----------

  async saveToYieldwerx(): Promise<void> {
    assertWaferWritesAllowed('SAVE TO YIELDWERX');
    await this.byTestId('btn-save-to-yieldwerx').click();
  }

  async saveAllToYieldwerx(): Promise<void> {
    assertWaferWritesAllowed('SAVE ALL TO YIELDWERX');
    await this.button('SAVE ALL TO YIELDWERX').click();
  }

  async saveGdbnzToYieldwerx(): Promise<void> {
    assertWaferWritesAllowed('SAVE TO YIELDWERX (All GDBN-Z Wafers)');
    await this.byTestId('btn-save-gdbnz-to-yieldwerx').click();
  }

  // ---------- Down Grade / Scrap Die ----------

  get downgradeDialog(): Locator {
    return this.page.locator('.modal').filter({ visible: true }).filter({ has: this.page.getByTestId('btn-downgrade-die') });
  }

  async openDowngrade(): Promise<void> {
    await this.byTestId('btn-down-grade').click();
    await this.byTestId('btn-downgrade-die').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 60_000 });
    await this.page.waitForFunction(() => {
      const w = window as unknown as { Highcharts?: { charts: ({ renderTo: HTMLElement } | undefined)[] } };
      return (w.Highcharts?.charts ?? []).some((c) => c && c.renderTo.id === 'chartzoom_container');
    }, null, { timeout: 60_000 });
  }

  /** Editability of the dialog's labelled inputs ("Hard Bin Number", "Soft Bin Number"). */
  async downgradeFieldEditable(caseLabel: string): Promise<boolean | null> {
    // The source case names the fields "Hard Bin Number" / "Soft Bin Number"; on 4.2.27.22023 the Down Grade / Scrap Die
    // window labels them "GDBN Failed Bin Number" / "GDBN Soft Failed Bin Number".
    const onScreen: Record<string, string> = { 'Hard Bin Number': 'GDBN Failed Bin Number', 'Soft Bin Number': 'GDBN Soft Failed Bin Number' };
    const label = onScreen[caseLabel] ?? caseLabel;
    return this.downgradeDialog.evaluate((d, label) => {
      const walker = [...d.querySelectorAll('label, span, td, div')].find((e) => (e.textContent ?? '').trim().replace(/:$/, '') === label);
      if (!walker) return null;
      const input = (walker.querySelector('input, select') ??
        walker.nextElementSibling?.querySelector?.('input, select') ??
        (walker.nextElementSibling?.matches('input, select') ? walker.nextElementSibling : null) ??
        walker.parentElement?.querySelector('input, select')) as HTMLInputElement | null;
      if (!input) return null;
      return !(input.readOnly || input.disabled);
    }, label);
  }

  /** How the last selectDowngradeDies call selected the dies: 'drag' (box drag, as a user does) or 'chart-api' (fallback). */
  lastDowngradeSelection: 'drag' | 'chart-api' | 'none' = 'none';

  /**
   * Selects the given dies on the Down Grade / Scrap Die chart and returns how many that chart reports as selected.
   * The chart is server-built in #chartzoom_container (GDBN/GetZoomWaferMap). Clicking a die does nothing (no
   * allowPointSelect); its "selection" event (zoomType xy) selects every die inside a dragged box, accumulating, and
   * its load handler sets the page-level `points` = its series data, which DOWN GRADE / SCRAP DIE posts when selected.
   * The main-page wafer maps use the same template, so the chart is addressed by its container, never by `points`.
   * A box is dragged around each die; if the chart still does not report it selected, the fallback calls that chart's
   * point.select(true, true) (what its own load handler does for the GDBN-bin dies) and the route is recorded.
   */
  async selectDowngradeDies(dies: { x: number; y: number }[]): Promise<number> {
    type Chart = {
      renderTo: HTMLElement;
      container: HTMLElement;
      plotLeft: number;
      plotTop: number;
      xAxis: { toPixels: (v: number) => number }[];
      yAxis: { toPixels: (v: number) => number }[];
      series: { data: { x: number; y: number; selected?: boolean; select: (s: boolean, acc: boolean) => void }[] }[];
    };
    const zoom = (): Chart | undefined =>
      (window as unknown as { Highcharts: { charts: (Chart | undefined)[] } }).Highcharts.charts.filter((c) => c?.renderTo?.id === 'chartzoom_container' && (c.container as HTMLElement).offsetParent !== null).pop();
    // Wait for the Down Grade chart itself (not the main-page charts) to have its dies.
    await this.page.waitForFunction(
      (src) => {
        const f = new Function(`return (${src})()`) as () => Chart | undefined;
        return (f()?.series[0]?.data.length ?? 0) > 0;
      },
      zoom.toString(),
      { timeout: 60_000 },
    );
    await this.page.waitForTimeout(800);
    for (const d of dies) {
      // Screen box of half a die pitch around the die centre.
      const box = await this.page.evaluate(
        ({ x, y, src }) => {
          const c = (new Function(`return (${src})()`) as () => Chart | undefined)();
          if (!c?.series[0]?.data.some((p) => p.x === x && p.y === y)) return null;
          const r = c.container.getBoundingClientRect();
          const px = (v: number): number => r.left + (c.xAxis[0] as { toPixels: (v: number) => number }).toPixels(v);
          const py = (v: number): number => r.top + (c.yAxis[0] as { toPixels: (v: number) => number }).toPixels(v);
          return { x1: px(x - 0.45), y1: py(y - 0.45), x2: px(x + 0.45), y2: py(y + 0.45) };
        },
        { ...d, src: zoom.toString() },
      );
      if (!box) continue;
      await this.page.mouse.move(box.x1, box.y1);
      await this.page.mouse.down();
      await this.page.mouse.move((box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2, { steps: 4 });
      await this.page.mouse.move(box.x2, box.y2, { steps: 4 });
      await this.page.mouse.up();
      await this.page.waitForTimeout(300);
    }
    const countSelected = (): Promise<number> =>
      this.page.evaluate(
        ({ want, src }) => {
          const c = (new Function(`return (${src})()`) as () => Chart | undefined)();
          const pts = c?.series[0]?.data ?? [];
          return want.filter((d) => pts.some((p) => p.x === d.x && p.y === d.y && p.selected === true)).length;
        },
        { want: dies, src: zoom.toString() },
      );
    let selected = await countSelected();
    this.lastDowngradeSelection = 'drag';
    if (selected < dies.length) {
      await this.page.evaluate(
        ({ want, src }) => {
          const c = (new Function(`return (${src})()`) as () => Chart | undefined)();
          for (const d of want) c?.series[0]?.data.find((p) => p.x === d.x && p.y === d.y && p.selected !== true)?.select(true, true);
        },
        { want: dies, src: zoom.toString() },
      );
      selected = await countSelected();
      this.lastDowngradeSelection = 'chart-api';
      this.log.info(`Down Grade: box drag did not select every die; selected through the chart's point.select (now ${selected}/${dies.length})`);
    }
    return selected;
  }

  async confirmDowngrade(): Promise<void> {
    // a second Down Grade window leaves the first one's button hidden in the DOM (2026-12-10): click the visible one
    await this.byTestId('btn-downgrade-die').filter({ visible: true }).first().click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  // ---------- Apply Other Lots / Wafers ----------

  get applyDialog(): Locator {
    return this.page.locator('.modal').filter({ visible: true }).filter({ hasText: /Lots?/ }).last();
  }

  /**
   * Clicks APPLY OTHER LOTS/WAFERS once the Down Grade window and its backdrop have gone (the backdrop intercepts the click).
   * On 4.2.27.22023 the button opens no selection window: it applies the Down Grade selection to the other selected
   * wafers and shows "Down Grading applied to all other lots and wafers". Returns that message text, or '' when it
   * opened a window instead.
   */
  async clickApplyOtherLotsWafers(): Promise<string> {
    await this.closeAllDialogs();
    await this.page.locator('.modal-backdrop').first().waitFor({ state: 'detached', timeout: 15_000 }).catch(() => undefined);
    await this.button('APPLY OTHER LOTS/WAFERS').click();
    const toast = this.page.locator('.bootstrap-growl').filter({ hasText: /applied to all other lots and wafers/i }).first();
    const which = await Promise.race([
      toast.waitFor({ state: 'visible', timeout: 120_000 }).then(() => 'toast' as const),
      this.applyDialog.waitFor({ state: 'visible', timeout: 120_000 }).then(() => 'dialog' as const),
    ]).catch(() => 'none' as const);
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    return which === 'toast' ? (await toast.innerText()).replace(/\s+/g, ' ').trim() : '';
  }

  async applyOtherLotsWafers(lot: string, waferIds: string[]): Promise<void> {
    if (await this.clickApplyOtherLotsWafers()) return; // applied directly; no selection window (see above)
    const d = this.applyDialog;
    await d.waitFor({ state: 'visible', timeout: 60_000 });
    const lots = d.locator('select').filter({ visible: true }).first();
    await lots.locator('option', { hasText: lot }).first().waitFor({ state: 'attached', timeout: 60_000 });
    await lots.selectOption([{ label: lot }]);
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    const rows = d.locator('tr.jqgrow');
    await rows.first().waitFor({ state: 'visible', timeout: 60_000 });
    for (const w of waferIds) {
      const row = rows.filter({ has: this.page.getByText(w, { exact: true }) }).first();
      await row.locator('input[type="checkbox"]').check();
    }
    await d.locator('button, input[type="button"]').filter({ visible: true }).filter({ hasText: /^(Apply|OK|Ok|Calculate|Submit)$/ }).or(d.locator('input[type="button"][value="Apply"], input[type="button"][value="OK"]')).first().click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    await this.waitForResult();
  }

  async lotsWafersList(): Promise<string[]> {
    return this.page.getByText(/^\d+~\d+$/).allInnerTexts();
  }

  // ---------- left column ----------

  async leftRuleNames(): Promise<string[]> {
    return this.page.locator('td[aria-describedby$="_Rule_Name"]').filter({ visible: true }).allInnerTexts();
  }

  leftRuleEdit(name: string): Locator {
    return this.page
      .locator('tr.jqgrow')
      .filter({ has: this.page.getByText(name, { exact: true }) })
      .filter({ visible: true })
      .first()
      .locator('button.grid-edit');
  }

  /** Entries of the "GDBN / GDBN-Z Bin Colors" legend in the left column (G, G1, GR, ...). */
  async leftBinColorNames(): Promise<string[]> {
    return this.page.evaluate(() => {
      const heading = [...document.querySelectorAll('*')].find(
        (e) => e.children.length === 0 && (e.textContent ?? '').trim() === 'GDBN / GDBN-Z Bin Colors' && (e as HTMLElement).offsetWidth && !e.closest('.primary-sidebar'),
      );
      let box: Element | null | undefined = heading?.parentElement;
      for (let i = 0; i < 4 && box && box.textContent && !/\bZ\b/.test(box.textContent.replace(heading?.textContent ?? '', '')); i++) box = box.parentElement;
      const text = (box?.textContent ?? '').replace(heading?.textContent ?? '', '');
      return text.split(/\s+/).filter(Boolean);
    });
  }
}
