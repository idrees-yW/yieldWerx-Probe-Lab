import { type Locator, type Page } from '@playwright/test';

import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BaseComponent, linkWithText } from './BaseComponent';
import { JqGrid } from './JqGrid';

export type RuleKind = 'static' | 'dynamic';
export type LimitSide = 'lower' | 'upper';

export interface BinDetails {
  hardBin: string;
  hardName: string;
  softBin: string;
  softName: string;
}

/**
 * PatRuleDialog — "Create PAT Rule" (New Static PAT / New Dynamic PAT / Edit /
 * Copy on PAT Rules). Bootstrap modal `#created-rule`; every control has a
 * stable id (Rule_Name, Facility, Static_Val_K, custom-bin-number-lower-static
 * ...). The Static and Dynamic tabs each render their own `LimitToApplyId`
 * select with the same id, so that one is resolved by visibility.
 *
 * Recon (2026-11-13): selecting a Facility cascades Work Center, Device and
 * Test Program over /Rules/Populate* and auto-selects the FIRST Test Program
 * (POSTBAKE), then loads its parameters into GetParamsGrid.
 */
export class PatRuleDialog extends BaseComponent {
  readonly params: JqGrid;
  private kind: RuleKind = 'static';

  constructor(page: Page) {
    super(page, page.getByTestId('created-rule').filter({ visible: true }).last());
    this.params = new JqGrid(page, 'GetParamsGrid');
  }

  setKind(kind: RuleKind): void {
    this.kind = kind;
  }

  get currentKind(): RuleKind {
    return this.kind;
  }

  /** The dialog container (for visibility assertions in steps). */
  get container(): Locator {
    return this.root;
  }

  async waitOpen(): Promise<void> {
    await this.root.waitFor({ state: 'visible', timeout: 30_000 });
    await this.byTestId('Rule_Name').waitFor({ state: 'visible' });
    await waitForAjaxOverlayGone(this.page);
  }

  async isOpen(): Promise<boolean> {
    return this.root.isVisible();
  }

  /** Detects the open rule's kind from which limits tab exists. */
  async detectKind(): Promise<RuleKind> {
    const dyn = await this.tab('Dynamic Limits').isVisible();
    this.kind = dyn ? 'dynamic' : 'static';
    return this.kind;
  }

  tab(name: 'General' | 'Parameter' | 'Static Limits' | 'Dynamic Limits' | 'Email Notification'): Locator {
    return linkWithText(this.root, name).filter({ visible: true }).first();
  }

  async openTab(name: 'General' | 'Parameter' | 'Static Limits' | 'Dynamic Limits' | 'Email Notification'): Promise<void> {
    await waitForAjaxOverlayGone(this.page);
    await this.tab(name).click();
  }

  // ---- General
  get name(): Locator {
    return this.byTestId('Rule_Name');
  }
  get description(): Locator {
    return this.byTestId('Rule_Description');
  }

  // ---- Parameter
  get facility(): Locator {
    return this.byTestId('Facility');
  }
  get workCenter(): Locator {
    return this.byTestId('Work_Center');
  }
  get device(): Locator {
    return this.byTestId('Device');
  }
  get testProgram(): Locator {
    return this.byTestId('Test_Program');
  }
  get deviceLevel(): Locator {
    return this.byTestId('IsPAT_Rule_Applied_ToDevie');
  }
  get validateLimits(): Locator {
    return this.byTestId('IsValidate_PAT_Limits');
  }
  get validateLimitsType(): Locator {
    return this.byTestId('SelectedLimitType');
  }
  get loCustom(): Locator {
    return this.byTestId('Lo_Custom');
  }
  get hiCustom(): Locator {
    return this.byTestId('Hi_Custom');
  }
  get binType(): Locator {
    return this.byTestId('Points_GetBy_IsHardBin');
  }

  async selectedText(select: Locator): Promise<string> {
    return select.evaluate((s) => {
      const el = s as HTMLSelectElement;
      return el.selectedIndex >= 0 ? (el.options[el.selectedIndex]?.text ?? '').trim() : '';
    });
  }

