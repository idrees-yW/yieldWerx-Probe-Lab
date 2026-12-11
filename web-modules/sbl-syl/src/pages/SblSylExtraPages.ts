/**
 * Additional page objects for the SBL/SYL suite (rule form details, grids, dashboard hold/release). Locators and
 * actions only, no assertions. Kept apart from SblSylPages.ts so the two files can evolve independently.
 * Locators come from the headed recon of 2026-11-26 on 4.2.27.22023 (web-modules/gdbn/reports/sbl-syl-recon/).
 */
import type { Locator, Page } from '@playwright/test';

export interface SelectInfo {
  label: string;
  id: string;
  selected: string;
  options: string[];
}
export interface ControlInfo {
  id: string;
  type: string;
  text: string;
  enabled: boolean;
  checked: boolean | null;
}

const norm = (s: string): string => s.replace(/\s+/g, ' ').trim();
const key = (s: string): string => norm(s).replace(/\s*:$/, '').toLowerCase();

/** Known control ids behind visible labels of the Create SBL/SYL Rule window. */
const CHECKBOX_IDS: Record<string, string[]> = {
  'monitor sbl': ['IsExecuteSBL1'],
  'monitor syl': ['IsExecuteSYL1'],
  'apply rule on device level': ['IsDeviceRule'],
  'include in yield': ['IncludeInYield'],
  'use robust statistics calculation': ['IsSblRobustStatisticsCalculation', 'IsSylRobustStatisticsCalculation'],
  'sigma value for sbl2': ['IsExecuteSBL2'],
  'sigma value for syl2': ['IsExecuteSYL2'],
};
const FIELD_IDS: Record<string, string> = {
  'sigma value for sbl1': 'SBLSignamValue',
  'sigma value for sbl2': 'SBL2SignamValue',
  'sigma value for syl1': 'SYLSignamValue',
  'sigma value for syl2': 'SYL2SignamValue',
};

