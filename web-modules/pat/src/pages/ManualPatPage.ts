import { type Locator, type Page } from '@playwright/test';

import { AppDialogs } from '@components/AppDialogs';
import { JqGrid } from '@components/JqGrid';
import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

/**
 * ManualPatPage — Quality & PAT > PAT > Manual PAT, selection step
 * (/PAT/ManualPatSelectionNew?Type=2). Selecting a Facility cascades Work
 * Center, Device, Test Program (first option), Lots (first lot), the
 * `WafersGrid` (first wafer ticked) and the `PoliciesGrid`; the last call of
 * the cascade is GET /PAT/GetWafers. "RUN PAT" (#btn-calculate) navigates to
 * /PAT/ManualPatViewNew; with no Facility it shows `#error` "Please Select at
 * least one Facility" instead.
 */
export class ManualPatPage extends BasePage {
  readonly path = '/PAT/ManualPatSelectionNew?Type=2';
  readonly wafers: JqGrid;
  readonly policies: JqGrid;
  readonly dialogs: AppDialogs;

  constructor(page: Page) {
    super(page);
    this.wafers = new JqGrid(page, 'WafersGrid');
    this.policies = new JqGrid(page, 'PoliciesGrid');
    this.dialogs = new AppDialogs(page);
  }

  override async goto(): Promise<void> {
    await afterResponse(this.page, '/Policies/GetPolicies', () => this.page.goto(this.path));
    await this.waitForReady();
  }

  /**
   * Opens the selection page only when it is not already open (the scenario Background opened it from the menu),
   * the way a person does, instead of loading it a second time.
   */
  async ensureOpen(): Promise<void> {
    if (/\/PAT\/ManualPatSelectionNew/i.test(this.page.url())) await this.waitForReady();
    else await this.goto();
  }

