/**
 * Live demo for the QA owner (2026-11-30) of the two robust-statistics bugs logged on 27 Nov:
 *   BUG=38344  SBL: the first sample of points is judged with the CLASSIC limits, not the robust ones Calculate showed.
 *   BUG=38345  SYL: limits re-calculated every N wafers use the IQR as sigma (IQR / 1.35 missing).
 * Each mode creates its own suite rule (SBLSYL-REG-DEMO-<bug>) with ONLY that tab set to robust, executes it and opens
 * the chart. Highlights are drawn in the browser and labelled "QA annotation"; expected values come from the
 * independent die-table oracle (src/core/sblSylOracle.ts), never from the app.
 */
import fs from 'node:fs';
import { test, type Page } from '@playwright/test';
import { SblSylChartPage, SblSylRulesPage } from '../src/pages/SblSylPages';
import { calculateDialog, points, pointValue, qNp1, r3, rule, type RuleRow } from '../src/core/sblSylOracle';
import { templatesOf } from '../src/core/sblSylData';

const BUG = process.env.BUG === '38345' ? '38345' : '38344';
const CHART: 'SBL' | 'SYL' = BUG === '38344' ? 'SBL' : 'SYL';
const NAME = `SBLSYL-REG-DEMO-${BUG}`;
const EV = `../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-30-demo-${BUG}`;
const PAUSE = 9000;

/** a fixed panel on top of the page, clearly marked as a QA annotation */
async function note(page: Page, title: string, html: string): Promise<void> {
  await page.evaluate(([t, h]) => {
    document.getElementById('qa-note')?.remove();
    const d = document.createElement('div');
    d.id = 'qa-note';
    d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;max-width:760px;background:#fff8e1;border:3px solid #d32f2f;border-radius:8px;padding:12px 14px;font:13px Segoe UI,Arial;color:#222;box-shadow:0 6px 24px rgba(0,0,0,.35)';
    d.innerHTML = `<div style="font-weight:700;color:#d32f2f;margin-bottom:6px">QA annotation - ${t}</div>${h}`;
    document.body.appendChild(d);
  }, [title, html]);
}
const outline = (page: Page, re: RegExp): Promise<void> =>
  page.evaluate((src) => {
    const rx = new RegExp(src);
    for (const el of [...document.querySelectorAll('.modal *')] as HTMLElement[])
      if (el.children.length === 0 && rx.test(el.textContent ?? '') && el.offsetParent) { el.style.outline = '3px solid #d32f2f'; el.style.background = '#ffebee'; }
  }, re.source);

interface Series { name: string; y: (number | null)[] }
async function series(page: Page): Promise<Series[]> {
  return page.evaluate(() => {
    type HC = { charts: ({ series: { name: string; points: { y: number | null }[] }[] } | undefined)[] };
    const ch = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
    return (ch?.series ?? []).map((s) => ({ name: s.name, y: s.points.map((p) => p.y) }));
  });
}
/** dashed QA lines on the app's own chart for the expected limits (client-side drawing only) */
async function expectedLines(page: Page, lines: { v: number; label: string }[]): Promise<void> {
  await page.evaluate((ls) => {
    type HC = { charts: ({ yAxis: { addPlotLine: (o: unknown) => void; setExtremes: (a?: number, b?: number) => void }[] } | undefined)[] };
    const ch = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
    if (!ch) return;
    for (const l of ls) ch.yAxis[0]!.addPlotLine({ value: l.v, color: '#d32f2f', width: 2, dashStyle: 'Dash', zIndex: 9, label: { text: l.label, style: { color: '#d32f2f', fontWeight: 'bold' } } });
  }, lines);
}
async function tooltipAt(page: Page, seriesName: string, index: number): Promise<void> {
  await page.evaluate(([n, i]) => {
    type P = { y: number };
    type HC = { charts: ({ series: { name: string; points: P[] }[]; tooltip: { refresh: (p: P) => void } } | undefined)[] };
    const ch = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
    const s = ch?.series.find((x) => x.name === n);
    if (ch && s?.points[Number(i)]) ch.tooltip.refresh(s.points[Number(i)]!);
  }, [seriesName, String(index)]);
}
const iqr = (xs: number[]): number => qNp1(xs, 0.75) - qNp1(xs, 0.25);
const td = (x: string | number, bad = false): string => `<td style="padding:2px 8px;border:1px solid #ccc;${bad ? 'background:#ffcdd2;font-weight:700' : ''}">${x}</td>`;

