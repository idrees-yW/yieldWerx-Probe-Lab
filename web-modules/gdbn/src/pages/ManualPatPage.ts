import { type Locator } from '@playwright/test';

import { assertWaferWritesAllowed } from '@core/safety';
import { waitForAjaxOverlayGone } from '@core/waits';
import { BasePage } from './BasePage';

/**
 * Manual PAT (/PAT/ManualPatSelectionNew?Type=2), used only for the
 * YWPW-24066 cases (PAT on a GDBN / GDBN-Z source wafer). Recon pat-09 /
 * pat-11: list boxes Facility, DeviceName, TestProgram, Lots; wafers grid
 * WafersGrid (row checkbox jqg_WafersGrid_<Wafer_Sequence>, which lists the
 * G / Z wafers too); PoliciesGrid; RUN PAT #btn-calculate; EXECUTE; the rule
 * summary table carries "Original Good Count" (the PAT population).
 */
export class ManualPatPage extends BasePage {
  readonly path = '/PAT/ManualPatSelectionNew?Type=2';

  private async pick(id: string, label: string): Promise<void> {
    const s = this.byTestId(id);
    await s.locator('option', { hasText: label }).first().waitFor({ state: 'attached', timeout: 60_000 });
    const cur = await s.evaluate((e: HTMLSelectElement) => [...e.selectedOptions].map((o) => o.text.trim()));
    if (cur.length !== 1 || cur[0] !== label) {
      await s.selectOption({ label });
      await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    }
  }

  async select(facility: string, device: string, testProgram: string, lot: string): Promise<void> {
    await this.pick('Facility', facility);
    await this.pick('DeviceName', device);
    await this.pick('TestProgram', testProgram);
    await this.pick('Lots', lot);
    await this.byTestId('WafersGrid').locator('tr.jqgrow').first().waitFor({ state: 'visible', timeout: 60_000 });
  }

  async selectOnlyWafer(seq: number): Promise<void> {
    const rows = this.byTestId('WafersGrid').locator('tr.jqgrow');
    let ids = await rows.evaluateAll((rs) => rs.map((r) => Number(r.id)));
    if (!ids.includes(seq)) {
      // The grid pages at 20 rows sorted by Wafer ID as text ("1", "10", "2", ...): once the suites have generated
      // P / MP / G / MG / Z / MZ wafers, a later wafer's rows are on page 2 (combined run 2026-11-25, TC-GDBN-REG-039..041).
      // Show every row on one page instead of paging.
      await this.page.evaluate(() => {
        const jq = (window as unknown as { $: (s: string) => { jqGrid: (m: string, p: object) => { trigger: (e: string) => void } } }).$;
        jq('#WafersGrid').jqGrid('setGridParam', { rowNum: 100000 }).trigger('reloadGrid');
      });
      await waitForAjaxOverlayGone(this.page).catch(() => undefined);
      await this.page.waitForFunction((n) => document.querySelectorAll('#WafersGrid tr.jqgrow').length > n, ids.length, { timeout: 60_000 }).catch(() => undefined);
      ids = await rows.evaluateAll((rs) => rs.map((r) => Number(r.id)));
    }
    if (!ids.includes(seq)) throw new Error(`Wafer_Sequence ${seq} is not offered in the Manual PAT wafers grid (offered: ${ids.join(',')})`);
    for (const id of ids) await this.byTestId(`jqg_WafersGrid_${id}`).setChecked(id === seq);
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  async selectPolicy(name: string): Promise<void> {
    const cell = this.byTestId('PoliciesGrid').getByRole('gridcell', { name, exact: true });
    await cell.first().waitFor({ state: 'visible', timeout: 60_000 });
    await cell.first().click();
  }

  async runAndExecute(): Promise<void> {
    await this.byTestId('btn-calculate').click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    const exec = this.page.getByRole('button', { name: /^execute$/i });
    await exec.first().waitFor({ state: 'visible', timeout: 180_000 });
    await exec.first().click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  /** "Original Good Count" of the rule summary row — the PAT population. */
  async populationCount(): Promise<number> {
    const header = this.page.getByRole('columnheader', { name: 'Original Good Count' }).first();
    await header.waitFor({ state: 'visible', timeout: 120_000 });
    const v = await header.evaluate((th) => {
      const grid = th.closest('.ui-jqgrid');
      const ths = [...(grid?.querySelectorAll('th') ?? [])];
      const idx = ths.indexOf(th as HTMLTableCellElement);
      const row = grid?.querySelector('tr.jqgrow');
      return row ? (row.querySelectorAll('td')[idx]?.textContent ?? '').trim() : '';
    });
    return Number(v);
  }

  get saveButton(): Locator {
    return this.page.getByRole('button', { name: 'SAVE TO YIELDWERX', exact: true }).filter({ visible: true }).first();
  }

  async save(): Promise<void> {
    assertWaferWritesAllowed('Manual PAT SAVE TO YIELDWERX');
    await this.saveButton.click();
    const ok = this.page.locator('.modal, .bootbox').filter({ visible: true }).getByRole('button', { name: /^(save|yes|ok|confirm)$/i }).first();
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }
}