  async optionTexts(select: Locator): Promise<string[]> {
    return select.evaluate((s) => [...(s as HTMLSelectElement).options].map((o) => o.text.trim()));
  }

  /** Select a Facility and wait for the whole cascade (work centers -> parameters) to settle. */
  async selectFacility(facility: string): Promise<void> {
    await afterResponse(this.page, '/Rules/PopulateTestParameters', () => this.facility.selectOption({ label: facility }), 60_000);
    await waitForAjaxOverlayGone(this.page);
    await this.params.rows().first().waitFor({ state: 'attached', timeout: 30_000 }).catch(() => undefined);
  }

  /** Select a Work Center or Device (no-op when already selected) and wait for the parameter list to reload. */
  async selectCascade(select: Locator, label: string): Promise<void> {
    if ((await this.selectedText(select)) === label) return;
    await afterResponse(this.page, '/Rules/PopulateTestParameters', () => select.selectOption({ label }), 60_000);
    await waitForAjaxOverlayGone(this.page);
  }

  /** Select a Test Program; the list can reload late and reset to its first option, so re-check and retry. */
  async selectTestProgram(testProgram: string): Promise<void> {
    const loaded = new RegExp(`PopulateTestParameters.*testProgram=${encodeURIComponent(testProgram)}`);
    for (let attempt = 0; attempt < 3; attempt++) {
      if ((await this.selectedText(this.testProgram)) === testProgram) return;
      await afterResponse(this.page, loaded, () => this.testProgram.selectOption({ label: testProgram }), 60_000);
      await waitForAjaxOverlayGone(this.page);
      if ((await this.selectedText(this.testProgram)) === testProgram) return;
    }
    throw new Error(`Test Program would not stay on "${testProgram}"`);
  }

  /** Filter the parameter grid by Test Name and select the row with the exact test number. */
  async selectParameter(testNumber: number, testName: string): Promise<void> {
    const filter = this.params.filterInput('Test_Name');
    await filter.fill(testName);
    await afterResponse(this.page, '/Rules/PopulateTestParameters', () => filter.press('Enter'), 60_000);
    const row = this.params
      .rows()
      .filter({ has: this.page.locator('td[aria-describedby="GetParamsGrid_Test_Number"]', { hasText: new RegExp(`^${String(testNumber).replace('.', '\\.')}$`) }) })
      .filter({ has: this.page.locator('td[aria-describedby="GetParamsGrid_Test_Name"]', { hasText: testName }) })
      .first();
    await row.waitFor({ state: 'visible', timeout: 30_000 });
    await row.click();
    await pollFor(async () => ((await row.getAttribute('aria-selected')) === 'true' ? true : undefined), {
      timeout: 10_000,
      message: `parameter row ${testNumber} ${testName} to be selected`,
    });
  }

  /**
   * The rule's parameter. The dialog keeps it in hidden form fields (Test_Number, Test_Name — recon:
   * Copy/Edit pre-fill them without highlighting a grid row), so those are read first.
   */
  async selectedParameter(): Promise<{ testNumber: string; testName: string } | undefined> {
    const testNumber = (await this.byTestId('Test_Number').first().inputValue().catch(() => '')).trim();
    const testName = (await this.byTestId('Test_Name').first().inputValue().catch(() => '')).trim();
    if (testNumber && testName) return { testNumber, testName };
    const row = this.params.rows().and(this.page.locator('[aria-selected="true"]')).first();
    if (!(await row.count())) return undefined;
    return { testNumber: await this.params.cellText(row, 'Test_Number'), testName: await this.params.cellText(row, 'Test_Name') };
  }

