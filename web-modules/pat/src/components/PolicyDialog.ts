import { type Locator, type Page } from '@playwright/test';

import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BaseComponent } from './BaseComponent';
import { JqGrid } from './JqGrid';

export const ON_POLICY_EXECUTION = {
  'Match Test Name & Test Number': 'PolicyParameterTypeBoth',
  'Match Test Name Only': 'PolicyParameterTypeName',
  'Match Test Number Only': 'PolicyParameterTypeNumber',
} as const;
export type OnPolicyExecution = keyof typeof ON_POLICY_EXECUTION;

/**
 * PolicyDialog — "Create Policy" (New Policy / Edit / Copy on PAT Policies),
 * Bootstrap modal `#created-policy`. The PAT Rules table inside it is jqGrid
 * `GetStaticRuleGrid`, reloaded over /Policies/GetStaicRulesForPolicy (app's
 * spelling) for every Facility / Device / Test Program / Bin Type / Rule Type
 * change. "On Policy Execution" is the PolicyParameterType radio group.
 */
export class PolicyDialog extends BaseComponent {
  readonly rules: JqGrid;

  constructor(page: Page) {
    super(page, page.getByTestId('created-policy'));
    this.rules = new JqGrid(page, 'GetStaticRuleGrid');
  }

  /** The dialog container (for visibility assertions in steps). */
  get container(): Locator {
    return this.root;
  }

  async waitOpen(): Promise<void> {
    await this.root.waitFor({ state: 'visible', timeout: 30_000 });
    await this.name.waitFor({ state: 'visible' });
    await waitForAjaxOverlayGone(this.page);
  }

  get name(): Locator {
    return this.byTestId('PolicyName');
  }
  get type(): Locator {
    return this.byTestId('ddlSelection');
  }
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
  get binType(): Locator {
    return this.byTestId('bintype');
  }
  get ruleType(): Locator {
    return this.byTestId('ruletype');
  }
  onExecution(option: OnPolicyExecution): Locator {
    return this.byTestId(ON_POLICY_EXECUTION[option]);
  }
  get multiSite(): Locator {
    return this.byTestId('IsMultiSiteLimitCalculation');
  }
  /** Dynamic Rule policies only: "Enable One-Time DPAT Limit Calculation" and "Number of Dies to Recalculate Limits". */
  get oneTimeDpat(): Locator {
    return this.byTestId('SingleCalculation');
  }
  get numberOfDies(): Locator {
    return this.byTestId('NumberOfDies');
  }
  get saveButton(): Locator {
    return this.byTestId('button-save');
  }
  get cancelButton(): Locator {
    return this.byTestId('cancel-btn');
  }

  async selectedText(select: Locator): Promise<string> {
    return select.evaluate((s) => {
      const el = s as HTMLSelectElement;
      return el.selectedIndex >= 0 ? (el.options[el.selectedIndex]?.text ?? '').trim() : '';
    });
  }

  /** Select an option and wait for the rule grid reload it triggers (if the value actually changes). */
  async selectAndReload(select: Locator, label: string): Promise<void> {
    if ((await this.selectedText(select)) === label) return;
    await afterResponse(this.page, '/Policies/GetStaicRulesForPolicy', () => select.selectOption({ label }), 60_000).catch(
      async () => undefined,
    );
    await waitForAjaxOverlayGone(this.page);
  }

  /** Waits until a select offers `label` (cascades fill lists asynchronously). */
  async waitForOption(select: Locator, label: string): Promise<void> {
    await pollFor(
      async () =>
        (await select.evaluate((s, l) => [...(s as HTMLSelectElement).options].some((o) => o.text.trim() === l), label)) ? true : undefined,
      { timeout: 30_000, message: `option "${label}"` },
    );
  }

  async selectScope(level: 'Test Program' | 'Device', facility: string, workCenter: string, device: string, testProgram?: string): Promise<void> {
    await this.waitForOption(this.type, level);
    await this.selectAndReload(this.type, level);
    await this.waitForOption(this.facility, facility);
    await this.selectAndReload(this.facility, facility);
    await this.waitForOption(this.workCenter, workCenter);
    await this.selectAndReload(this.workCenter, workCenter);
    await this.waitForOption(this.device, device);
    await this.selectAndReload(this.device, device);
    if (testProgram) {
      await this.waitForOption(this.testProgram, testProgram);
      await this.selectAndReload(this.testProgram, testProgram);
    }
  }

  /** Bin Type and Rule Type; the grid reload for the chosen rule type is awaited explicitly. */
  async selectBinAndRuleType(binType: string, ruleType: 'Static' | 'Dynamic'): Promise<void> {
    await this.selectAndReload(this.binType, binType);
    const label = `${ruleType} Rule`;
    const want = ruleType === 'Dynamic' ? 'isdynamic=True' : 'isdynamic=False';
    if ((await this.selectedText(this.ruleType)) === label) {
      // Re-select the other type and back so the visible grid is the one for this type.
      const other = ruleType === 'Dynamic' ? 'Static Rule' : 'Dynamic Rule';
      await this.selectAndReload(this.ruleType, other);
    }
    await afterResponse(this.page, (want === 'isdynamic=True' ? /GetStaicRulesForPolicy.*isdynamic=True/ : /GetStaicRulesForPolicy.*isdynamic=False/), () =>
      this.ruleType.selectOption({ label }),
    );
    await waitForAjaxOverlayGone(this.page);
  }

  ruleRow(rule: string): Locator {
    return this.rules.rowWith(rule).first();
  }

  async listedRules(): Promise<string[]> {
    const n = await this.rules.rowCount();
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const row = this.rules.rows().nth(i);
      const cells = await row.getByRole('gridcell', { includeHidden: true }).evaluateAll((tds) =>
        tds.map((td) => ({ col: td.getAttribute('aria-describedby') ?? '', text: (td.textContent ?? '').trim() })),
      );
      const nameCell = cells.find((c) => /_(Rule_?Name|RuleName)$/i.test(c.col));
      if (nameCell) out.push(nameCell.text);
    }
    return out;
  }

  /** Whether the rule's Select checkbox is ticked. */
  async isRuleEnabled(rule: string): Promise<boolean> {
    return this.rules.rowCheckbox(this.ruleRow(rule)).isChecked();
  }

  async setRuleEnabled(rule: string, enabled: boolean): Promise<void> {
    const row = this.ruleRow(rule);
    await row.waitFor({ state: 'visible', timeout: 30_000 });
    const cb = this.rules.rowCheckbox(row);
    if ((await cb.isChecked()) !== enabled) await cb.click();
    await pollFor(async () => ((await cb.isChecked()) === enabled ? true : undefined), { timeout: 5_000, message: `rule ${rule} enabled=${enabled}` });
  }

  async checkedOnExecution(): Promise<OnPolicyExecution | undefined> {
    for (const [label, id] of Object.entries(ON_POLICY_EXECUTION)) {
      if (await this.byTestId(id).isChecked()) return label as OnPolicyExecution;
    }
    return undefined;
  }

  /** Save; resolves once the dialog closes and the Policies grid reloads. */
  async saveAndWaitClosed(): Promise<void> {
    await afterResponse(this.page, '/Policies/Search', () => this.saveButton.click(), 60_000);
    await this.root.waitFor({ state: 'hidden', timeout: 30_000 });
  }

  async cancel(): Promise<void> {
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
