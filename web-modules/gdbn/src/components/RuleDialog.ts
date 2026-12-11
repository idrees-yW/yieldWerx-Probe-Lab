import { type Locator, type Page, type Response } from '@playwright/test';

import { filterIdByName, parseBinDetails, parseTrigger, splitList, type RuleSpec } from '@core/gdbnFixtures';
import { waitForAjaxOverlayGone } from '@core/waits';
import { resolveTrigger } from '@core/oracle';
import { BaseComponent } from './BaseComponent';

export type RuleTab = 'General' | 'Selection' | 'GDBN' | 'GDBN-Z';

const TAB_ID: Record<RuleTab, string> = {
  General: 'general-tab',
  Selection: 'parameter-tab',
  GDBN: 'gdbn-tab',
  'GDBN-Z': 'gdbnz-tab',
};

/** Field label (as the case text names it) -> control id (recon gd-02 / r1). */
const FIELD_ID: Record<string, { id: string; tab: RuleTab }> = {
  'Initial SFM Gross Filtering Threshold': { id: 'Gross_Threshold', tab: 'GDBN' },
  'Initial SFM Repeater Filtering Threshold': { id: 'Repeat_Threshold', tab: 'GDBN' },
  'GDBN-Z Threshold': { id: 'GDBNZ_Threshold', tab: 'GDBN-Z' },
  'Minimum Wafer to Run GDBN-Z': { id: 'GDBNZAfterNoofWafers', tab: 'GDBN-Z' },
  'Minimum Wafers to Run GDBN-Z': { id: 'GDBNZAfterNoofWafers', tab: 'GDBN-Z' },
  'Match Ratio Target': { id: 'MatchRatio_Target', tab: 'GDBN' },
};

/** Predefined bin sources on the GDBN tab (recon gd-02 / r5 ids). */
const SOURCE_ID: Record<string, string> = {
  'All Pass Bins': 'AllPassBins',
  'All Fail Bins': 'AllFailBins',
  'All Probe 1|M Fail Bins': 'AllProbe1|MFailBins',
  'All PAT Fail Bins': 'AllPATFailBins',
};

/**
 * "Create GDBN / GDBN-Z Rule" dialog (#create-rule) — used for create and
 * edit (the edit dialog keeps the same title). Tabs General / Selection /
 * GDBN / GDBN-Z; Save is input[name=toStep2] ("Save"), Cancel is
 * input[name=cancelStep1].
 *
 * Bin numbers (GDBN and GDBN-Z Bin Details) drive an asynchronous Default Bin
 * Map lookup that fills the bin colour. It reacts to real keystrokes only (the
 * swm KNOWN-ISSUES "custom bin number" finding), so they are typed with
 * pressSequentially and Tab, and every lookup response started while typing
 * is remembered so "the GDBN-Z bin lookup has completed" can await it.
 */
export class RuleDialog extends BaseComponent {
  private pendingLookups: Promise<Response | null>[] = [];

  constructor(page: Page) {
    // Rules page: #create-rule. Manual GDBN view also hosts a #created-rule modal; bind to whichever holds the form.
    super(page, page.getByTestId('create-rule').or(page.getByTestId('created-rule')).filter({ has: page.getByTestId('Rule_Name') }).first());
  }