  // ---- Static limits
  get staticK(): Locator {
    return this.byTestId('Static_Val_K');
  }
  get lowSeed(): Locator {
    return this.byTestId('Static_PAT_Lo_Limit');
  }
  get highSeed(): Locator {
    return this.byTestId('Static_PAT_Hi_Limit');
  }
  get calculateSeedButton(): Locator {
    return this.byTestId('btn-calculate-static-seed-limit');
  }
  get recalcAfterLots(): Locator {
    return this.byTestId('rdbtnLots');
  }
  get recalcLotCount(): Locator {
    return this.byTestId('Notify_LotCount');
  }
  /** Inline message beside the lot count ("( Value must be greater than 7 )"). */
  get recalcLotError(): Locator {
    return this.byTestId('lot-error');
  }
  get recalcAfterDuration(): Locator {
    return this.byTestId('rdbtnDuration');
  }
  get recalcDays(): Locator {
    return this.byTestId('Notify_Days');
  }
  get recalcDurationType(): Locator {
    return this.byTestId('DurationType');
  }

  /** Calculate Seed -> lot selection pop-up -> Calculate; resolves with the new seed. */
  async calculateSeed(lots: readonly string[]): Promise<{ lo: string; hi: string }> {
    const lotDialog = this.page.getByTestId('lot-selection');
    await this.calculateSeedButton.click();
    const lotsSelect = lotDialog.getByTestId('Lots');
    await lotsSelect.waitFor({ state: 'visible', timeout: 30_000 });
    await pollFor(async () => ((await lotsSelect.locator('option').count()) > 0 ? true : undefined), {
      timeout: 30_000,
      message: 'lots in the Calculate Seed pop-up',
    });
    await lotsSelect.selectOption(lots.map((l) => ({ label: l })));
    await afterResponse(this.page, '/Rules/CalculateStaticSeed', () => lotDialog.getByTestId('btn-calculate').click(), 120_000);
    await lotDialog.waitFor({ state: 'hidden', timeout: 30_000 });
    return pollFor(
      async () => {
        const lo = await this.lowSeed.inputValue();
        const hi = await this.highSeed.inputValue();
        return lo && hi ? { lo, hi } : undefined;
      },
      { timeout: 30_000, message: 'seed limits to appear' },
    );
  }

  // ---- Dynamic limits
  get distribution(): Locator {
    return this.byTestId('PatDistributionTypeId');
  }
  get applyClustering(): Locator {
    return this.byTestId('ApplyClustring');
  }
  get lowerFenceType(): Locator {
    return this.byTestId('LowerFenceType');
  }
  get lowerFenceValue(): Locator {
    return this.byTestId('LowerFenceValue');
  }
  get upperFenceType(): Locator {
    return this.byTestId('UpperFenceType');
  }
  get upperFenceValue(): Locator {
    return this.byTestId('UpperFenceValue');
  }
  get lowerTrim(): Locator {
    return this.byTestId('LowerTrim');
  }
  get upperTrim(): Locator {
    return this.byTestId('UpperTrim');
  }
  get dynamicK(): Locator {
    return this.byTestId('Dynamic_val_K');
  }

  /** K of the open rule's own limits tab. */
  get valueOfK(): Locator {
    return this.kind === 'static' ? this.staticK : this.dynamicK;
  }

  /** "PAT Limit to Apply" of the visible limits tab (both tabs reuse the id). */
  get limitToApply(): Locator {
    return this.byTestId('LimitToApplyId').filter({ visible: true }).first();
  }

  // ---- Bin details
  private binId(field: 'bin-number' | 'bin-name' | 'soft-bin-number' | 'soft-bin-name' | 'pass-fail-flag', side: LimitSide): string {
    return `custom-${field}-${side}-${this.kind}`;
  }
  hardBinNumber(side: LimitSide): Locator {
    return this.byTestId(this.binId('bin-number', side));
  }
  hardBinName(side: LimitSide): Locator {
    return this.byTestId(this.binId('bin-name', side));
  }
  softBinNumber(side: LimitSide): Locator {
    return this.byTestId(this.binId('soft-bin-number', side));
  }
  softBinName(side: LimitSide): Locator {
    return this.byTestId(this.binId('soft-bin-name', side));
  }
  binFlag(side: LimitSide): Locator {
    return this.byTestId(this.binId('pass-fail-flag', side));
  }