export class SblSylRuleFormPage {
  constructor(private readonly page: Page) {}
  dialog(): Locator {
    return this.page.locator('.modal:has(#Rule_Name)').first();
  }
  title(): Promise<string> {
    return this.dialog().locator('.modal-title, .modal-header').first().innerText().then(norm);
  }
  activePane(): Locator {
    return this.dialog().locator('.tab-pane.active').first();
  }
  /** visible <select>s of the window with the label text written just before them */
  visibleSelects(): Promise<SelectInfo[]> {
    return this.dialog().evaluate((root) => {
      const n = (s: string): string => s.replace(/\s+/g, ' ').trim();
      const labelOf = (el: Element): string => {
        let prev = el.previousElementSibling;
        while (prev && !n(prev.textContent ?? '')) prev = prev.previousElementSibling;
        if (prev) return n(prev.textContent ?? '');
        const parentText = n((el.parentElement?.textContent ?? '').replace(el.textContent ?? '', ''));
        return parentText;
      };
      return [...root.querySelectorAll('select')]
        .filter((s) => (s as HTMLElement).getBoundingClientRect().width > 0)
        .map((s) => {
          const sel = s as HTMLSelectElement;
          return { label: labelOf(s), id: s.id, selected: n(sel.selectedOptions[0]?.text ?? ''), options: [...sel.options].map((o) => n(o.text)) };
        });
    });
  }
  async selectByLabel(label: string): Promise<SelectInfo | undefined> {
    // ids harvested on 4.2.27.22023 (recon 2026-11-26); the label text next to these selects is not reliable
    const ids: Record<string, string[]> = {
      'template wafer type': ['TemplateTypesByWafer'],
      'template screen type': ['TemplateTypesByScreen'],
      'yield calculation on': ['YieldCalculationOn'],
      'bin type': ['BinType'],
    };
    const all = await this.visibleSelects();
    const k = key(label);
    if (ids[k]) return all.find((s) => ids[k]!.includes(s.id));
    if (k === 'monitor by') return all.find((s) => s.options.includes('Lot') || s.options.includes('Screen'));
    return all.find((s) => key(s.label).endsWith(k));
  }
  async chooseInSelect(label: string, option: string): Promise<void> {
    const s = await this.selectByLabel(label);
    if (!s) throw new Error(`no visible drop down labelled "${label}"`);
    const loc = s.id ? this.dialog().locator(`select#${s.id}`).filter({ visible: true }).first() : this.dialog().locator('select').filter({ visible: true }).first();
    await loc.selectOption({ label: option });
    await this.page.waitForTimeout(800);
  }
  /** checkbox behind a visible label (known id first, then a label search inside the window) */
  async checkbox(label: string): Promise<Locator> {
    const k = key(label);
    for (const id of CHECKBOX_IDS[k] ?? []) {
      const loc = this.dialog().locator(`#${id}`);
      if (await loc.isVisible().catch(() => false)) return loc;
    }
    return this.dialog().locator('label').filter({ visible: true }).filter({ hasText: label.replace(/\s*:$/, '') }).locator('input[type=checkbox]').first();
  }
  field(label: string): Locator {
    const id = FIELD_IDS[key(label)];
    if (!id) throw new Error(`no known field id for "${label}"`);
    return this.dialog().locator(`#${id}`);
  }
  /** robust inputs, ids as the SBYL_Rules columns (InitialSBLMedianValue, InitialSBLIQRValue, ...) */
  robustInput(tab: 'SBL' | 'SYL', what: 'Median' | 'IQR'): Locator {
    return this.dialog().locator(`#Initial${tab}${what}Value`);
  }
  /** is a text shown anywhere visible on the active tab */
  async textShown(text: string): Promise<boolean> {
    const t = norm(text).toLowerCase();
    return this.activePane().evaluate((pane, want) => {
      const n = (s: string): string => s.replace(/\s+/g, ' ').trim().toLowerCase();
      const visible = (e: Element): boolean => (e as HTMLElement).getBoundingClientRect().width > 0 && getComputedStyle(e as HTMLElement).visibility !== 'hidden';
      return [...pane.querySelectorAll('*')].some((e) => visible(e) && n([...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join(' ')).includes(want));
    }, t);
  }
  /** radio of the active tab whose label text contains the given words */
  radio(text: string): Locator {
    return this.activePane().locator('label').filter({ visible: true }).filter({ hasText: text.split(' ')[0] ?? text }).filter({ hasText: /Median/ }).locator('input[type=radio]').first();
  }
  /** every visible input / select / button of the active tab with its enabled state */
  activeControls(): Promise<ControlInfo[]> {
    return this.activePane().evaluate((pane) => {
      const n = (s: string): string => s.replace(/\s+/g, ' ').trim();
      return [...pane.querySelectorAll('input, select, textarea, button')]
        .filter((e) => (e as HTMLElement).getBoundingClientRect().width > 0 && (e as HTMLInputElement).type !== 'hidden')
        .map((e) => {
          const i = e as HTMLInputElement;
          const txt = n(i.value && (i.type === 'button' || i.type === 'submit') ? i.value : (e.closest('label')?.textContent ?? e.parentElement?.textContent ?? ''));
          return { id: e.id, type: i.type, text: txt.slice(0, 60), enabled: !i.disabled && !i.readOnly, checked: i.type === 'checkbox' || i.type === 'radio' ? i.checked : null };
        });
    });
  }
  greenLimits(): Promise<string[]> {
    return this.activePane().getByText(/S[BY]L1\s*:/).filter({ visible: true }).allInnerTexts().then((a) => a.map((x) => norm(x.split('\n')[0] ?? x)));
  }
  greenColor(): Promise<string> {
    return this.activePane().getByText(/S[BY]L1\s*:/).filter({ visible: true }).first().evaluate((e) => getComputedStyle(e).color);
  }
  /** the visible Bin# values ticked in the Bins : T/S grid */
  tickedBins(): Promise<string[]> {
    return this.dialog().locator('#BinsGrid tr.jqgrow').evaluateAll((rs) => rs.filter((r) => (r.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked).map((r) => (r.querySelectorAll('td')[2]?.textContent ?? '').trim()));
  }
  binRowCount(): Promise<number> {
    return this.dialog().locator('#BinsGrid tr.jqgrow').count();
  }
  async untickBin(bin: string): Promise<boolean> {
    const rows = this.dialog().locator('#BinsGrid tr.jqgrow');
    const k = await rows.count();
    for (let i = 0; i < k; i++) {
      if ((await rows.nth(i).locator('td').nth(2).innerText()).trim() === bin) {
        await rows.nth(i).locator('input[type=checkbox]').first().uncheck();
        return true;
      }
    }
    return false;
  }
  /** "Wafer Bins Details" values after Calculate: header -> value of the first data row */
  static parseDetails(rows: string[]): Record<string, string> {
    const header = rows.find((r) => /Mean\(%\)/.test(r));
    const data = rows.find((r) => r !== header && /\d/.test(r));
    if (!header || !data) return {};
    const h = header.split('|').map((x) => x.trim());
    const d = data.split('|').map((x) => x.trim());
    return Object.fromEntries(h.map((k, i) => [k, d[i] ?? '']));
  }
}

/** jqGrid helpers shared by the Rules, Templates and Dashboard grids */
export class SblSylGrid {
  constructor(private readonly page: Page) {}
  headers(): Promise<string[]> {
    return this.page.locator('.ui-jqgrid-htable th').filter({ visible: true }).allInnerTexts().then((a) => a.map(norm).filter(Boolean));
  }
  /** cell text of a row under a header (via the th id that the td's aria-describedby points at) */
  cell(row: Locator, header: string): Promise<string> {
    return row.evaluate((tr, h) => {
      const n = (s: string): string => s.replace(/\s+/g, ' ').trim();
      const grid = tr.closest('.ui-jqgrid');
      const th = [...(grid?.querySelectorAll('.ui-jqgrid-htable th') ?? [])].find((t) => n(t.textContent ?? '') === h);
      if (!th) return `__no_header:${h}`;
      const td = tr.querySelector(`td[aria-describedby="${th.id}"]`);
      return n(td?.textContent ?? '');
    }, header);
  }
  rowsWithIds(ids: number[]): Locator {
    const re = new RegExp(`^(${ids.join('|') || 'none'})$`);
    return this.page.locator('tr.jqgrow').filter({ has: this.page.locator('td[aria-describedby$="_Id"]', { hasText: re }) });
  }
  ids(): Promise<number[]> {
    // the Id column is hidden: innerText of a hidden cell is "" (run 6), so read textContent; frozen columns can repeat rows, so dedupe
    return this.page.locator('tr.jqgrow td[aria-describedby$="_Id"]').allTextContents().then((a) => [...new Set(a.map((x) => Number(x.trim())).filter((x) => x > 0))]);
  }
  async openColumnChooser(): Promise<string> {
    await this.page.getByText('Columns', { exact: true }).filter({ visible: true }).first().click();
    const dlg = this.page.locator('.ui-dialog, .modal').filter({ visible: true }).filter({ hasText: /Select columns/i }).first();
    await dlg.waitFor({ state: 'visible', timeout: 15_000 });
    return norm(await dlg.innerText());
  }
  async chooseColumns(names: string[]): Promise<string[]> {
    const dlg = this.page.locator('.ui-dialog, .modal').filter({ visible: true }).filter({ hasText: /Select columns/i }).first();
    const added: string[] = [];
    for (const nme of names) {
      const item = dlg.getByText(nme, { exact: true }).first();
      if (await item.isVisible().catch(() => false)) {
        await item.click().catch(() => undefined);
        added.push(nme);
      }
    }
    await dlg.getByText(/^Ok$/i).first().click().catch(() => undefined);
    await this.page.waitForTimeout(1500);
    return added;
  }
}

/** SBL/SYL Template window extras */
export class SblSylTemplateExtras {
  constructor(private readonly page: Page) {}
  /** View Chart link of a template row; returns the page the chart opened in (popup or same tab) */
  async viewChart(row: Locator): Promise<{ target: Page; popup: boolean }> {
    const link = row.getByRole('link', { name: 'View Chart' }).first();
    const [popup] = await Promise.all([this.page.context().waitForEvent('page', { timeout: 15_000 }).catch(() => null), link.click()]);
    const target = popup ?? this.page;
    await target.waitForLoadState('load').catch(() => undefined);
    await target.locator('#btn-refresh-charts').waitFor({ state: 'visible', timeout: 120_000 }).catch(() => undefined);
    await target.waitForTimeout(10_000);
    return { target, popup: popup !== null };
  }
  /** the two action links of a row in order, with their vertical position */
  actionLinks(row: Locator): Promise<{ text: string; top: number; enabled: boolean; href: string }[]> {
    return row.locator('a').evaluateAll((as) =>
      as
        .map((a) => ({ text: (a.textContent ?? '').trim(), top: a.getBoundingClientRect().top, enabled: !(a as HTMLAnchorElement).hasAttribute('disabled') && getComputedStyle(a).pointerEvents !== 'none', href: (a as HTMLAnchorElement).getAttribute('href') ?? '' }))
        .filter((a) => /View Chart|Update Settings/.test(a.text)),
    );
  }
  /** date filters of the template / dashboard window (read-only date pickers set through their API) */
  async setDate(id: 'FromDate' | 'ToDate', mmddyyyy: string): Promise<string> {
    return this.page.evaluate(
      ([fid, v]) => {
        const el = document.querySelector(`#${fid}`) as HTMLInputElement | null;
        if (!el) return `no #${fid}`;
        type JQ = (e: Element) => { datepicker?: (a: string, b: Date) => void; trigger?: (e: string) => void };
        const jq = (window as unknown as { $?: JQ }).$;
        const [m, d, y] = v.split('/').map(Number);
        try {
          jq?.(el).datepicker?.('setDate', new Date(y!, m! - 1, d!));
        } catch {
          /* plain input */
        }
        if (el.value !== v) el.value = v;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return el.value;
      },
      [id, mmddyyyy] as const,
    );
  }
  filterValues(): Promise<{ devices: string[]; chips: string[]; from: string; to: string }> {
    return this.page.evaluate(() => {
      const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
      const chips = [...document.querySelectorAll('.select2-selection__choice, .chosen-choices .search-choice, .chip, .tag')].map((c) => (c.textContent ?? '').replace(/[×x]\s*$/, '').trim()).filter(Boolean);
      return {
        devices: s ? [...s.selectedOptions].map((o) => o.text.trim()).filter((t) => t) : [],
        chips,
        from: (document.querySelector('#FromDate') as HTMLInputElement | null)?.value ?? '',
        to: (document.querySelector('#ToDate') as HTMLInputElement | null)?.value ?? '',
      };
    });
  }
  /** types into the visible search box of the Devices multi-select and confirms with Enter */
  async typeDevice(text: string): Promise<void> {
    const box = this.page.locator('.select2-search__field, .chosen-search-input, input.search-field').filter({ visible: true }).first();
    await box.click();
    await box.fill(text);
    await this.page.waitForTimeout(1000);
    await box.press('Enter');
    await this.page.waitForTimeout(800);
  }
  errorMessages(): Promise<string[]> {
    return this.page.locator('.alert-danger, .toast-error, .bootbox-body, .field-validation-error').filter({ visible: true }).allInnerTexts();
  }
}

/** SBL/SYL Dashboard extras: Wafer Processed List Per Device and Lot Hold Disposition */
export class SblSylDashboardExtras {
  constructor(private readonly page: Page) {}
  processedList(): Locator {
    return this.page.locator('.portlet, .panel, .box, div').filter({ has: this.page.getByText('Wafer Processed List Per Device', { exact: false }) }).last();
  }
  lotRow(lot: string): Locator {
    return this.processedList().locator('tr').filter({ hasText: lot }).first();
  }
  async scrollToList(): Promise<void> {
    await this.page.getByText('Wafer Processed List Per Device', { exact: false }).first().scrollIntoViewIfNeeded();
  }
  async narrow(lot: string, testProgram: string): Promise<void> {
    const list = this.processedList();
    for (const [col, v] of [
      ['Lot', lot],
      ['Test Program', testProgram],
    ] as const) {
      const th = list.locator('th').filter({ hasText: new RegExp(col) }).first();
      const id = await th.getAttribute('id').catch(() => null);
      const box = id ? list.locator(`#gs_${id.split('_').slice(1).join('_')}`) : list.locator('input[id^=gs_]').first();
      if (await box.isVisible().catch(() => false)) {
        await box.fill(v);
        await box.press('Enter');
        await this.page.waitForTimeout(2500);
      }
    }
  }
  async checkLot(lot: string): Promise<void> {
    await this.lotRow(lot).locator('input[type=checkbox]').first().check();
  }
  async clickAction(name: 'Hold' | 'Release'): Promise<void> {
    await this.page.getByRole('button', { name }).or(this.page.locator(`input[value="${name}"]`)).filter({ visible: true }).first().click();
    await this.page.waitForTimeout(2000);
  }
  holdDialog(): Locator {
    return this.page.locator('.modal, .ui-dialog, .bootbox').filter({ visible: true }).filter({ hasText: 'Lot Hold Disposition' }).first();
  }
  async confirmComment(comment: string): Promise<void> {
    const dlg = this.holdDialog();
    await dlg.locator('textarea, input[type=text]').filter({ visible: true }).first().fill(comment);
    await dlg.getByRole('button', { name: 'Confirm' }).or(dlg.locator('input[value="Confirm"]')).first().click();
    await this.page.waitForTimeout(4000);
  }
  lotStatus(lot: string): Promise<string> {
    return this.lotRow(lot).evaluate((tr) => {
      const n = (s: string): string => s.replace(/\s+/g, ' ').trim();
      const grid = tr.closest('.ui-jqgrid') ?? tr.closest('table');
      const th = [...(grid?.querySelectorAll('th') ?? [])].find((t) => /Lot status/i.test(n(t.textContent ?? '')));
      const td = th?.id ? tr.querySelector(`td[aria-describedby="${th.id}"]`) : null;
      return n(td?.textContent ?? '__no Lot status column');
    });
  }
}
