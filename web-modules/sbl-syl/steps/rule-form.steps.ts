/**
 * "Create SBL/SYL Rule" window steps: Parameter tab drop downs, Include in Yield, SBL / SYL tab behaviour, sigma
 * fields, robust statistics and Calculate (feature 01), plus the rule-filling steps feature 02 reuses.
 * Expected Calculate values come from the die table (src/core/sblSylData.ts), never from the dialog itself.
 */
import { SblSylRuleFormPage, type ControlInfo } from '@pages/SblSylExtraPages';
import { EMAIL, lastTestedWafers, quoted, robustLimits, ruleCount, ruleRows, sblDialog, type DialogExpect } from '@core/sblSylData';
import { expect, Given, Then, When } from './fixtures';

const num = (s: string | undefined): number => Number(String(s ?? '').replace(/[^\d.+-]/g, ''));
const form = (page: import('@playwright/test').Page): SblSylRuleFormPage => new SblSylRuleFormPage(page);

async function fillEmailsIfEmpty(page: import('@playwright/test').Page, tab: 'SBL' | 'SYL'): Promise<void> {
  for (const id of [`EmailsFor${tab}1`, `EmailsFor${tab}2`]) {
    const f = form(page).dialog().locator(`#${id}`);
    if ((await f.isVisible().catch(() => false)) && (await f.isEnabled().catch(() => false)) && !(await f.inputValue())) await f.fill(EMAIL);
  }
}

// ---------- rule count (dbo.SBYL_Rules)
Given('the count of dbo.SBYL_Rules rows is recorded', async ({ scenarioState }) => {
  scenarioState.set('ruleCount', ruleCount());
});
Then('the count of dbo.SBYL_Rules rows is unchanged', async ({ scenarioState }) => {
  expect(scenarioState.has('ruleCount'), 'the rule count was recorded when the window was opened').toBe(true);
  expect(ruleCount()).toBe(scenarioState.get('ruleCount'));
});
Then('the count of dbo.SBYL_Rules rows has grown by 1', async ({ scenarioState }) => {
  expect(ruleCount()).toBe(Number(scenarioState.get('ruleCount')) + 1);
});

// ---------- tabs and Parameter tab
When(/^the user clicks the "([^"]+)" tab(?: in the "Create SBL\/SYL Rule" window)?$/, async ({ page, rulesPage, scenarioState }, tab: string) => {
  if (!scenarioState.has('ruleCount')) scenarioState.set('ruleCount', ruleCount());
  await rulesPage.tab(tab as 'General' | 'Parameter' | 'SBL' | 'SYL').click();
  await page.waitForTimeout(800);
  scenarioState.set('tab', tab);
});