  async waitOpen(): Promise<void> {
    await this.byTestId('Rule_Name').waitFor({ state: 'visible', timeout: 30_000 });
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  /** Open = its Save button is visible (Rule_Name is hidden whenever another tab is active). */
  async isOpen(): Promise<boolean> {
    return this.root.locator('input[name="toStep2"]').isVisible();
  }

  // ---- build 4.2.27.22021 Bin Selection (GDBN tab) ----

  /** "Specific Bin/s (optional) :" input of the GDBN tab's Bin Selection. */
  get specificInput(): Locator {
    return this.byTestId('CustomBinsGDBN');
  }

  get specificCheckbox(): Locator {
    return this.byTestId('chkCustomBinsGDBN');
  }

  /** Bin Selection radios: index 0 "Bin(s) to Pass" (value 140), 1 "Bin(s) to Fail" (value 139). */
  binSelectionRadio(name: string): Locator {
    const idx = ({ 'Bin(s) to Pass': 0, 'Bin(s) to Fail': 1 } as Record<string, number>)[name];
    if (idx === undefined) throw new Error(`Unknown Bin Selection option "${name}"`);
    return this.root.locator('input[name="rdbtnBinsGDBN"]').nth(idx);
  }

  sourceCheckbox(name: string): Locator {
    const id = SOURCE_ID[name];
    if (!id) throw new Error(`Unknown predefined bin source "${name}"`);
    return this.byTestId(id);
  }

  /** GDBN / GDBNZ Bin Details bin-number fields (3-digit limit, TC-GDBN-REG-013). */
  binNumberField(section: string, field: string): Locator {
    const z = section === 'GDBNZ Bin Details';
    if (!z && section !== 'GDBN Bin Details') throw new Error(`Unknown section "${section}"`);
    const base = { 'Hard Bin Number': 'custom-bin-number', 'Soft Bin Number': 'custom-soft-bin-number' }[field];
    if (!base) throw new Error(`Unknown field "${field}"`);
    return this.byTestId(z ? `${base}2` : base);
  }

  async typeBinNumber(section: string, field: string, value: string): Promise<void> {
    if (section === 'GDBNZ Bin Details') {
      await this.openTab('GDBN-Z');
      await this.byTestId('IsEnabledGDBNZ').check();
    } else await this.openTab('GDBN');
    const f = this.binNumberField(section, field);
    await f.click();
    await f.fill('');
    await f.pressSequentially(value, { delay: 60 });
  }

  async typeSpecific(value: string): Promise<void> {
    await this.openTab('GDBN');
    const f = this.specificInput;
    await f.click();
    await f.fill('');
    await f.pressSequentially(value, { delay: 60 });
    await f.press('Tab');
  }

  async openTab(tab: RuleTab): Promise<void> {
    await this.byTestId(TAB_ID[tab]).click();
    await this.root.getByTestId(tab === 'General' ? 'general' : tab === 'Selection' ? 'parameter' : tab === 'GDBN' ? 'GDBN' : 'GDBNZ').waitFor({ state: 'visible' });
  }

  field(id: string): Locator {
    return this.byTestId(id);
  }

  /** Types into a text field the way a user does (some fields only react to keystrokes). */
  async type(id: string, value: string): Promise<void> {
    const f = this.byTestId(id);
    await f.click();
    await f.fill('');
    await f.pressSequentially(value, { delay: 60 });
    await f.press('Tab');
  }

  async setByLabel(label: string, value: string): Promise<void> {
    const f = FIELD_ID[label];
    if (!f) throw new Error(`No control mapped for rule field "${label}"`);
    await this.openTab(f.tab);
    await this.type(f.id, value);
  }

  async setName(name: string): Promise<void> {
    await this.openTab('General');
    await this.byTestId('Rule_Name').fill(name);
  }

  async setDescription(text: string): Promise<void> {
    await this.openTab('General');
    await this.byTestId('Description').fill(text);
  }

  private async selectCascade(id: string, label: string): Promise<void> {
    const s = this.byTestId(id);
    await s.locator('option', { hasText: label }).first().waitFor({ state: 'attached', timeout: 30_000 });
    const current = await s.evaluate((e: HTMLSelectElement) => e.options[e.selectedIndex]?.text.trim() ?? '');
    if (current !== label) {
      await s.selectOption({ label });
      await waitForAjaxOverlayGone(this.page).catch(() => undefined);
    }
  }

  async setSelection(facility: string, workCenter: string, device: string, testProgram: string): Promise<void> {
    await this.openTab('Selection');
    await this.selectCascade('Facility', facility);
    await this.selectCascade('Work_Center', workCenter);
    await this.selectCascade('Device', device);
    await this.selectCascade('Test_Program', testProgram);
  }

  async setBinType(binType: string): Promise<void> {
    await this.openTab('GDBN');
    await this.byTestId('BinTypeT').selectOption({ label: binType });
  }

  async setDeviceLevel(on: boolean): Promise<void> {
    await this.openTab('GDBN');
    await this.byTestId('IsGDBN_Rule_Applied_ToDevie').setChecked(on);
  }

  /** Filter option radio: Gross / Repeater / Gross+Repeater, with the filter(s) it uses. */
  async setFilterOption(option: string, filters: string[]): Promise<void> {
    await this.openTab('GDBN');
    const radio = { Gross: 'gross-filter', Repeater: 'repeater-filter', 'Gross+Repeater': 'gr-mix-filter' }[option];
    if (!radio) throw new Error(`Unknown filter option "${option}"`);
    await this.byTestId(radio).check();
    const gross = filters.find((f) => /gross/i.test(f));
    const rep = filters.find((f) => /repeater/i.test(f));
    // Option labels are truncated in the dropdown ("GDBN-REG-Filte..."), so options are chosen by value = GDBN_Filters.ID.
    if (gross && option !== 'Repeater') await this.byTestId('Gross_Filter_ID').selectOption({ value: String(filterIdByName(gross)) });
    if (rep && option !== 'Gross') await this.byTestId('Repeat_Filter_ID').selectOption({ value: String(filterIdByName(rep)) });
  }

  /**
   * "Select Bins": "Pass Bins: 1" -> Bin Selection "Bin(s) to Pass", the
   * Specific Bin/s option with the listed bins (and "All Pass Bins" cleared so
   * only the listed bins are used). "Fail Bins: n" selects "Bin(s) to Fail".
   */
  async setSelectBins(spec: string): Promise<void> {
    await this.openTab('GDBN');
    // "Bin(s) to Pass: All Pass Bins" — the predefined source (the only way to select bin 0, which Specific Bin/s refuses)
    const src = spec.match(/^Bin\(s\) to (Pass|Fail)\s*:\s*(All .+)$/i);
    if (src) {
      await this.binSelectionRadio(`Bin(s) to ${src[1] === 'Fail' ? 'Fail' : 'Pass'}`).check();
      await this.sourceCheckbox((src[2] as string).trim()).check();
      await this.specificCheckbox.setChecked(false);
      return;
    }
    const m = spec.match(/^(Pass|Fail) Bins\s*:\s*(.+)$/i);
    if (!m) throw new Error(`Select Bins "${spec}" must look like "Pass Bins: 1"`);
    const pass = /pass/i.test(m[1] as string);
    await this.root.locator('input[name="rdbtnBinsGDBN"]').nth(pass ? 0 : 1).check();
    if (pass) await this.byTestId('AllPassBins').setChecked(false);
    await this.byTestId('chkCustomBinsGDBN').setChecked(true);
    const input = this.byTestId('CustomBinsGDBN');
    await input.click();
    await input.fill('');
    await input.pressSequentially((m[2] as string).trim(), { delay: 60 });
    await input.press('Tab');
  }

  private trackLookup(): void {
    this.pendingLookups.push(
      this.page
        .waitForResponse((r) => /bin/i.test(r.url()) && !/\.(js|css|png|gif)(\?|$)/i.test(r.url()), { timeout: 20_000 })
        .catch(() => null),
    );
  }

  private async typeBin(id: string, value: string): Promise<void> {
    this.trackLookup();
    await this.type(id, value);
  }

  async setGdbnBinDetails(spec: string): Promise<void> {
    const b = parseBinDetails(spec);
    await this.openTab('GDBN');
    await this.typeBin('custom-bin-number', b.hb);
    await this.typeBin('custom-soft-bin-number', b.sb);
    await this.byTestId('custom-pass-fail-flag').selectOption({ label: b.flag });
  }

  async setGdbnz(enabled: boolean): Promise<void> {
    await this.openTab('GDBN-Z');
    await this.byTestId('IsEnabledGDBNZ').setChecked(enabled);
  }

  async setGdbnzTrigger(spec: string): Promise<void> {
    const t = parseTrigger(spec);
    await this.openTab('GDBN-Z');
    if (t.lotCompletion) await this.byTestId('IsGDBNZAfterLotComplete').check();
    else {
      await this.byTestId('IsGDBNZAfterWaferComplete').check();
      await this.type('GDBNZAfterNoofWafers', t.minWafers);
    }
  }

  async setGdbnzBinDetails(spec: string): Promise<void> {
    const b = parseBinDetails(spec);
    await this.openTab('GDBN-Z');
    await this.typeBin('custom-bin-number2', b.hb);
    await this.typeBin('custom-soft-bin-number2', b.sb);
    await this.byTestId('custom-pass-fail-flag2').selectOption({ label: b.flag });
  }

  /** Fills a whole rule from a spec (create path). Bins to Skip / Detect use the YWPD-21271 section. */
  async fill(spec: RuleSpec): Promise<void> {
    await this.setName(spec.name);
    if (spec.description) await this.setDescription(spec.description);
    await this.setSelection(spec.facility, spec.workCenter, spec.device, spec.testProgram);
    await this.setBinType(spec.binType);
    await this.setDeviceLevel(spec.deviceLevel);
    await this.setFilterOption(
      spec.filterOption,
      splitList([spec.grossFilter, spec.repeaterFilter].filter(Boolean).join(',')),
    );
    await this.setSelectBins(spec.selectBins);
    await this.openTab('GDBN');
    await this.type('Gross_Threshold', spec.grossThreshold);
    await this.type('Repeat_Threshold', spec.repeaterThreshold);
    if (spec.binsToDetect) await this.typeIntoBinSection('Bins to Detect', spec.binsToDetect);
    if (spec.binsToSkip) await this.typeIntoBinSection('Bins to Skip', spec.binsToSkip);
    await this.setGdbnBinDetails(spec.gdbnBin);
    await this.setGdbnz(spec.enableGdbnz);
    if (spec.enableGdbnz) {
      await this.type('GDBNZ_Threshold', spec.gdbnzThreshold);
      await this.setGdbnzTrigger(resolveTrigger(spec));
      await this.setGdbnzBinDetails(spec.gdbnzBin);
    }
  }

  /** Awaits every bin lookup started while typing bin numbers, then the overlay. */
  async waitForBinLookups(): Promise<void> {
    await Promise.all(this.pendingLookups);
    this.pendingLookups = [];
    await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  }

  async binColor(tab: 'GDBN' | 'GDBN-Z'): Promise<string> {
    return this.byTestId(tab === 'GDBN' ? 'custom-bin-color' : 'custom-bin-color2').inputValue();
  }

  async save(): Promise<void> {
    await this.root.locator('input[name="toStep2"]').click();
  }

  async cancel(): Promise<void> {
    await this.root.locator('input[name="cancelStep1"]').click();
    await this.byTestId('Rule_Name').waitFor({ state: 'hidden', timeout: 15_000 });
  }

  /** Text of the dialog's own error area plus any visible validation labels. */
  async errorTexts(): Promise<string[]> {
    return this.root.evaluate((m) =>
      [...m.querySelectorAll('.error-message, .field-validation-error, label.error, .text-danger, .error, [class*="validation-summary"] li')]
        .filter((e) => (e as HTMLElement).offsetWidth && (e.textContent ?? '').trim())
        .map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
  }

  // ---- YWPD-21271 "Bins to Skip" / "Bins to Detect" (TC-GDBN-REG-006/007/008/012) ----

  /**
   * The bin-selection section the case names ("Bins to Skip" / "Bins to
   * Detect"). On 4.2.27.22021 the GDBN tab shows "Bin Selection (Consider the
   * following bins as): Bin(s) to Pass / Bin(s) to Fail" instead; this locator
   * then matches nothing and the calling step fails with that fact.
   */
  binSection(name: 'Bins to Skip' | 'Bins to Detect'): Locator {
    return this.root.getByText(name, { exact: true }).locator('xpath=ancestor::div[1]');
  }

  async requireBinSection(name: 'Bins to Skip' | 'Bins to Detect'): Promise<Locator> {
    const label = this.root.getByText(name, { exact: true });
    if (!(await label.count()))
      throw new Error(
        `The "${name}" section (YWPD-21271) does not exist on the GDBN tab of this build. The tab shows: ` +
          `"${(await this.byTestId('GDBN').innerText()).replace(/\s+/g, ' ').slice(0, 300)}"`,
      );
    return this.binSection(name);
  }

  async typeIntoBinSection(name: 'Bins to Skip' | 'Bins to Detect', value: string): Promise<void> {
    const section = await this.requireBinSection(name);
    const input = section.locator('input[type="text"]').first();
    await input.click();
    await input.fill('');
    await input.pressSequentially(value, { delay: 60 });
    await input.press('Enter');
  }

  async binTags(name: 'Bins to Skip' | 'Bins to Detect'): Promise<string[]> {
    const section = await this.requireBinSection(name);
    return (await section.locator('.tag, .badge, .label, [class*="tag"]').allInnerTexts()).map((t) => t.replace(/[×x]\s*$/, '').trim()).filter(Boolean);
  }

  async removeBinTag(name: 'Bins to Skip' | 'Bins to Detect', tag: string): Promise<void> {
    const section = await this.requireBinSection(name);
    await section.locator('.tag, .badge, .label, [class*="tag"]').filter({ hasText: tag }).getByText('×').first().click();
  }

  async helperLabelUnder(name: 'Bins to Skip' | 'Bins to Detect'): Promise<string> {
    const section = await this.requireBinSection(name);
    return (await section.innerText()).replace(/\s+/g, ' ');
  }

  async checkPredefinedSources(name: 'Bins to Skip' | 'Bins to Detect', sources: string[]): Promise<void> {
    const section = await this.requireBinSection(name);
    for (const s of sources) await section.getByText(s, { exact: true }).click();
  }
}
