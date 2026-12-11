import { type Locator, type Page } from '@playwright/test';

import { AppDialogs } from '@components/AppDialogs';
import { linkWithText } from '@components/BaseComponent';
import { JqGrid } from '@components/JqGrid';
import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

export type ResultTab = 'Wafer Map' | 'Histogram' | 'Trend' | 'Summary';

const TAB_PANES: Record<ResultTab, string> = {
  'Wafer Map': 'wafer-map-con',
  Histogram: 'histogram-con',
  Trend: 'trend-graph-con',
  Summary: 'summary',
};

/** RulesGrid column ids on the result page (recon 2026-11-13). */
export const RESULT_RULE_COLUMNS = {
  ruleName: 'RuleName',
  seedLow: 'SeedPATLimitLow',
  seedHigh: 'SeedPATLimitHigh',
  totalDies: 'TotalDies',
  originalGood: 'OrignalGoodDies',
  originalFail: 'OrignalBadDies',
  originalYield: 'OrignalYield',
  patFailCount: 'PATFailCount',
  postGood: 'NewGoodDies',
  postYield: 'NewYield',
} as const;

/**
 * ManualPatResultPage — /PAT/ManualPatViewNew after RUN PAT. A `RulesGrid`
 * (one row per policy rule, its checkbox enables the rule for EXECUTE, its
 * Action pencil opens the rule), a `WafersGrid`, the action buttons
 * (GENERATE ASSEMBLY MAP — `generate-assembly-map-merge-wafer`, DOWN GRADE /
 * SCRAP DIE — `btn-zoom`, SAVE TO YIELDWERX — `btn-save-to-yieldwerx`), the
 * option checkboxes and EXECUTE, then the Wafer Map / Histogram / Trend /
 * Summary tabs. On Wafer Map the PRE and POST PAT wafers each show
 * "Yield: n%" (`lblYield_2000` / `lblYield_2001`) with Legend and Zoom.
 *
 * WAFER SAFETY: saveToYieldwerx() and downGradeSelectedDies() write wafers.
 */
export class ManualPatResultPage extends BasePage {
  readonly path = '/PAT/ManualPatViewNew';
  readonly rules: JqGrid;
  readonly wafers: JqGrid;
  readonly dialogs: AppDialogs;

  constructor(page: Page) {
    super(page);
    this.rules = new JqGrid(page, 'RulesGrid');
    this.wafers = new JqGrid(page, 'WafersGrid');
    this.dialogs = new AppDialogs(page);
  }

  tab(name: ResultTab): Locator {
    return linkWithText(this.page, name).filter({ visible: true }).first();
  }

  pane(name: ResultTab): Locator {
    return this.page.getByTestId(TAB_PANES[name]);
  }

  async openTab(name: ResultTab): Promise<void> {
    await waitForAjaxOverlayGone(this.page, 120_000);
    await this.tab(name).click();
    await this.pane(name).waitFor({ state: 'visible', timeout: 30_000 });
    await waitForAjaxOverlayGone(this.page, 120_000);
  }