async function selectParams(rulesPage: import('@pages/SblSylPages').SblSylRulesPage, scenarioState: Map<string, unknown>, f: string, wc: string, dev: string, tp: string): Promise<void> {
  if (!scenarioState.has('ruleCount')) scenarioState.set('ruleCount', ruleCount());
  const chosen = await rulesPage.parameters({ facility: f, workCenter: wc, device: dev, testProgram: tp });
  expect(chosen).toEqual({ facility: f, workCenter: wc, device: dev, testProgram: tp });
  scenarioState.set('params', chosen);
}
When(/^the user selects Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)" and Test Program "([^"]+)"(?: on the "Parameter" tab)?$/, async ({ rulesPage, scenarioState }, f: string, wc: string, dev: string, tp: string) => {
  await selectParams(rulesPage, scenarioState, f, wc, dev, tp);
});
When(/^on the "Parameter" tab the user selects Facility "([^"]+)", Work Center "([^"]+)", Device "([^"]+)" and Test Program "([^"]+)"$/, async ({ rulesPage, scenarioState }, f: string, wc: string, dev: string, tp: string) => {
  await selectParams(rulesPage, scenarioState, f, wc, dev, tp);
});

Then(/^"(Monitor By :|Template Screen Type:|Template Wafer Type:)" shows "([^"]+)" without any further selection$/, async ({ page }, label: string, value: string) => {
  const s = await form(page).selectByLabel(label);
  expect(s, `a visible drop down labelled "${label}"`).toBeTruthy();
  expect(s!.selected).toBe(value);
});
Then(/^"(Monitor By :)" shows "([^"]+)" and "(Template Wafer Type:)" shows "([^"]+)"$/, async ({ page }, l1: string, v1: string, l2: string, v2: string) => {
  for (const [l, v] of [
    [l1, v1],
    [l2, v2],
  ] as const) {
    const s = await form(page).selectByLabel(l);
    expect(s, `a visible drop down labelled "${l}"`).toBeTruthy();
    expect(s!.selected, l).toBe(v);
  }
});
Then(/^the "(Monitor By :|Template Screen Type:|Template Wafer Type:)" drop down lists exactly (.+)$/, async ({ page }, label: string, list: string) => {
  const s = await form(page).selectByLabel(label);
  expect(s, `a visible drop down labelled "${label}"`).toBeTruthy();
  expect(s!.options).toEqual(quoted(list));
});
Then(/^no "(Template Screen Type:|Template Wafer Type:)" drop down is shown$/, async ({ page }, label: string) => {
  expect(await form(page).selectByLabel(label)).toBeUndefined();
});
When(/^the user selects each ("(?:Monitor By :|Template Screen Type:|Template Wafer Type:)" option(?: and each "(?:Template Wafer Type:)" option)?) in turn$/, async ({ page, scenarioState }, labels: string) => {
  const results: { label: string; option: string; selected: string }[] = [];
  for (const label of quoted(labels).filter((l) => l.endsWith(':'))) {
    const s = await form(page).selectByLabel(label);
    if (!s) throw new Error(`no visible drop down labelled "${label}"`);
    for (const option of s.options) {
      await form(page).chooseInSelect(label, option);
      results.push({ label, option, selected: (await form(page).selectByLabel(label))?.selected ?? '' });
    }
  }
  scenarioState.set('selections', results);
});
Then('each option is accepted as the selected value', async ({ scenarioState }) => {
  const r = scenarioState.get('selections') as { label: string; option: string; selected: string }[];
  expect(r.length).toBeGreaterThan(0);
  expect(r.filter((x) => x.selected !== x.option)).toEqual([]);
});

When('the user selects Template Screen Type {string}', async ({ page }, v: string) => {
  await form(page).chooseInSelect('Template Screen Type:', v);
});

// ---------- Include in Yield (TC-003)
Then('the "Include in Yield" tick box is shown below "Apply Rule on Device level", is enabled and is ticked', async ({ page }) => {
  const inc = await form(page).checkbox('Include in Yield');
  const dev = await form(page).checkbox('Apply Rule on Device level');
  await expect(inc).toBeVisible();
  await expect(inc).toBeEnabled();
  await expect(inc).toBeChecked();
  const [a, b] = [await dev.boundingBox(), await inc.boundingBox()];
  expect(b!.y, '"Include in Yield" sits below "Apply Rule on Device level"').toBeGreaterThan(a!.y);
});
When('the user unticks and then ticks "Include in Yield"', async ({ page, scenarioState }) => {
  const inc = await form(page).checkbox('Include in Yield');
  await inc.click();
  const afterFirst = await inc.isChecked();
  await inc.click();
  scenarioState.set('includeStates', [afterFirst, await inc.isChecked()]);
});
Then('the tick box state follows each click', async ({ scenarioState }) => {
  expect(scenarioState.get('includeStates')).toEqual([false, true]);
});

// ---------- SBL / SYL tab checkboxes and labels (TC-004, TC-005)
Then(/^"(Monitor SBL|Monitor SYL)" is checked$/, async ({ page }, label: string) => {
  await expect(await form(page).checkbox(label)).toBeChecked();
});
When(/^the user (checks|unchecks) "(Use Robust Statistics Calculation|Monitor SBL|Monitor SYL)"$/, async ({ page }, act: string, label: string) => {
  const cb = await form(page).checkbox(label);
  if (act === 'checks') await cb.check();
  else await cb.uncheck();
  await page.waitForTimeout(800);
});
Then(/^the "Use Robust Statistics Calculation" tick box is shown under "([^"]+)" and is unchecked$/, async ({ page }, details: string) => {
  expect(await form(page).textShown(details.replace(/:$/, '')), `"${details}" heading`).toBe(true);
  const cb = await form(page).checkbox('Use Robust Statistics Calculation');
  await expect(cb).toBeVisible();
  await expect(cb).not.toBeChecked();
});
const labelParts = (label: string): string[] => label.split(/\s+and\s+/i).map((p) => p.replace(/^And\s+/i, '').trim());
Then(/^the fields "([^"]+)" and "([^"]+)" are shown(?: again)?$/, async ({ page }, a: string, b: string) => {
  for (const l of [a, b]) expect(await form(page).textShown(l), `field label "${l}"`).toBe(true);
});
Then('the field {string} is no longer shown', async ({ page }, label: string) => {
  expect(await form(page).textShown(label), `field label "${label}"`).toBe(false);
});
Then('the field {string} is shown', async ({ page }, label: string) => {
  for (const part of labelParts(label)) expect(await form(page).textShown(part), `field label "${part}" (of "${label}")`).toBe(true);
});

Then(/^these controls on the "([^"]+)" tab are grayed out: (.+)$/, async ({ page, scenarioState }, tab: string, list: string) => {
  const monitorId = tab === 'SBL' ? 'IsExecuteSBL1' : 'IsExecuteSYL1';
  // "Calculate" stays enabled on 4.2.27.22023; QA owner 2026-11-27: logged as a suggestion, not asserted (TC-005 amended)
  const controls = (await form(page).activeControls()).filter((c) => c.id !== monitorId && !/^btn-calculate/.test(c.id) && c.text !== 'Calculate');
  scenarioState.set('grayed', controls);
  expect(controls.length, `controls listed by the case: ${list}`).toBeGreaterThan(0);
  expect(controls.filter((c) => c.enabled).map((c) => c.id || c.text), 'every field and button of the tab is disabled').toEqual([]);
});
When(/^the user clicks "Use Robust Statistics Calculation", "([^"]+)" and "Calculate"$/, async ({ page, scenarioState }, sigma2: string) => {
  scenarioState.set('beforeClicks', await form(page).activeControls());
  scenarioState.set('greenBefore', await form(page).greenLimits());
  const targets = [await form(page).checkbox('Use Robust Statistics Calculation'), await form(page).checkbox(sigma2), form(page).activePane().locator('input[value="Calculate"]').first()];
  for (const t of targets) await t.click({ timeout: 3000 }).catch(() => undefined);
  await page.waitForTimeout(3000);
});
// TC-005 amended 2026-11-27: "Calculate" is no longer clicked (it stays enabled; logged as a suggestion)
When(/^the user clicks "Use Robust Statistics Calculation" and "([^"]+)"$/, async ({ page, scenarioState }, sigma2: string) => {
  scenarioState.set('beforeClicks', await form(page).activeControls());
  scenarioState.set('greenBefore', await form(page).greenLimits());
  for (const t of [await form(page).checkbox('Use Robust Statistics Calculation'), await form(page).checkbox(sigma2)]) await t.click({ timeout: 3000 }).catch(() => undefined);
  await page.waitForTimeout(2000);
});
Then('none of them changes state and no calculated value is shown', async ({ page, scenarioState }) => {
  const before = scenarioState.get('beforeClicks') as ControlInfo[];
  const after = await form(page).activeControls();
  const changed = after.filter((a) => before.find((b) => b.id === a.id && b.text === a.text)?.checked !== a.checked);
  expect(changed.map((c) => c.id || c.text), 'no control changed state').toEqual([]);
  const popup = page.locator('.modal').filter({ hasText: /Bins Details/ }).filter({ visible: true });
  expect(await popup.count(), 'no Wafer Bins Details dialog').toBe(0);
  expect(await form(page).greenLimits()).toEqual(scenarioState.get('greenBefore'));
});
Then('the same controls are enabled', async ({ page, scenarioState }) => {
  const grayed = scenarioState.get('grayed') as ControlInfo[];
  const now = await form(page).activeControls();
  // the "Re-Calculate After" days field and the initial-mean fields are only enabled with their radio button: compare
  // with the state a fresh window shows, i.e. at least every control that is not behind an unselected radio button
  const stillDisabled = grayed.filter((g) => !now.find((n) => n.id === g.id && n.text === g.text)?.enabled);
  expect(stillDisabled.length, `controls still disabled after checking the monitor box: ${stillDisabled.map((c) => c.id || c.text).join(', ')}`).toBeLessThan(grayed.length);
  const keyIds = grayed.filter((g) => /Signam|EmailsFor|Robust|calculate/i.test(g.id)).map((g) => g.id);
  expect(stillDisabled.filter((s) => keyIds.includes(s.id)).map((s) => s.id)).toEqual([]);
});