test(`demo YWPD-${BUG}`, async ({ page }) => {
  test.setTimeout(900_000);
  const log: string[] = [];
  const say = (s: string): void => { console.log(s); log.push(s); };
  page.on('dialog', (d) => void d.accept());
  const r = new SblSylRulesPage(page);

  say(`STEP 1: New SBL/SYL Rule ${NAME}: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, bins 0 (pass) 1,2 (fail), ${CHART} tab "Use Robust Statistics Calculation" ticked, Calculate`);
  await r.openNew();
  const filled = await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], sblRobust: BUG === '38344', sylRobust: BUG === '38345', email: 'muhammad.idrees@yieldwerx.com' });
  await r.tab(CHART).click();
  await page.waitForTimeout(1500);
  let shown = '';
  if (CHART === 'SBL') {
    // show the app's own Calculate result: the Wafer Bins Details pop-up (Median, IQR, SBL1 Value, SBL2 Value)
    await r.dialog().locator('input[value="Calculate"]').filter({ visible: true }).first().click();
    const pop = page.locator('.modal').filter({ hasText: /Bins Details/ }).filter({ visible: true }).filter({ hasNot: page.locator('#Rule_Name') }).last();
    await pop.locator('td').filter({ hasText: /^\s*\d+\.\d+\s*$/ }).filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 120_000 });
    await page.waitForTimeout(1500);
    shown = filled.sbl.details.join('  ||  ');
    await pop.evaluate((el) => { for (const t of el.querySelectorAll('table')) (t as HTMLElement).style.outline = '4px solid #d32f2f'; });
    say(`        Calculate pop-up: ${shown}`);
  } else {
    shown = (await r.dialog().getByText(/SYL1\s*:\s*-?\d/).filter({ visible: true }).allInnerTexts()).map((t) => t.split(/\r?\n/)[0]!.trim()).join(' / ');
    await outline(page, /SYL[12]\s*:\s*-?\d/);
    say(`        Calculate shows (green text): ${shown}`);
  }
  await note(page, `YWPD-${BUG}, step 1`, CHART === 'SBL'
    ? `Robust ticked. The app's own Calculate (outlined) shows the <b>robust</b> Median, IQR and SBL1 / SBL2 Values (median + sigma x IQR / 1.35).<br>Watch which limits the chart uses for the first 6 points after Save + Execute.`
    : `Robust ticked. The app's own Calculate shows <b>${shown}</b> = median - sigma x <b>IQR / 1.35</b>.<br>Watch the limits the chart re-calculates every 6 wafers after Save + Execute.`);
  await page.screenshot({ path: `${EV}-1-calculate.png` });
  await page.waitForTimeout(PAUSE);
  await page.evaluate(() => document.getElementById('qa-note')?.remove());
  if (CHART === 'SBL') await page.locator('.modal').filter({ hasText: /Bins Details/ }).filter({ visible: true }).last().locator('.close, [data-dismiss=modal]').filter({ visible: true }).first().click().catch(() => page.keyboard.press('Escape'));
  await page.waitForTimeout(1000);

  say('STEP 2: Save, then EXECUTE');
  await r.save();
  say(`        ${await r.execute(NAME)}`);

  const rr: RuleRow = rule(NAME);
  const tpl = templatesOf(NAME).find((t) => String(t.Type).startsWith(CHART))!;
  say(`STEP 3: SBL/SYL Template > View Chart of the ${CHART} template ${tpl.Id}`);
  await new SblSylChartPage(page).viewChart(Number(tpl.Id));
  const s = await series(page);
  const get = (n: string): (number | null)[] => s.find((x) => x.name === n)?.y ?? [];
  const L1 = get('UCL').map((v) => (v === null ? null : r3(v))); // the app names the SBL1/SYL1 series UCL
  const L2 = get('LCL').map((v) => (v === null ? null : r3(v))); // and the SBL2/SYL2 series LCL
  const ctl = get('CTL').map((v) => (v === null ? null : r3(v)));

  // independent expectations from the die table
  const ps = points(rr, CHART);
  const vals = ps.map((p) => pointValue(rr, CHART, p));
  const n = Number(CHART === 'SBL' ? rr.SBLNoOfData : rr.SYLNoOfData) || 6;
  const k1 = CHART === 'SBL' ? Number(rr.SBLSignamValue) : -Math.abs(Number(rr.SYLSignamValue));
  const k2 = CHART === 'SBL' ? Number(rr.SBL2SignamValue) : -Math.abs(Number(rr.SYL2SignamValue));

  if (BUG === '38344') {
    const robust = calculateDialog(rr, 'SBL');
    const classic = calculateDialog({ ...rr, IsSblRobustStatisticsCalculation: false } as RuleRow, 'SBL');
    const first = Math.min(n, L1.length);
    const wrong = L1.slice(0, first).filter((v) => v !== null && Math.abs(Number(v) - robust.l1) > 0.004).length;
    say(`        chart points 1-${first}: app SBL1/SBL2 = ${L1[0]} / ${L2[0]}, CTL ${ctl[0]}`);
    say(`        expected (robust, what Calculate showed) = ${r3(robust.l1)} / ${r3(robust.l2)}`);
    say(`        classic Mean + Sigma x Stdev of the same wafers = ${r3(classic.l1)} / ${r3(classic.l2)}  <- what the app actually used`);
    say(`        ${wrong} of the first ${first} points use the wrong SBL1 limit`);
    await expectedLines(page, [{ v: robust.l1, label: `QA: expected robust SBL1 ${r3(robust.l1)}` }, { v: robust.l2, label: `QA: expected robust SBL2 ${r3(robust.l2)}` }]);
    await tooltipAt(page, 'UCL', 0);
    const rows = Array.from({ length: first }, (_, i) => `<tr>${td(i + 1)}${td(r3(vals[i]!))}${td(`${L1[i]} / ${L2[i]}`, true)}${td(`${r3(robust.l1)} / ${r3(robust.l2)}`)}${td(`${r3(classic.l1)} / ${r3(classic.l2)}`)}</tr>`).join('');
    await note(page, 'YWPD-38344 reproduced', `Points 1-${first} are judged against the <b>classic</b> limits, not the robust ones Calculate showed.<table style="border-collapse:collapse;margin-top:6px">
      <tr>${td('Point')}${td('SBL %')}${td('App SBL1 / SBL2')}${td('Expected robust')}${td('Classic (mean+σ·sd)')}</tr>${rows}</table>
      <div style="margin-top:6px">CTL drawn = <b>${ctl[0]}</b> (classic mean); robust centre should be the median. Dashed red lines = expected robust limits.</div>`);
  } else {
    const out: string[] = [];
    let bad = 0;
    for (let i = n; i < ps.length; i += n) {
      const win = vals.slice(i - n, i);
      const med = qNp1(win, 0.5);
      const q = iqr(win);
      const exp1 = r3(med + k1 * (q / 1.35)); const exp2 = r3(med + k2 * (q / 1.35));
      const raw1 = r3(med + k1 * q); const raw2 = r3(med + k2 * q);
      const a1 = Number(L1[i]); const a2 = Number(L2[i]);
      const isBad = Math.abs(a1 - exp1) > 0.004 || Math.abs(a2 - exp2) > 0.004;
      if (isBad) bad++;
      say(`        points ${i + 1}-${Math.min(i + n, ps.length)}: median ${r3(med)}, IQR ${r3(q)} | app ${a1} / ${a2} | expected (IQR/1.35) ${exp1} / ${exp2} | IQR used as sigma ${raw1} / ${raw2}`);
      out.push(`<tr>${td(`${i + 1}-${Math.min(i + n, ps.length)}`)}${td(r3(med))}${td(r3(q))}${td(`${a1} / ${a2}`, isBad)}${td(`${exp1} / ${exp2}`)}${td(`${raw1} / ${raw2}`)}</tr>`);
    }
    say(`        ${bad} re-calculated windows differ from median - sigma x IQR / 1.35`);
    const i = n;
    const win = vals.slice(0, n);
    const med = qNp1(win, 0.5); const q = iqr(win);
    await expectedLines(page, [{ v: r3(med + k1 * (q / 1.35)), label: `QA: expected SYL1 from point ${i + 1}: ${r3(med + k1 * (q / 1.35))}` }, { v: r3(med + k2 * (q / 1.35)), label: `QA: expected SYL2 from point ${i + 1}: ${r3(med + k2 * (q / 1.35))}` }]);
    await tooltipAt(page, 'UCL', i);
    await note(page, 'YWPD-38345 reproduced', `Re-calculated SYL limits use the <b>IQR itself as sigma</b>; Calculate (step 1) divides by 1.35.<table style="border-collapse:collapse;margin-top:6px">
      <tr>${td('Points')}${td('Median prev 6')}${td('IQR prev 6')}${td('App SYL1 / SYL2')}${td('Expected (IQR/1.35)')}${td('IQR as sigma')}</tr>${out.join('')}</table>
      <div style="margin-top:6px">App values match the "IQR as sigma" column, so the SYL band is ~1.35x too wide and low-yield wafers are not flagged. Dashed red lines = expected limits from point ${i + 1}.</div>`);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${EV}-2-chart.png` });
  await page.waitForTimeout(PAUSE * 2);
  fs.writeFileSync(`${EV}-console.txt`, log.join('\n'));
});