  /** Fill a bin field and leave it (the app validates the bin on blur over /Rules/GetBinSummary). */
  async fillAndBlur(field: Locator, value: string): Promise<void> {
    await field.fill(value);
    await field.press('Tab');
    await waitForAjaxOverlayGone(this.page);
  }

  async enterBins(side: LimitSide, b: BinDetails, flag: string): Promise<void> {
    await this.fillAndBlur(this.hardBinNumber(side), b.hardBin);
    await this.fillAndBlur(this.hardBinName(side), b.hardName);
    await this.fillAndBlur(this.softBinNumber(side), b.softBin);
    await this.fillAndBlur(this.softBinName(side), b.softName);
    await this.binFlag(side).selectOption({ label: flag });
  }

  // ---- Email notification
  get hasOwner(): Locator {
    return this.byTestId('HasOwner');
  }
  get ownerName(): Locator {
    return this.byTestId('Owner_Name');
  }
  get ownerEmail(): Locator {
    return this.byTestId('Owner_Email');
  }

  // ---- Footer
  get saveButton(): Locator {
    return this.byTestId('btn-save').filter({ visible: true }).first();
  }
  get cancelButton(): Locator {
    return this.root.getByRole('button', { includeHidden: true, name: 'Cancel', exact: true }).filter({ visible: true }).first();
  }

  /** Save; resolves once the dialog has closed and the rules grid has reloaded. */
  async saveAndWaitClosed(): Promise<void> {
    await afterResponse(this.page, '/Rules/Rules', () => this.saveButton.click(), 60_000);
    await this.root.waitFor({ state: 'hidden', timeout: 30_000 });
  }

  /** The validation summary items shown after an invalid Save. */
  validationMessages(): Locator {
    return this.root.getByRole('listitem', { includeHidden: true }).filter({ visible: true }).filter({ hasText: /required|please|invalid|must/i });
  }

  /**
   * Why Save was refused. The app writes its summary into #error-message, which stays CSS-hidden (only a
   * warning icon appears on the offending tab), so visible-only lookups miss it (TC-PAT-REG-009, 2026-11-17:
   * "Please select seed limit values." with the icon on Dynamic Limits). Reads the text regardless of
   * visibility and names every tab carrying the warning icon.
   */
  async refusalSummary(): Promise<string> {
    const visible = await this.validationMessages().allInnerTexts();
    // The dialog holds more than one #error-message container (the first is empty), and a page-level id lookup
    // resolves only the first element with that id, so read every container inside the dialog.
    const hidden = (await this.byTestId('error-message').allTextContents().catch(() => [] as string[])).join(' ').replace(/\s+/g, ' ').trim();
    const tabs: string[] = [];
    for (const name of ['General', 'Parameter', 'Static Limits', 'Dynamic Limits', 'Email Notification'] as const) {
      const tab = this.tab(name);
      if ((await tab.count()) && (await tab.first().innerHTML()).includes('icon-warning-sign')) tabs.push(name);
    }
    const parts = [...new Set([...visible.map((m) => m.trim()), hidden].filter(Boolean))];
    return `${parts.join(' | ') || '(no message)'}${tabs.length ? `; warning on tab(s): ${tabs.join(', ')}` : ''}`;
  }

  async close(): Promise<void> {
    await this.cancelButton.click();
    await this.root.waitFor({ state: 'hidden', timeout: 15_000 });
  }
  /**
   * Waits for the dialog to close; false if it is still open after the timeout. Save reloads the whole
   * page, so visibility is polled and an evaluation interrupted by that navigation is simply retried.
   */
  async waitClosed(timeout = 30_000): Promise<boolean> {
    try {
      await pollFor(async () => ((await this.root.isVisible()) ? undefined : true), { timeout, interval: 500, message: 'dialog to close' });
      return true;
    } catch {
      return false;
    }
  }
}
