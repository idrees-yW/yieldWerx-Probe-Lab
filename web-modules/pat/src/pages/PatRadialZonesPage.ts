import { type Locator, type Page } from '@playwright/test';

import { AppDialogs } from '@components/AppDialogs';
import { JqGrid } from '@components/JqGrid';
import { assertSuiteName } from '@core/suite';
import { afterResponse, pollFor, waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

/** Case vocabulary -> the app's option captions (Lookups 89-98). */
export function waferSizeLabel(mm: string): string {
  const map: Record<string, string> = {
    '25': '1 inch(25mm)',
    '50': '2 inch(50mm)',
    '75': '3 inch(75mm)',
    '100': '4 inch(100mm)',
    '125': '5 inch(125mm)',
    '150': '6 inch(150mm)',
    '200': '8 inch(200mm)',
    '300': '12 inch(300mm)',
  };
  const label = map[mm];
  if (!label) throw new Error(`No Wafer Size option for ${mm} mm`);
  return label;
}

export function uomLabel(uom: string): string {
  const u = uom.trim().toLowerCase();
  if (u === 'mm' || u === 'millimeter') return 'millimeter';
  if (u === 'in' || u === 'inch' || u === 'inches') return 'inches';
  throw new Error(`No UOM option for "${uom}"`);
}

/**
 * PatRadialZonesPage — Quality & PAT > PAT > PAT Radial Zones
 * (/PAT/PATRadialZones), jqGrid `PATRadialZonesGrid` over
 * /PAT/GetPATRadialZonesGrid. The Create / Edit / Copy dialog is
 * `#pat-radial-zone-dialog` (title "Create|Edit|Copy PAT Radial Zone"); its
 * distance rows are `zone-distance-<i>` blocks whose only input is a number
 * field without id, reached by role inside each block. Save is "Save" on
 * Create/Copy and "Update" on Edit (same id, btn-save). Saving and deleting
 * end in a jQuery UI "Information" pop-up with an "Ok" button.
 */
export class PatRadialZonesPage extends BasePage {
  readonly path = '/PAT/PATRadialZones';
  readonly grid: JqGrid;
  readonly dialogs: AppDialogs;

  constructor(page: Page) {
    super(page);
    this.grid = new JqGrid(page, 'PATRadialZonesGrid');
    this.dialogs = new AppDialogs(page);
  }

  override async goto(): Promise<void> {
    await afterResponse(this.page, '/PAT/GetPATRadialZonesGrid', () => this.page.goto(this.path));
    await this.waitForReady();
  }

  override async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
    await this.grid.table.waitFor({ state: 'attached' });
    await waitForAjaxOverlayGone(this.page);
  }

  // ---- dialog
  get dialog(): Locator {
    return this.page.getByTestId('pat-radial-zone-dialog');
  }
  get zoneName(): Locator {
    return this.dialog.getByTestId('ZoneName');
  }
  get waferSize(): Locator {
    return this.dialog.getByTestId('WaferSizeId');
  }
  get uom(): Locator {
    return this.dialog.getByTestId('UnitOfMeasurementId');
  }
  get noOfZones(): Locator {
    return this.dialog.getByTestId('NoOfZones');
  }
  get applyButton(): Locator {
    return this.dialog.getByTestId('applyNoOfZones');
  }
  get saveButton(): Locator {
    return this.dialog.getByTestId('btn-save');
  }
  get cancelButton(): Locator {
    return this.dialog.getByTestId('btn-cancel');
  }
  get dialogTitle(): Locator {
    return this.dialog.getByText(/(Create|Edit|Copy) PAT Radial Zone/).first();
  }

  /** The zone-distance rows rendered by Apply. */
  zoneRows(): Locator {
    return this.dialog.getByTestId('tblZoneDistances').locator('[id^="zone-distance-"]').filter({ visible: true });
  }

  distanceInput(index: number): Locator {
    return this.zoneRows().nth(index).getByRole('spinbutton', { includeHidden: true });
  }

  get newZoneButton(): Locator {
    return this.page.getByText('New PAT Radial Zone', { exact: true }).first();
  }

  async openNew(): Promise<void> {
    await waitForAjaxOverlayGone(this.page);
    await this.newZoneButton.click();
    await this.zoneName.waitFor({ state: 'visible', timeout: 20_000 });
    await this.waitForDialogShown();
  }

  async selectedText(select: Locator): Promise<string> {
    return select.evaluate((s) => {
      const el = s as HTMLSelectElement;
      return el.selectedIndex >= 0 ? (el.options[el.selectedIndex]?.text ?? '').trim() : '';
    });
  }

  async apply(): Promise<void> {
    const want = Number(await this.noOfZones.inputValue());
    await this.applyButton.click();
    await pollFor(async () => ((await this.zoneRows().count()) === want ? true : undefined), {
      timeout: 10_000,
      message: `${want} zone rows after Apply`,
    }).catch(() => undefined);
  }

  async enterDistances(values: readonly string[]): Promise<void> {
    for (let i = 0; i < values.length; i++) await this.distanceInput(i).fill(values[i] as string);
  }

  /** Save/Update; resolves with the Information pop-up text (the caller presses Ok). */
  async saveAndReadInfo(): Promise<string> {
    const name = await this.zoneName.inputValue();
    if (name) assertSuiteName(name, 'PAT radial zone');
    await this.saveButton.click();
    const info = this.dialogs.dialog(/Information/);
    await info.waitFor({ state: 'visible', timeout: 30_000 });
    return ((await info.textContent()) ?? '').replace(/\s+/g, ' ').trim();
  }

  /** The jQuery UI "Ok" button of the Information pop-up; refreshes the grid. */
  async acknowledgeInfo(): Promise<void> {
    const ok = this.page.getByRole('button', { includeHidden: true, name: /^ok$/i }).filter({ visible: true }).last();
    await afterResponse(this.page, '/PAT/GetPATRadialZonesGrid', () => ok.click(), 30_000).catch(async () => undefined);
    await waitForAjaxOverlayGone(this.page);
  }

  // ---- grid
  row(name: string): Locator {
    return this.grid.rowWhere('zoneName', name).first();
  }

  async exists(name: string, timeout = 5_000): Promise<boolean> {
    try {
      await this.row(name).waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }

  private rowButton(name: string, which: 'edit' | 'copy' | 'delete'): Locator {
    const b = this.row(name).getByRole('button', { includeHidden: true });
    return which === 'edit' ? b.first() : which === 'copy' ? b.nth(1) : b.last();
  }

  async openEdit(name: string): Promise<void> {
    assertSuiteName(name, 'PAT radial zone');
    await this.rowButton(name, 'edit').click();
    await pollFor(async () => ((await this.zoneName.inputValue()) === name ? true : undefined), { timeout: 20_000, message: 'edit pre-fill' });
    await this.waitForPrefilledRows();
    await this.waitForDialogShown();
  }

  async openCopy(name: string): Promise<void> {
    await this.rowButton(name, 'copy').click();
    await pollFor(async () => ((await this.zoneName.inputValue()) ? true : undefined), { timeout: 20_000, message: 'copy pre-fill' });
    await this.waitForPrefilledRows();
    await this.waitForDialogShown();
  }

  /**
   * The zone dialog is a Bootstrap "fade" modal: its rows are pre-filled while it is still fading in (opacity 0
   * -> 1 over ~0.5 s after the partial loads). "# of Zones" + Apply used during that fade gave 3 rows (Apply
   * lost) or 6 rows (Zone# 1,2,3,2,3,4) instead of 4; after the fade it gave 4 every time (TC-PAT-REG-013
   * triage 2026-11-18, reports/triage/013). A person cannot act inside that window, so wait for it to finish.
   */
  async waitForDialogShown(): Promise<void> {
    await pollFor(
      async () =>
        (await this.dialog.evaluate((el) => {
          const modal = el.closest('.modal') ?? el;
          return modal.classList.contains('in') && getComputedStyle(modal).opacity === '1';
        }))
          ? true
          : undefined,
      { timeout: 10_000, interval: 100, message: 'zone dialog fade-in finished' },
    );
  }

  /** "# of Zones" the way a person enters it: click, select the old value, type the new one, leave the field. */
  async enterNoOfZones(value: string): Promise<void> {
    await this.noOfZones.click();
    await this.noOfZones.press('Control+A');
    await this.noOfZones.pressSequentially(value);
    await this.noOfZones.press('Tab');
  }

  /** The source zone's distance rows render after its name; wait for them so Apply is not overwritten. */
  private async waitForPrefilledRows(): Promise<void> {
    await pollFor(
      async () => {
        const want = Number(await this.noOfZones.inputValue());
        return want > 0 && (await this.zoneRows().count()) === want ? true : undefined;
      },
      { timeout: 20_000, message: 'pre-filled zone distance rows' },
    );
  }

  async checkRows(names: readonly string[]): Promise<void> {
    for (const n of names) {
      assertSuiteName(n, 'PAT radial zone');
      const cb = this.grid.rowCheckbox(this.row(n));
      if (!(await cb.isChecked())) await cb.check();
    }
  }

  get deleteSelectedButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: 'Delete', exact: true }).filter({ visible: true }).first();
  }

  get clearFilterButton(): Locator {
    return this.page.getByRole('button', { includeHidden: true, name: 'Clear Filter', exact: true });
  }

  /** Types into a toolbar filter and waits for the grid to re-query. */
  async filter(column: string, text: string): Promise<void> {
    const input = this.grid.filterInput(column);
    await input.fill(text);
    await afterResponse(this.page, '/PAT/GetPATRadialZonesGrid', () => input.press('Enter'), 30_000).catch(async () => undefined);
    await waitForAjaxOverlayGone(this.page);
  }

  async listedNames(): Promise<string[]> {
    return this.grid.cellLocator('zoneName').evaluateAll((tds) => tds.map((t) => (t.textContent ?? '').trim()));
  }

  /** Deletes one suite zone by ticking it and confirming (used by teardown). */
  async deleteZone(name: string): Promise<string> {
    await this.checkRows([name]);
    await this.deleteSelectedButton.click();
    await this.dialogs.button('Yes').click();
    const info = this.dialogs.dialog(/Information/);
    await info.waitFor({ state: 'visible', timeout: 30_000 });
    const text = ((await info.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    await this.acknowledgeInfo();
    return text;
  }
}