  get executeButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: 'EXECUTE', exact: true });
  }
  get generateAssemblyMapButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: 'GENERATE ASSEMBLY MAP', exact: true });
  }
  get downGradeButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: /DOWN GRADE \/ SCRA(P|PE) DIE/i });
  }
  get saveToYieldwerxButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: 'SAVE TO YIELDWERX', exact: true });
  }
  buttonByCaption(caption: string): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: caption, exact: true });
  }
  get multiSiteToggle(): Locator {
    return this.byTestId('IsMultiSiteLimitCalculation');
  }

  /** EXECUTE; resolves once the histogram data for the run has been reloaded. */
  async execute(): Promise<void> {
    // Sync wait: the result page fills "PAT Rules Details" a few seconds after it opens (a second rule-grid load);
    // EXECUTE before that sends nothing. Wait for the policy rules to be listed first.
    await pollFor(async () => ((await this.ruleNames()).length > 0 ? true : undefined), {
      timeout: 60_000,
      interval: 500,
      message: 'PAT Rules Details listing the policy rules before EXECUTE',
    });
    await afterResponse(this.page, 'getHistoRuleWithLimits', () => this.executeButton.click(), 180_000);
    await waitForAjaxOverlayGone(this.page, 180_000);
    await this.waitForWaferMapYields();
  }

  /** The POST PAT wafer's yield label renders after the iterative wafer-data calls. */
  async waitForWaferMapYields(): Promise<void> {
    await pollFor(async () => ((await this.postPatYieldLabel.textContent())?.includes('%') ? true : undefined), {
      timeout: 120_000,
      message: 'POST PAT WAFER yield label',
    }).catch(() => undefined);
  }

  ruleRow(name: string): Locator {
    return this.rules.rowWhere(RESULT_RULE_COLUMNS.ruleName, name).first();
  }

  async ruleCell(name: string, column: keyof typeof RESULT_RULE_COLUMNS): Promise<string> {
    return this.rules.cellText(this.ruleRow(name), RESULT_RULE_COLUMNS[column]);
  }

  async ruleNames(): Promise<string[]> {
    return this.rules.cellLocator(RESULT_RULE_COLUMNS.ruleName).evaluateAll((tds) => tds.map((t) => (t.textContent ?? '').trim()));
  }

  ruleEnabledCheckbox(name: string): Locator {
    return this.rules.rowCheckbox(this.ruleRow(name));
  }

  async setRuleEnabled(name: string, enabled: boolean): Promise<void> {
    const cb = this.ruleEnabledCheckbox(name);
    if ((await cb.isChecked()) !== enabled) await cb.click();
  }

  /** The Action column's edit pencil of a rule row. */
  ruleEditButton(name: string): Locator {
    return this.ruleRow(name).getByRole('button', { includeHidden: true }).first();
  }

  get totalDiesLabel(): Locator {
    return this.pane('Wafer Map').getByText(/^Total Dies:\s*\d+/).first();
  }

  async totalDies(): Promise<number> {
    const t = (await this.totalDiesLabel.textContent()) ?? '';
    return Number(t.replace(/[^0-9]/g, ''));
  }

  get prePatYieldLabel(): Locator {
    return this.byTestId('lblYield_2000');
  }
  /** Enabled rules in the PAT Rules Details list. */
  async enabledRuleCount(): Promise<number> {
    let n = 0;
    for (const name of await this.ruleNames()) if (await this.ruleEnabledCheckbox(name).isChecked()) n += 1;
    return n;
  }

  /** EXECUTE with no rule enabled: the app sends no request and clears the charts (QA owner 2026-11-18: correct). */
  async executeWithNoRule(): Promise<void> {
    await this.executeButton.click();
    await waitForAjaxOverlayGone(this.page, 60_000);
  }

  /** The Wafer Map tab charts (PRE PAT WAFER, POST PAT WAFER) currently shown. */
  waferMapChartTitles(): Locator {
    return this.pane('Wafer Map').getByText(/^(PRE|POST) PAT WAFER$/).filter({ visible: true });
  }

  /**
   * "Zoom" below a result-page chart opens that chart in a NEW browser tab (TC-PAT-REG-027 re-run 2026-11-19: the
   * zoomed POST PAT WAFER appeared as a second page, not a modal). Resolves with that tab once a chart is rendered;
   * the caller closes it.
   */
  async openZoomTab(button: Locator): Promise<Page> {
    const [tab] = await Promise.all([this.page.context().waitForEvent('page', { timeout: 30_000 }), button.click()]);
    await tab.waitForLoadState('domcontentloaded');
    await tab.waitForFunction(
      () => ((window as unknown as { Highcharts?: { charts: ({ renderTo: HTMLElement } | undefined)[] } }).Highcharts?.charts ?? []).some((c) => !!c && c.renderTo.offsetWidth > 0),
      null,
      { timeout: 60_000 },
    );
    return tab;
  }

  async openPostPatZoom(): Promise<Page> {
    await this.openTab('Wafer Map');
    return this.openZoomTab(this.zoomButton(1));
  }

  get postPatYieldLabel(): Locator {
    return this.byTestId('lblYield_2001');
  }

  /** Every "Yield: n%" text shown inside a tab pane (Wafer Map shows PRE and POST). */
  // ---- "Wafer Map" window opened by DOWN GRADE / SCRAP DIE (#zoom-wafer-dialog-pat). Its role="dialog" node
  // (#my-modal) carries aria-hidden="true" while shown, so role lookups must include hidden elements
  // (TC-PAT-REG-028, 2026-11-17: getByRole('dialog') found nothing while the window was on screen).
  get downgradeWindow(): Locator {
    return this.page.getByTestId('zoom-wafer-dialog-pat').filter({ visible: true });
  }
  /**
   * True when the window's chart shows its "Chart context menu" button. Highcharts draws it as an SVG group whose
   * only name is an SVG <title> child, which has no ARIA role and is not a title attribute, so no getByRole /
   * getByTitle / getByText query can reach it (probed 2026-11-18). Read it through the DOM instead: a rendered
   * (non-zero-size) element titled "Chart context menu" inside the window.
   */
  /** A rendered "Chart context menu" button anywhere on a page (e.g. a zoom tab). */
  static async hasContextMenu(target: Page): Promise<boolean> {
    return target.evaluate(() =>
      Array.from(document.getElementsByTagName('title')).some((t) => {
        const b = t.parentElement?.getBoundingClientRect();
        return /chart context menu/i.test(t.textContent ?? '') && !!b && b.width > 0 && b.height > 0;
      }),
    );
  }

  async downgradeChartHasContextMenu(): Promise<boolean> {
    return this.downgradeWindow.evaluate((root) =>
      Array.from(root.getElementsByTagName('title')).some((t) => {
        const g = t.parentElement;
        const box = g?.getBoundingClientRect();
        return /chart context menu/i.test(t.textContent ?? '') && !!box && box.width > 0 && box.height > 0;
      }),
    );
  }
  /**
   * Opens the first rendered "Chart context menu" on the result page. Same SVG-<title> button as above, which no
   * role/title/text query reaches, so the click is dispatched on the rendered button group itself.
   * Returns false when no such button is rendered.
   */
  async openChartContextMenu(target: Page = this.page): Promise<boolean> {
    return target.evaluate(() => {
      const btn = Array.from(document.getElementsByTagName('title'))
        .filter((t) => /chart context menu/i.test(t.textContent ?? ''))
        .map((t) => t.parentElement)
        .find((g) => {
          const b = g?.getBoundingClientRect();
          return !!b && b.width > 0 && b.height > 0;
        });
      if (!btn) return false;
      for (const type of ['mouseover', 'mousedown', 'mouseup', 'click']) btn.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      return true;
    });
  }

  get downgradeHardBin(): Locator {
    return this.downgradeWindow.getByTestId('txt-bin-number');
  }
  get downgradeSoftBin(): Locator {
    return this.downgradeWindow.getByTestId('txt-soft-bin-number');
  }
  get downgradeConfirmButton(): Locator {
    return this.downgradeWindow.getByRole('button', { includeHidden: true, name: /DOWN GRADE \/ SCRA(P|PE) DIE/i });
  }

  // ---- Histogram / Trend: the charts appear only after a parameter is ticked in PAT LIMITS (QA owner 2026-11-18)
  limitsCheckbox(tab: 'Histogram' | 'Trend', testNumber: string): Locator {
    return this.pane(tab)
      .getByRole('row', { includeHidden: true })
      .filter({ visible: true })
      .filter({ has: this.page.getByRole('gridcell', { includeHidden: true, name: testNumber, exact: true }) })
      .first()
      .getByRole('checkbox', { includeHidden: true });
  }

  async tickParameter(tab: 'Histogram' | 'Trend', testNumber: string): Promise<void> {
    await this.openTab(tab);
    const cb = this.limitsCheckbox(tab, testNumber);
    if (!(await cb.isChecked())) await cb.check();
    await waitForAjaxOverlayGone(this.page, 120_000);
  }

  /** POST PAT BIN DISTRIBUTION of a tab: the Pass bar's percentage and count, once the chart has rendered. */
  async postPatPass(tab: ResultTab): Promise<{ pct: number; count: number }> {
    return pollFor(
      async () => {
        const text = ((await this.pane(tab).innerText()) ?? '').replace(/\s+/g, ' ');
        const m = text.match(/POST PAT BIN DISTRIBUTION Count Percentage (-?[\d.]+)% ?(\d+)/);
        return m ? { pct: Number(m[1]), count: Number(m[2]) } : undefined;
      },
      { timeout: 60_000, interval: 500, message: `POST PAT BIN DISTRIBUTION on the ${tab} tab` },
    );
  }

  async yieldTextsIn(tab: ResultTab): Promise<string[]> {
    return this.pane(tab)
      .getByText(/Yield:\s*-?[\d.]+\s*%/)
      .filter({ visible: true })
      .evaluateAll((es) => es.map((e) => (e.textContent ?? '').trim()));
  }

  /** Summary tab: the Pass % of the row for a lot/wafer (or the Total row). */
  async summaryPassPercent(): Promise<string[]> {
    return this.pane('Summary')
      .getByRole('row', { includeHidden: true })
      .filter({ visible: true })
      .evaluateAll((rs) => rs.map((r) => (r as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));
  }

  // ---- legend / zoom
  legendLink(index: 0 | 1 | 2): Locator {
    return this.byTestId(`panel${['2000', '2001', '2501'][index]}_ChartContainer_legend`);
  }
  zoomButton(index: 0 | 1 | 2): Locator {
    return this.byTestId(`panel${['2000', '2001', '2501'][index]}_ChartContainer_zoom`);
  }
  /** The page renders one #mydialog-legend per chart (3 on 22023); the opened one is the visible one. */
  get legendDialog(): Locator {
    return this.byTestId('mydialog-legend').filter({ visible: true }).first();
  }

  /** Legend rows as {bin, count, flag}. */
  async legendRows(): Promise<{ bin: string; count: number; flag: string }[]> {
    const rows = await this.legendDialog.getByRole('row', { includeHidden: true }).evaluateAll((rs) =>
      rs.map((r) => [...r.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim())),
    );
    return rows
      .filter((c) => c.length >= 4 && /^\d+$/.test(c[1] ?? ''))
      .map((c) => ({ bin: c[1] as string, count: Number(c[2]), flag: c[3] as string }));
  }

  async closeTopModal(): Promise<void> {
    const close = this.page.getByRole('button', { includeHidden: true, name: /^(×|close)$/i }).filter({ visible: true }).last();
    if (await close.count()) await close.click();
  }

  /** Text of the element that carries a header label (e.g. "LOTS Selected"), or undefined when absent. */
  async headerText(label: string): Promise<string | undefined> {
    const el = this.page.getByText(new RegExp(`${label}\\s*:?`, 'i')).filter({ visible: true }).first();
    if (!(await el.count())) return undefined;
    return ((await el.locator('xpath=..').textContent()) ?? '').replace(/\s+/g, ' ').trim();
  }

  /** Text of the panel holding a chart title (the right-column summary charts). */
  async chartPanelText(title: string): Promise<string> {
    const panel = this.page
      .getByText(title, { exact: true })
      .filter({ visible: true })
      .first()
      .locator('xpath=ancestor::*[contains(@class,"panel") or contains(@class,"chart")][1]');
    return ((await panel.textContent()) ?? '').replace(/\s+/g, ' ');
  }

  /** The first "Zoom" button after a chart title in document order. */
  zoomButtonUnder(title: string): Locator {
    return this.page.getByText(title, { exact: true }).filter({ visible: true }).first().locator('xpath=following::button[normalize-space()="Zoom"][1]');
  }

  /** Highcharts tooltip (Highcharts gives it only its class). */
  get chartTooltip(): Locator {
    return this.page.locator('.highcharts-tooltip').filter({ visible: true }).first();
  }

  get exportButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: 'Export', exact: true }).filter({ visible: true });
  }

  // ---- wafer-writing actions (implemented, never run in a non-destructive run)
  async saveToYieldwerx(): Promise<string> {
    await this.openTab('Wafer Map');
    await this.saveToYieldwerxButton.click();
    return this.dialogs.waitForToast(/success|saved|error/i, 300_000);
  }
}