  override async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await this.facility.waitFor({ state: 'visible' });
    await waitForAjaxOverlayGone(this.page);
  }

  get facility(): Locator {
    return this.byTestId('Facility');
  }
  get workCenter(): Locator {
    return this.byTestId('WorkCenter');
  }
  get device(): Locator {
    return this.byTestId('DeviceName');
  }
  get testProgram(): Locator {
    return this.byTestId('TestProgram');
  }
  get lots(): Locator {
    return this.byTestId('Lots');
  }
  get runPatButton(): Locator {
    return this.page.getByRole('button', { name: 'RUN PAT', exact: true });
  }
  get clearAllButton(): Locator {
    return this.page.getByRole('button', { name: 'CLEAR ALL', exact: true });
  }
  /** The validation banner (a Bootstrap alert with id "error"). */
  get errorBanner(): Locator {
    return this.byTestId('error');
  }

  async selectedTexts(select: Locator): Promise<string[]> {
    return select.evaluate((s) => [...(s as HTMLSelectElement).selectedOptions].map((o) => o.text.trim()));
  }

  async selectFacility(facility: string): Promise<void> {
    await afterResponse(this.page, '/PAT/GetWafers', () => this.facility.selectOption({ label: facility }), 90_000);
    await waitForAjaxOverlayGone(this.page);
    await this.wafers.rows().first().waitFor({ state: 'visible', timeout: 30_000 });
  }

  async selectTestProgram(testProgram: string): Promise<void> {
    if ((await this.selectedTexts(this.testProgram))[0] === testProgram) return;
    await afterResponse(this.page, '/PAT/GetWafers', () => this.testProgram.selectOption({ label: testProgram }), 90_000);
    await waitForAjaxOverlayGone(this.page);
  }

  async selectLot(lot: string): Promise<void> {
    const cur = await this.selectedTexts(this.lots);
    if (cur.length === 1 && cur[0] === lot) return;
    await afterResponse(this.page, '/PAT/GetWafers', () => this.lots.selectOption([{ label: lot }]), 90_000);
    await waitForAjaxOverlayGone(this.page);
  }

  /** The SOURCE row of a wafer: generated rows (MP, P, ...) share the Wafer ID but carry a non-numeric probe; a merged
   * source wafer shows "M" (lot 73632 wafer 5, combined run 2026-11-25). */
  waferRow(waferId: string): Locator {
    return this.wafers
      .rowWhere('Wafer_ID', waferId)
      .filter({ has: this.wafers.cellLocator('Probing_Sequence').filter({ hasText: /^\s*(-?\d+|M)\s*$/ }) })
      .first();
  }

  /**
   * Ticks exactly one wafer (the source row of that Wafer ID) and unticks every other row. Generated rows with the
   * same Wafer ID (e.g. an earlier scenario's MP wafer, Probing_Sequence "MP") are left unticked (TC-PAT-REG-026
   * triage 2026-11-19: both "7" rows were ticked once an MP wafer of lot 73631 wafer 7 existed).
   */
  async selectOnlyWafer(waferId: string): Promise<void> {
    await this.wafers.rows().first().waitFor({ state: 'visible', timeout: 30_000 });
    if (!(await this.waferRow(waferId).isVisible().catch(() => false))) {
      // The grid pages at 20 rows sorted by Wafer ID as text; once P / MP wafers exist a later wafer (e.g. lot 73632
      // wafer 5) is on page 2 (combined run 2026-11-25). Show every row on one page.
      await this.page.evaluate(() => {
        const jq = (window as unknown as { $: (s: string) => { jqGrid: (m: string, p: object) => { trigger: (e: string) => void } } }).$;
        jq('#WafersGrid').jqGrid('setGridParam', { rowNum: 100000 }).trigger('reloadGrid');
      });
      await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    }
    await this.waferRow(waferId).waitFor({ state: 'visible', timeout: 30_000 });
    const n = await this.wafers.rowCount();
    for (let i = 0; i < n; i++) {
      const row = this.wafers.rows().nth(i);
      const id = await this.wafers.cellText(row, 'Wafer_ID');
      const probe = await this.wafers.cellText(row, 'Probing_Sequence');
      const want = id === waferId && /^(-?\d+|M)$/.test(probe.trim());
      const cb = this.wafers.rowCheckbox(row);
      if ((await cb.isChecked()) !== want) await cb.click();
    }
    await pollFor(async () => ((await this.wafers.rowCheckbox(this.waferRow(waferId)).isChecked()) ? true : undefined), {
      timeout: 5_000,
      message: `wafer ${waferId} ticked`,
    });
  }

  async tickedWafers(): Promise<string[]> {
    const n = await this.wafers.rowCount();
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const row = this.wafers.rows().nth(i);
      if (await this.wafers.rowCheckbox(row).isChecked()) out.push(await this.wafers.cellText(row, 'Wafer_ID'));
    }
    return out;
  }

  policyRow(name: string): Locator {
    return this.policies.rowWhere('PolicyName', name).first();
  }

  async selectPolicy(name: string): Promise<void> {
    const row = this.policyRow(name);
    await row.waitFor({ state: 'visible', timeout: 30_000 });
    await row.click();
    await pollFor(async () => ((await row.getAttribute('aria-selected')) === 'true' ? true : undefined), {
      timeout: 5_000,
      message: `policy ${name} selected`,
    });
  }

  /** RUN PAT with a valid selection: waits for the result page's rule grid data. */
  async runPat(): Promise<void> {
    await Promise.all([
      this.page.waitForURL(/\/PAT\/ManualPatViewNew/, { timeout: 180_000 }),
      this.page.waitForResponse((r) => r.url().includes('/PAT/GetGridData'), { timeout: 180_000 }),
      this.runPatButton.click(),
    ]);
    await waitForAjaxOverlayGone(this.page, 180_000);
  }

  /** RUN PAT expected to be refused (no navigation). */
  async clickRunPat(): Promise<void> {
    await this.runPatButton.click();
  }
}