// ---------- sigma fields (TC-006)
Then(/^"(Sigma Value For S[BY]L[12] :)" is a text field showing "([^"]+)"$/, async ({ page }, label: string, value: string) => {
  const f = form(page).field(label);
  await expect(f).toBeVisible();
  expect(await f.evaluate((e: HTMLInputElement) => e.tagName === 'INPUT' && ['text', 'number', ''].includes(e.type))).toBe(true);
  expect(Number(await f.inputValue())).toBe(Number(value));
});
When(/^the user replaces "(Sigma Value For S[BY]L[12] :)" with "([^"]+)"$/, async ({ page }, label: string, value: string) => {
  await form(page).field(label).fill(value);
  await form(page).field(label).blur();
});
Then(/^"(Sigma Value For S[BY]L[12] :)" shows "([^"]+)"$/, async ({ page }, label: string, value: string) => {
  await expect(form(page).field(label)).toHaveValue(value);
});

// ---------- robust limits from Median / IQR (TC-007)
When('the user selects the radio button {string}', async ({ page }, text: string) => {
  const r = form(page).radio(text);
  expect(await r.count(), `TODO(spec): a radio button "${text}" on the active tab (none is shown on 4.2.27.22023 for SYL)`).toBeGreaterThan(0);
  await r.check();
});
// TC-007 (amended 2026-11-27): SBL selects its initial values with the radio #rdUseInitialSBLMean; SYL has no radio
When('the user selects the initial value option {string}', async ({ rulesPage }, option: string) => {
  if (/^none/i.test(option)) return;
  // robust mode swaps the radio for #rdUseInitialSBLMedian (it enables InitialSBLMedianValue / InitialSBLIQRValue);
  // a DOM click also runs its onclick handler
  const robust = await rulesPage.dialog().locator('#IsSblRobustStatisticsCalculation').isChecked();
  await rulesPage.dialog().locator(robust ? '#rdUseInitialSBLMedian' : '#rdUseInitialSBLMean').evaluate((e) => (e as HTMLInputElement).click());
});
When('the user enters Median \\(%) {string} and Interquartile Range \\(%) {string} and clicks "Calculate"', async ({ page, rulesPage, scenarioState }, median: string, iqr: string) => {
  const tab = String(scenarioState.get('tab')) as 'SBL' | 'SYL';
  for (const [what, v] of [
    ['Median', median],
    ['IQR', iqr],
  ] as const) {
    const f = form(page).robustInput(tab, what);
    await f.fill(v);
    await f.blur();
  }
  await rulesPage.calculate();
});
When('the user enters Median \\(%) {string} and Interquartile Range \\(%) {string}', async ({ page, scenarioState }, median: string, iqr: string) => {
  const tab = String(scenarioState.get('tab')) as 'SBL' | 'SYL';
  for (const [what, v] of [
    ['Median', median],
    ['IQR', iqr],
  ] as const) {
    const f = form(page).robustInput(tab, what);
    await f.fill(v);
    await f.blur();
  }
  await page.waitForTimeout(1500);
});
Then(/^"(S[BY]L1)" and "(S[BY]L2)" are shown in green on the right side$/, async ({ page }, l1: string, l2: string) => {
  const green = (await form(page).greenLimits()).join(' ');
  expect(green).toMatch(new RegExp(`${l1}\\s*:\\s*-?[\\d.]+`));
  expect(green).toMatch(new RegExp(`${l2}\\s*:\\s*-?[\\d.]+`));
  const [r, g] = (await form(page).greenColor()).match(/\d+/g)!.map(Number);
  expect(g!, 'shown in green').toBeGreaterThan(r!);
});
Then(/^the shown "(S[BY]L1)" and "(S[BY]L2)" equal the values the owner-supplied robust formula gives for Median "([^"]+)", Interquartile Range "([^"]+)", "([^"]+)" and "([^"]+)"$/, async ({ page }, l1: string, l2: string, median: string, iqr: string, s1: string, s2: string) => {
  const k1 = num(s1.split(':').pop());
  const k2 = num(s2.split(':').pop());
  const want = robustLimits(Number(median), Number(iqr), k1, k2);
  const green = (await form(page).greenLimits()).join(' ');
  expect(num(green.match(new RegExp(`${l1}\\s*:\\s*(-?[\\d.]+)`))?.[1])).toBeCloseTo(want.l1, 2);
  expect(num(green.match(new RegExp(`${l2}\\s*:\\s*(-?[\\d.]+)`))?.[1])).toBeCloseTo(want.l2, 2);
});

// ---------- rule filling (TC-008, TC-009)
When(/^the user enters Name "([^"]+)" on the "General" tab$/, async ({ rulesPage, scenarioState }, name: string) => {
  expect(name, 'only suite rules are created').toMatch(/^SBLSYL-REG-/);
  await rulesPage.tab('General').click();
  await rulesPage.dialog().locator('#Rule_Name').fill(name);
  await rulesPage.dialog().locator('#Description').fill('SBL/SYL regression suite');
  scenarioState.set('rule', name);
});
When(/^the user ticks Bin# (.+) in the "Bins : T\/S" grid, selects Bin Type "Hard Bin" and leaves every "Bin Category:" checkbox ticked$/, async ({ page, rulesPage, scenarioState }, bins: string) => {
  const want = quoted(bins);
  // Bin Type first and only when it differs: a change event reloads the Bins grid and clears ticked rows
  const binType = rulesPage.dialog().locator('select#BinType');
  if ((await binType.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim())) !== 'Hard Bin') {
    await binType.selectOption({ label: 'Hard Bin' });
    await page.waitForTimeout(2500);
  }
  const picked = await rulesPage.tickBins(want);
  expect(picked.map((p) => p.split(':')[0]).sort()).toEqual([...want].sort());
  const stillTicked = await rulesPage.dialog().locator('#BinsGrid tr.jqgrow').evaluateAll((rs) => rs.filter((r) => (r.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked).length);
  expect(stillTicked, 'the ticked bins are still ticked').toBe(want.length);
  const categories = await rulesPage.dialog().locator('#IsPrePatBins, #IsPatBins, #IsGdbnBins, #IsGdbnzBins, #IsMvpatBins').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).checked));
  expect(categories, 'the five Bin Category checkboxes stay ticked').toEqual([true, true, true, true, true]);
  scenarioState.set('tickedBins', picked);
  await page.waitForTimeout(500);
});
When(/^the user selects Monitor By "([^"]+)", Yield Calculation On "([^"]+)" and (Template (?:Wafer|Screen) Type):? "([^"]+)"$/, async ({ page, rulesPage }, monitor: string, yieldOn: string, tField: string, tValue: string) => {
  await form(page).chooseInSelect('Monitor By :', monitor);
  await rulesPage.dialog().locator('select#YieldCalculationOn').selectOption({ label: yieldOn });
  await form(page).chooseInSelect(`${tField}:`, tValue);
});
When(/^the user sets "Apply Rule on Device level" to (checked|unchecked)$/, async ({ page, rulesPage, scenarioState }, state: string) => {
  await rulesPage.dialog().locator('#IsDeviceRule').setChecked(state === 'checked');
  // ticking it switches Test Program to ALL and reloads the Bins grid, which can clear the ticked bins (2026-11-27)
  await page.waitForTimeout(3000);
  const want = ((scenarioState.get('tickedBins') as string[] | undefined) ?? []).map((b) => b.split(':')[0]!);
  const ticked = await rulesPage.dialog().locator('#BinsGrid tr.jqgrow').evaluateAll((rs) => rs.filter((r) => (r.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked).length);
  if (want.length && ticked < want.length) await rulesPage.tickBins(want);
});
When('on the "SBL" tab "Monitor SBL" is checked and on the "SYL" tab "Monitor SYL" is checked', async ({ page, rulesPage }) => {
  for (const [tab, id] of [
    ['SBL', 'IsExecuteSBL1'],
    ['SYL', 'IsExecuteSYL1'],
  ] as const) {
    await rulesPage.tab(tab).click();
    await expect(rulesPage.dialog().locator(`#${id}`)).toBeChecked();
    await fillEmailsIfEmpty(page, tab);
  }
});

// ---------- Calculate: standard vs robust (TC-008)
Given('the Hard Bin 0 and 1 percentages of the last 3 wafers of CUSTOMER X \\/ 4670 \\/ PREBAKE are computed from the die table', async ({ scenarioState }) => {
  const wafers = lastTestedWafers('4670', 'PREBAKE', 3);
  expect(wafers).toHaveLength(3);
  scenarioState.set('oracleWafers', wafers);
});
function details(rows: string[]): Record<string, string> {
  return SblSylRuleFormPage.parseDetails(rows);
}
function expectDialog(shown: Record<string, string>, want: DialogExpect, robust: boolean): void {
  expect(Object.keys(shown).length, 'the Wafer Bins Details dialog was read').toBeGreaterThan(0);
  expect(num(shown['Filtered Dies'])).toBe(want.filtered);
  expect(num(shown['Total Dies'])).toBe(want.total);
  expect(num(shown['Mean(%)'])).toBeCloseTo(want.mean, 2);
  expect(num(shown['Stdev(%)'])).toBeCloseTo(want.stdev, 2);
  expect(num(shown['Median(%)'])).toBeCloseTo(want.median, 2);
  expect(num(shown['IQR(%)'])).toBeCloseTo(want.iqr, 2);
  expect(num(shown['SBL1 Value']), robust ? 'robust SBL1' : 'standard SBL1').toBeCloseTo(want.l1, 2);
  expect(num(shown['SBL2 Value']), robust ? 'robust SBL2' : 'standard SBL2').toBeCloseTo(want.l2, 2);
}
function expectedSbl(scenarioState: Map<string, unknown>, robust: boolean): DialogExpect {
  const fail = (scenarioState.get('tickedBins') as string[]).filter((b) => b.endsWith(':F')).map((b) => Number(b.split(':')[0]));
  const params = scenarioState.get('params') as { testProgram: string };
  return sblDialog(params.testProgram, scenarioState.get('oracleWafers') as number[], fail, 3, 4, robust);
}
/** the Bins grid reloads after Monitor By / Template Type changes and can drop the ticks (2026-11-27): re-tick before Calculate */
async function ensureBinsTicked(rulesPage: import('@pages/SblSylPages').SblSylRulesPage, scenarioState: Map<string, unknown>): Promise<void> {
  const want = ((scenarioState.get('tickedBins') as string[] | undefined) ?? []).map((b) => b.split(':')[0]!);
  if (!want.length) return;
  await rulesPage.tab('Parameter').click();
  const ticked = await rulesPage.dialog().locator('#BinsGrid tr.jqgrow').evaluateAll((rs) => rs.filter((r) => (r.querySelector('input[type=checkbox]') as HTMLInputElement | null)?.checked).length);
  if (ticked < want.length) await rulesPage.tickBins(want);
}
When('the user clicks the "SBL" tab, leaves "Use Robust Statistics Calculation" unchecked and clicks "Calculate"', async ({ page, rulesPage, scenarioState }) => {
  await ensureBinsTicked(rulesPage, scenarioState);
  await rulesPage.tab('SBL').click();
  await expect(rulesPage.dialog().locator('#IsSblRobustStatisticsCalculation')).not.toBeChecked();
  await fillEmailsIfEmpty(page, 'SBL');
  scenarioState.set('calc', await rulesPage.calculate());
});
Then('the calculated SBL values equal the standard mean \\/ standard deviation of the computed percentages', async ({ scenarioState }) => {
  const c = scenarioState.get('calc') as { details: string[] };
  expectDialog(details(c.details), expectedSbl(scenarioState, false), false);
});
Then('the user records the calculated SBL values', async ({ scenarioState }) => {
  scenarioState.set('standardDetails', details((scenarioState.get('calc') as { details: string[] }).details));
});
When('the user checks "Use Robust Statistics Calculation" and clicks "Calculate"', async ({ rulesPage, scenarioState }) => {
  const tab = String(scenarioState.get('tab') ?? 'SBL') === 'SYL' ? 'Syl' : 'Sbl';
  await rulesPage.dialog().locator(`#Is${tab}RobustStatisticsCalculation`).check();
  scenarioState.set('calc', await rulesPage.calculate());
});
Then('the calculated SBL values equal the median \\/ interquartile range of the computed percentages under the owner-supplied robust formula', async ({ scenarioState }) => {
  const c = scenarioState.get('calc') as { details: string[] };
  expectDialog(details(c.details), expectedSbl(scenarioState, true), true);
});
Then('at least one calculated value differs from the recorded standard values', async ({ scenarioState }) => {
  const std = scenarioState.get('standardDetails') as Record<string, string>;
  const rob = details((scenarioState.get('calc') as { details: string[] }).details);
  expect(['SBL1 Value', 'SBL2 Value'].some((k) => std[k] !== rob[k])).toBe(true);
});
When('the user clicks the "SYL" tab, checks "Use Robust Statistics Calculation" and clicks "Calculate"', async ({ page, rulesPage, scenarioState }) => {
  await rulesPage.tab('SYL').click();
  scenarioState.set('tab', 'SYL');
  await rulesPage.dialog().locator('#IsSylRobustStatisticsCalculation').check();
  await fillEmailsIfEmpty(page, 'SYL');
  scenarioState.set('sylInputs', {
    median: Number(await rulesPage.dialog().locator('#InitialSYLMedianValue').inputValue()),
    iqr: Number(await rulesPage.dialog().locator('#InitialSYLIQRValue').inputValue()),
    k1: Number(await rulesPage.dialog().locator('#SYLSignamValue').inputValue()),
    k2: Number(await rulesPage.dialog().locator('#SYL2SignamValue').inputValue()),
  });
  scenarioState.set('calc', await rulesPage.calculate());
});
Then('the calculated SYL values equal the robust oracle for the per-wafer yield', async ({ scenarioState }) => {
  const i = scenarioState.get('sylInputs') as { median: number; iqr: number; k1: number; k2: number };
  const want = robustLimits(i.median, i.iqr, -Math.abs(i.k1), -Math.abs(i.k2));
  const green = (scenarioState.get('calc') as { green: string[] }).green.join(' ');
  expect(num(green.match(/SYL1\s*:\s*(-?[\d.]+)/)?.[1])).toBeCloseTo(want.l1, 2);
  expect(num(green.match(/SYL2\s*:\s*(-?[\d.]+)/)?.[1])).toBeCloseTo(want.l2, 2);
});
Then('dbo.SBYL_Rules holds one row for {string} whose SBL_CalculationMethod and SYL_CalculationMethod are both the robust method value', async ({}, rule: string) => {
  const rows = ruleRows(rule);
  expect(rows).toHaveLength(1);
  expect(rows[0]!.SBL_CalculationMethod).toBe('RobustStatistics');
  expect(rows[0]!.SYL_CalculationMethod).toBe('RobustStatistics');
});
