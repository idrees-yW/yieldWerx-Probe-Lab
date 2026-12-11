#!/usr/bin/env node
// Automated desktop verification of generated wafers and their source wafers (PAT, GDBN, ...). Drives the yieldWerx
// desktop reports through act.ps1 (foreground guard, bare-name screenshots), reads every value machine-first (grid
// copy -> clipboard, Data Extraction CSV) with OCR only as a fallback, and compares each value with an expectation
// file built by the module's own oracle. Everything module-specific is in that file; everything desktop-specific is
// in desktop-calibration.json; the option space is desktop-scenarios.json.
//
//   node shared/desktop/desktop-verify.mjs --expected <expected.json> --out <dir>
//        [--only <scenario id prefix,...>] [--calibration f] [--scenarios f] [--dry-run]
//   node shared/desktop/desktop-verify.mjs --discover --out <dir>      (reads every report's option lists from the UI)
//
// expected.json: { phase, module, wafers:[unit], sources:[unit] }; unit = { waferSeq, facility, testProgram, lot,
//   waferId, probeCount, expected:{ total, tested, pass, passRecords, fail, yield, hardBins, softBins, passBins,
//   dies:[[x,y,hb,sb,pf,iy,site]] } }.
//
// Exit: 0 every scenario passed; 3 BLOCKER (a mismatch, or a value that could not be read — not verified is not
//       passed); 4 driver error or PENDING scenarios (not calibrated / not discovered). Non-zero: keep the wafers.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tableFromOcr, mergePages, num } from './lib/grid-ocr.mjs';
import { parseDataExtraction, dieKey, countBy, pfCode } from './lib/de-csv.mjs';
import { expandScenarios, optionIndex, probeClass, unitKey, rowKey, aggregate, aggregateBySite } from './lib/scenarios.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const DRY = process.argv.includes('--dry-run');
const DISCOVER = process.argv.includes('--discover');
const outDir = arg('out');
const expectedFile = arg('expected');
if (!outDir || (!DISCOVER && !expectedFile)) {
  console.error('usage: desktop-verify.mjs --expected <json> --out <dir> [--only ids] [--dry-run] | --discover --out <dir>');
  process.exit(2);
}
const CAL = JSON.parse(fs.readFileSync(arg('calibration', path.join(HERE, 'desktop-calibration.json')), 'utf8'));
const SCN = JSON.parse(fs.readFileSync(arg('scenarios', path.join(HERE, 'desktop-scenarios.json')), 'utf8'));
const DISC_FILE = path.join(HERE, 'desktop-options.discovered.json');
const DISC = fs.existsSync(DISC_FILE) ? JSON.parse(fs.readFileSync(DISC_FILE, 'utf8')) : {};
fs.mkdirSync(outDir, { recursive: true });

class DriverError extends Error {}

// ------------------------------------------------------------------ driver
const ps = (file, args) => {
  const r = spawnSync('powershell', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, file), ...args], { encoding: 'utf8', timeout: 10 * 60_000 });
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
};
const log = [];
let shotNo = 0;
const FAIL_RE = /ABORT|Exception|no element named|window changed|not found|no group/i;
function act(steps, name = 'scratch') {
  if (!steps) return '';
  if (DRY) {
    log.push(`[dry] ${steps} -> ${name}`);
    return '';
  }
  const bare = `dv-${process.pid}-${++shotNo}.png`;
  const out = ps('act.ps1', ['-steps', steps, '-out', bare]);
  log.push(`act ${steps}\n${out.trim()}`);
  const src = path.join(HERE, bare);
  if (fs.existsSync(src)) {
    if (name === 'scratch') fs.rmSync(src);
    else fs.renameSync(src, path.join(outDir, name));
  }
  if (FAIL_RE.test(out)) throw new DriverError(`act.ps1 failed on "${steps}": ${out.split('\n').find((l) => FAIL_RE.test(l))?.trim()}`);
  return out;
}
function closeAll() {
  // a modal message box left open blocks every toolbar click: press its OK through its own handle first
  if (!DRY) {
    const d = ps('dialog-text.ps1', ['-dismiss']);
    if (/dismissed/.test(d)) log.push(`closeAll dismissed a message box: ${d.trim()}`);
  }
  for (let i = 0; i < CAL.closeAll.max; i++) {
    const t = /title: (.*)/.exec(act('wait:200'))?.[1] ?? '';
    if (DRY || !new RegExp(CAL.closeAll.cleanTitlePattern).test(t)) return;
    act(CAL.closeAll.step);
  }
  throw new DriverError('could not close the open reports');
}

// ------------------------------------------------------------------ discovery
if (DISCOVER) {
  const disc = { at: new Date().toISOString(), build: CAL.build };
  try {
    for (const report of Object.keys(SCN.reports)) {
      const R = CAL.reports[report];
      if (!R || report === 'de') continue;
      closeAll();
      act(R.open, `discover-${report}.png`);
      const f = path.join(outDir, `discover-${report}.json`);
      const o = DRY ? '' : ps('options.ps1', ['-out', f]);
      if (FAIL_RE.test(o)) throw new DriverError(`options.ps1 on ${report}: ${o.trim()}`);
      disc[report] = DRY ? {} : JSON.parse(fs.readFileSync(f, 'utf8'));
      // Toolbar drop-downs (Die Color, Reticle Map, Point Labels, Export) exist only on an executed report: when the
      // pre-execute screen has no such control, record it as discovered-after-execute instead of failing.
      const tryMenu = (open, shot) => {
        try {
          return [...act(open, shot).matchAll(/menu: '([^']+)'/g)].map((m) => m[1]);
        } catch (e) {
          if (!(e instanceof DriverError)) throw e;
          act('keys:{ESC}');
          return null;
        }
      };
      for (const [axis, open] of Object.entries(CAL.menuAxes?.[report] ?? {})) {
        const items = tryMenu(open, `discover-${report}-${axis.replace(/\W+/g, '')}.png`);
        (disc[report].groups ??= []).push(items ? { group: axis, menu: true, items } : { group: axis, menu: true, items: [], afterExecute: true });
      }
      if (R.exportMenu) disc[report].exports = tryMenu(R.exportMenu, `discover-${report}-export.png`) ?? 'afterExecute';
    }
    closeAll();
  } catch (e) {
    if (!(e instanceof DriverError)) throw e;
    console.error(`discovery stopped: ${e.message}`);
    process.exit(4);
  }
  if (!DRY) fs.writeFileSync(DISC_FILE, JSON.stringify(disc, null, 1));
  console.log(DRY ? log.join('\n') : `discovered option lists -> ${DISC_FILE}`);
  process.exit(0);
}

const EXP = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
const GEN = EXP.wafers ?? [];
const SRC = (EXP.sources ?? []).map((u) => ({ ...u, source: true }));

// ------------------------------------------------------------------ selection
function unitsFor(sel) {
  const pick = { P: GEN.filter((u) => u.probeCount === 'P'), MP: GEN.filter((u) => u.probeCount === 'MP'), GEN, SOURCE: SRC, ALL: [...SRC, ...GEN] }[sel.probe];
  if (!pick) throw new DriverError(`unknown probe selection "${sel.probe}"`);
  return pick;
}
/** Split the selected units into report runs (one per facility/test program, and per lot unless lots: all). */
function runsFor(scenario) {
  const sel = scenario.selectionDef;
  const units = unitsFor(sel);
  const perLot = sel.lots === 'each' || scenario.report === 'de';
  const runs = new Map();
  for (const u of units) {
    const k = [u.facility, u.testProgram, perLot ? u.lot : '*'].join('|');
    if (!runs.has(k)) runs.set(k, { facility: u.facility, testProgram: u.testProgram, lots: [], units: [] });
    const r = runs.get(k);
    if (!r.lots.includes(String(u.lot))) r.lots.push(String(u.lot));
    r.units.push(u);
  }
  for (const r of runs.values()) {
    if (sel.single) r.units = r.units.slice(0, 1);
    const kinds = new Set(r.units.map((u) => probeClass(u.probeCount)));
    r.probe = sel.probe === 'GEN' ? (kinds.size === 1 ? [...kinds][0] : 'ALL') : sel.probe;
  }
  return [...runs.values()].filter((r) => r.units.length);
}
const tagOf = (scenario, run) => `${scenario.id}-${run.facility.replace(/\W+/g, '')}-${run.testProgram}-${run.lots.join('+')}`;

function select(scenario, run, t) {
  const R = CAL.reports[scenario.report];
  const own = R.selection;
  const sel = own ?? CAL.selection;
  const p = own ? 'click' : 'pclick';
  const fac = sel.facilityRowY;
  const lot = sel.lotRowY;
  const facIdx = (fac.index ?? CAL.selection.facilityRowY.index)[run.facility];
  const tp = (sel.testProgramRow ?? CAL.selection.testProgramRow)[run.testProgram];
  if (!facIdx || !tp) throw new DriverError(`calibration has no row for facility "${run.facility}" / test program "${run.testProgram}"`);
  const steps = [sel.openPanel, own ? '' : 'calib', `${p}:${fac.x},${fac.base + fac.step * facIdx};wait:5000`, `${tp};wait:5000`];
  if (run.lots.length === 1) {
    const li = (lot.index ?? CAL.selection.lotRowY.index)[run.lots[0]];
    if (!li) throw new DriverError(`calibration has no row for lot "${run.lots[0]}"`);
    steps.push(`${p}:${lot.x},${lot.base + lot.step * li};wait:5000`);
  } else steps.push(CAL.selection.selectAllLots);
  if (R.lotLevel) steps.push('names');
  else if (own) steps.push(own.selectAllWafers);
  else {
    steps.push(CAL.selection.probeFilters[run.probe]);
    steps.push(scenario.selectionDef.single ? `${CAL.selection.waferListFirstRow};wait:1500;names` : CAL.selection.selectAllWafers);
  }
  if (!DRY) {
    const d = ps('dialog-text.ps1', ['-dismiss']); // a leftover modal disables the main window and swallows every click
    if (/dismissed/.test(d)) log.push(`select dismissed a dialog first: ${d.trim()}`);
  }
  const out = act(steps.filter(Boolean).join(';'), `${t}-selection.png`);
  if (DRY) return run.units.length;
  const pat = R.lotLevel ? CAL.selection.lotLevelCountPattern : (own?.selectedCountPattern ?? CAL.selection.selectedCountPattern);
  const m = new RegExp(pat).exec(out);
  if (!m) throw new DriverError(`${t}: no selection reading`);
  return Number(R.lotLevel ? m[4] : (m[3] ?? m[2])); // "Wafer (T/F/S): t/f/s" or Data Extraction "Wafer (T/S): t/s"
}

function setOptions(scenario) {
  const steps = [];
  const current = DRY ? '' : act('opts');
  for (const [name, value] of Object.entries(scenario.options ?? {})) {
    if (name === 'Export') continue;
    if (name === 'Specify Bins' && value === 'subset') {
      steps.push(CAL.specifyBinsSubset);
      continue;
    }
    const menuOpen = CAL.menuAxes?.[scenario.report]?.[name];
    if (menuOpen) {
      steps.push(menuOpen.replace(';menus;keys:{ESC}', '') + `;name:${value};wait:2000`);
      continue;
    }
    if (DRY ? SCN.reports[scenario.report].axes?.[name]?.observed?.[0] === value : current.includes(`${name}=${value}`)) continue; // already showing it
    const i = optionIndex(CAL, DISC, scenario.report, name, value);
    if (i < 0) throw new DriverError(`${name} shows something other than ${value} and its item list is not discovered (run --discover)`);
    steps.push(`childof:${name};keys:{HOME}${';keys:{DOWN}'.repeat(i)};keys:{TAB}`);
  }
  if (!steps.length) return;
  const out = act(`${steps.join(';')};opts`);
  if (DRY) return;
  for (const [name, value] of Object.entries(scenario.options ?? {}))
    if (!['Export', 'Specify Bins'].includes(name) && !CAL.menuAxes?.[scenario.report]?.[name] && !out.includes(`${name}=${value}`)) throw new DriverError(`option ${name} did not take "${value}" (${/opts: (.*)/.exec(out)?.[1]})`);
}

function execute(report, selected) {
  const R = CAL.reports[report];
  const fixed = R.waitMs ? R.waitMs.base + R.waitMs.perWafer * selected : 0;
  if (DRY || !R.execute.includes('{WAIT}')) act((R.before ? R.before + ';' : '') + R.execute.replace('{WAIT}', String(fixed)));
  else {
    // Poll for completion instead of sleeping the worst case (Data Extraction: 543 s fixed for a 132-wafer lot that is
    // done in < 30 s): a report view shows "Close Report" only once Execute has produced it; a message box ends it too.
    act((R.before ? R.before + ';' : '') + R.execute.replace('{WAIT}', '2000'));
    const w = ps('busy-wait.ps1', ['-minMs', '3000', '-idleChecks', '3', '-doneName', 'Close Report', '-maxMs', String(Math.max(120000, Math.round(fixed * 1.5)))]).trim();
    log.push(`execute ${report}: ${w}`);
    if (/timeout/.test(w)) act(`wait:${fixed}`); // not seen finishing: fall back to the calibrated worst case
  }
  if (R.dialogs) {
    const d = DRY ? '' : ps('windows.ps1', []);
    for (const [name, answer] of Object.entries(R.dialogs)) if (DRY || d.includes(`'${name}`)) act(answer);
    act(`wait:${R.afterDialogWaitMs ?? 10000}`);
  }
}

// ------------------------------------------------------------------ readers
function ocr(image, crop, out) {
  ps('ocr.ps1', ['-image', image, '-crop', crop.join(','), '-scale', String(CAL.grid.ocrScale), '-out', out]);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}
function readGrid(report, t, rowsHint) {
  const R = CAL.reports[report];
  act(R.dataTab, `${t}-data.png`);
  if (DRY) return { source: 'dry', rows: [] };
  // The report grid (Infragistics-style) copies only a rectangular cell selection, and its Total row breaks the
  // rectangle. Select first cell .. last cell, right-click inside it and "Copy with headers" (2nd item of a native #32768 popup menu: Down, Down, Enter); on a "Copy Error"
  // dismiss it and retry with the last (Total) row excluded (calibrated live 2026-11-24).
  const [, fy] = /click:(\d+),(\d+)/.exec(R.firstCell).slice(1).map(Number);
  const clip = path.join(outDir, `${t}-clipboard.tsv`);
  const tryCopy = (extend) => {
    ps('clipboard.ps1', ['-mode', 'mark']);
    // Ctrl+Home scrolls the grid fully left; then click the FIRST column so the selection anchor is the top-left cell
    act(`${R.firstCell};wait:400;keys:^{HOME};wait:600;click:60,${fy};wait:400;keys:^{HOME};wait:300;${extend};wait:500;rclick:60,${fy};keys:{DOWN}{DOWN}{ENTER};wait:1500`);
    ps('clipboard.ps1', ['-mode', 'read', '-out', clip]);
    return fs.readFileSync(clip, 'utf8');
  };
  let text = tryCopy('keys:+^{END}');
  if (/Copy Error|must be rectangular/i.test(text) || /Copy Error/.test(ps('windows.ps1', []))) {
    act('keys:{ENTER};wait:800');
    text = tryCopy('keys:+^{DOWN};wait:300;keys:+{UP};wait:300;keys:+^{END};wait:300;keys:+{UP}');
  }
  if (text.includes('\t') && !text.includes('__desktop_verify_sentinel__') && !/Copy Error/i.test(text)) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    let hIdx = lines.findIndex((l) => /Lot ID|Facility|Wafer ID|Test Program|Device Name|Site/i.test(l));
    if (hIdx < 0) hIdx = 0; // "Copy with headers": the header is the first line
    if (hIdx >= 0) {
      const keyOf = (h) => {
        // named bins copy as "Bin:61|PAT_LOW_Count": the name may itself contain "_", so match it lazily
        const m = /^Bin:(\d+)(?:\|.*?)?_?(Count|Pct)/i.exec(h.trim());
        return m ? `bin:${m[1]}:${m[2].toLowerCase()}` : h.trim().toLowerCase().replace(/\s+/g, ' ');
      };
      const head = lines[hIdx].split('\t').map(keyOf);
      const all = lines.slice(hIdx + 1).map((l) => l.split('\t'));
      const isTotal = (v) => /^Total$/i.test((v[0] ?? '').trim());
      const toCells = (v) => Object.fromEntries(head.map((h, i) => [h, (v[i] ?? '').trim()]));
      return { source: 'clipboard', rows: all.filter((v) => !isTotal(v)).map((v) => ({ cells: toCells(v) })), total: all.find(isTotal) && toCells(all.find(isTotal)) };
    }
  }
  const [cx, cy, cw] = R.gridCrop;
  const crop = [cx, cy, cw, 80 + R.rowHeight * (rowsHint + 2)];
  const pages = [];
  let prev = '';
  let total;
  for (let p = 0; p < CAL.grid.maxPages; p++) {
    const shot = `${t}-grid-p${p}.png`;
    if (p > 0) act(Array(CAL.grid.scrollClicksPerPage).fill(CAL.grid.scrollRight).join(';') + ';wait:800', shot);
    else fs.copyFileSync(path.join(outDir, `${t}-data.png`), path.join(outDir, shot));
    const tbl = tableFromOcr(ocr(path.join(outDir, shot), crop, path.join(outDir, `${t}-grid-p${p}.ocr.json`)));
    const caps = tbl.columns.map((c) => c.key).join('|');
    if (caps === prev) break;
    prev = caps;
    pages.push(tbl);
    total = { ...(tbl.total ?? {}), ...(total ?? {}) };
  }
  try {
    return { source: 'ocr', rows: mergePages(pages).rows.map((cells) => ({ cells })), total };
  } catch (e) {
    // OCR pages that disagree are not a reading: report the grid as unreadable rather than crash the run
    log.push(`OCR merge failed for ${t}: ${e instanceof Error ? e.message : String(e)}`);
    return { source: 'ocr-failed', rows: [], total: undefined };
  }
}
function readDataExtraction(t) {
  const R = CAL.reports.de;
  const dir = CAL.csvExportDir;
  const before = new Set(fs.existsSync(dir) ? fs.readdirSync(dir) : []);
  act(R.export, `${t}-export.png`);
  if (DRY) return { csv: { rows: [] }, file: '' };
  // The "exported to ... Do you want to open it?" prompt arrives after a variable delay and makes the main window
  // modal-disabled; a blind click (the old saveConfirm) could fire before it and leave every later click dead
  // (2026-11-25 combined run: all selections read 0/0/0). Wait for it and answer No through its own button handle.
  const d = ps('dialog-text.ps1', ['-dismiss', '-waitMs', '90000']);
  log.push(`Data Extraction export prompt: ${d.trim()}`);
  if (!/dismissed: No/.test(d)) throw new DriverError(`Data Extraction export: no "open it?" prompt answered (${d.trim()})`);
  const fresh = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.csv') && !before.has(f));
  if (fresh.length !== 1) throw new DriverError(`Data Extraction export: expected one new CSV in ${dir}, found ${fresh.length}`);
  const keep = path.join(outDir, `${t}.csv`);
  fs.copyFileSync(path.join(dir, fresh[0]), keep);
  return { file: keep, csv: parseDataExtraction(fs.readFileSync(keep, 'utf8')) };
}
/** Chart-tab headers (Wafer Map panels, Yield By Lot) via OCR: a second, independent reading of the same numbers. */
function readChartHeader(report, t) {
  const R = CAL.reports[report];
  if (!R.chartHeader || DRY) return [];
  const texts = [];
  for (let p = 0; p < (R.chartHeader.maxPages ?? 1); p++) {
    const shot = `${t}-chart-p${p}.png`;
    act(p === 0 ? R.chartTab : R.chartHeader.pageKeys, shot);
    const o = ocr(path.join(outDir, shot), R.chartHeader.crop, path.join(outDir, `${t}-chart-p${p}.ocr.json`));
    const words = o.lines.flatMap((l) => l.words.map((w) => ({ ...w })));
    const page = o.lines.map((l) => ({ text: l.text, x: l.words[0]?.x ?? 0, y: l.words[0]?.y ?? 0 }));
    if (texts.some((x) => JSON.stringify(x.page.map((l) => l.text)) === JSON.stringify(page.map((l) => l.text)))) break;
    texts.push({ page, words });
  }
  return texts;
}

// ------------------------------------------------------------------ comparison
const r3 = (v) => Math.round(v * 1000) / 1000;
const near3 = (read, exp) => Math.abs(read - r3(exp)) <= 0.0005 + 1e-9;
const chk = (list, what, expected, actual, ok) => list.push({ what, expected, actual, ok: ok ?? expected === actual, unreadable: typeof actual === 'number' && Number.isNaN(actual) });

function compareRow(report, cells, e, binKind, subset) {
  const c = [];
  const get = (...keys) => {
    for (const k of keys) if (cells[k] !== undefined) return num(cells[k]);
    return NaN;
  };
  const y = get('yield %', 'yield (%)', 'yield');
  if (report === 'yw' || report === 'yl') {
    chk(c, 'Pass Count', e.pass, get('pass count'));
    chk(c, 'Total Unique Die(s)', e.total, get('total unique die(s)', 'total unique die', 'total unique dies'));
    chk(c, 'Yield (%) 3 dp', r3(e.yield), y, near3(y, e.yield));
    if (report === 'yl' && (cells['wafer count'] !== undefined)) chk(c, 'Wafer Count', e.wafers, get('wafer count'));
    return c;
  }
  chk(c, 'Total Unique Die', e.total, get('total unique die', 'total unique die(s)'));
  chk(c, 'Total Die(s) Test', e.tested, get('total die(s) tested', 'total die(s) test'));
  chk(c, 'Yield % 3 dp', r3(e.yield), y, near3(y, e.yield));
  if (report === 'wm') return c;
  const bins = e[binKind];
  const shown = Object.keys(cells).filter((k) => /^bin:\d+:count$/.test(k)).map((k) => Number(k.split(':')[1]));
  const want = subset ? subset : Object.keys(bins).map(Number);
  for (const b of new Set([...want, ...shown])) {
    const exp = subset && !subset.includes(b) ? 'absent' : (bins[b] ?? 0);
    const read = get(`bin:${b}:count`);
    if (exp === 'absent') {
      chk(c, `Bin ${b} column hidden by Specify Bins`, 'absent', 'shown', false);
      continue;
    }
    const pct = get(`bin:${b}:pct`);
    const consistent = Number.isNaN(pct) || Number.isNaN(read) || Math.abs(pct - r3((100 * read) / e.total)) <= 0.0015;
    chk(c, `${binKind === 'softBins' ? 'Soft' : 'Hard'} Bin ${b} count`, exp, consistent ? read : NaN, consistent && read === exp);
  }
  if (!subset && e.passBins?.[binKind]?.length) {
    const passRead = e.passBins[binKind].reduce((s, b) => s + (get(`bin:${b}:count`) || 0), 0);
    chk(c, 'Fail dies (tested - pass bins)', e.fail, get('total die(s) tested', 'total die(s) test') - passRead);
  }
  return c;
}

function compareDies(dies, units) {
  const c = [];
  const exp = units.flatMap((u) => u.expected.dies.map(([x, y, hb, sb, pf]) => ({ x, y, hb, sb, pf: pfCode(pf) })));
  const e = countBy(exp, dieKey);
  const a = countBy(dies, dieKey);
  const diff = [];
  for (const k of new Set([...Object.keys(e), ...Object.keys(a)])) if ((e[k] ?? 0) !== (a[k] ?? 0)) diff.push(`${k}: expected ${e[k] ?? 0}, exported ${a[k] ?? 0}`);
  chk(c, 'die records (X,Y,HBin,SBin,PF) multiset', 0, diff.length);
  if (diff.length) c[c.length - 1].detail = diff.slice(0, 40);
  const agg = aggregate(units);
  chk(c, 'pass die records', agg.passRecords, dies.filter((d) => d.pf === 'P').length);
  chk(c, 'fail die records', agg.fail, dies.filter((d) => d.pf === 'F').length);
  for (const [kind, col] of [['hardBins', 'hb'], ['softBins', 'sb']]) {
    const aa = countBy(dies.filter((d) => d[col] !== null), (d) => d[col]);
    for (const b of new Set([...Object.keys(agg[kind]), ...Object.keys(aa)])) chk(c, `${kind === 'hardBins' ? 'Hard' : 'Soft'} Bin ${b} records`, agg[kind][b] ?? 0, aa[b] ?? 0);
  }
  return c;
}

/** Wafer Map panel headers: "Wafer ID: 4 [MP]", "Yield: 91.093%", "Dies Count (TF/T/P/F/X/U): 730/741/675/55/11/0". */
function compareWmHeaders(pages, units) {
  // Wafer Map chart panels (OCR): "Yield: 91.768%" and "Dies Count (TF/T/P/F/X/U): 730/741/680/50/11/0". This build
  // writes "Wafer ID: 1 (1)" and OCR garbles the id ("wafer 10: (1)") and slashes (",'"), so each expected wafer is
  // matched to an unused panel by its dies-count string + yield instead of by wafer id (calibrated 2026-11-24).
  const c = [];
  const panels = [];
  const norm = (t) => t.replace(/[,'"`|\\]+/g, '/').replace(/\s+/g, '').replace(/\/+/g, '/');
  for (const { page } of pages) {
    const ys = page.filter((l) => /Yield:/i.test(l.text));
    for (const y of ys) {
      const dl = page.filter((l) => /Count/i.test(l.text) && l.y >= y.y && Math.abs(l.x - y.x) < 220).sort((a, b) => a.y - b.y)[0];
      const dies = dl ? /:\s*([\d/,'"\s]+)/.exec(dl.text)?.[1] : undefined;
      panels.push({ yield: Number(/Yield:\s*([\d.]+)/i.exec(y.text)?.[1]), dies: dies ? norm(dies) : '', used: false });
    }
  }
  // The chart tab shows ~3 panels and does not scroll with PGDN: only the panels OCR saw are checked here (their numbers
  // are also machine-read from the Data grid); the rest are listed as observations, never counted as passed.
  const seen = panels.filter((p) => p.dies).length;
  for (const u of units.slice(seen)) c.notVisible = [...(c.notVisible ?? []), `${u.lot}/${u.waferId} ${u.probeCount}`];
  for (const u of units.slice(0, seen)) {
    const e = u.expected;
    const untested = e.dies.filter((d) => d[5] === 1 && d[2] === null).length;
    const want = `${e.tested}/${e.total}/${e.passRecords}/${e.fail}/${untested}`;
    const hit = panels.find((p) => !p.used && p.dies.startsWith(want) && near3(p.yield, e.yield));
    if (hit) hit.used = true;
    chk(c, `chart panel of wafer ${u.lot}/${u.waferId} ${u.probeCount}: Dies Count TF/T/P/F/X and Yield`, `${want} @ ${r3(e.yield)}%`, hit ? `${hit.dies} @ ${hit.yield}%` : panels.length ? 'no matching panel' : NaN, Boolean(hit));
  }
  return c;
}

// ------------------------------------------------------------------ main
const ONLY = arg('only')?.split(',');
const scenarios = expandScenarios(SCN, CAL, DISC).filter((s) => !ONLY || ONLY.some((o) => s.id.startsWith(o) || s.report === o));
const matrix = { phase: EXP.phase, module: EXP.module, build: CAL.build, at: new Date().toISOString(), dryRun: DRY, generated: GEN.length, sources: SRC.length, scenarios: [], blockers: [], unreadable: [], pending: [], observations: [], driverError: null };
const record = (s, run, checks, source, extra = {}) => {
  const row = { id: s.id, report: s.report, kind: s.kind, level: s.level, run: run && `${run.facility} ${run.testProgram} ${run.lots.join('+')} ${run.probe}`, source, ok: checks.every((x) => x.ok), checks, ...extra };
  matrix.scenarios.push(row);
  for (const x of checks) if (!x.ok) (x.unreadable ? matrix.unreadable : matrix.blockers).push(`${s.id} [${row.run}] ${x.what}: expected ${JSON.stringify(x.expected)}, desktop ${JSON.stringify(x.actual)}`);
};

let driverErrors = 0;
try {
  for (const s of scenarios) {
    if (s.pending) {
      matrix.pending.push(`${s.id}: ${s.pending}`);
      matrix.scenarios.push({ id: s.id, report: s.report, kind: s.kind, status: 'PENDING', reason: s.pending });
      continue;
    }
    const runs = runsFor(s);
    if (!runs.length) {
      matrix.scenarios.push({ id: s.id, report: s.report, kind: s.kind, status: 'SKIPPED', reason: 'no wafers of this kind in the phase' });
      continue;
    }
    for (const run of runs) {
      const t = tagOf(s, run);
      try {
      // Coordinate selection can land on the wrong row when the panel is mid-transition (2026-11-25: a facility click
      // hit "Final Test"), and the list items are not UIA-readable to verify. So a selection that errors or disagrees
      // with the oracle's count is redone once from a fresh report; only a reproduced disagreement is recorded.
      let selected;
      for (let sa = 0; sa < 2; sa++) {
        closeAll();
        // A report opens as an MDI child ("... license2 - [<Report>]"); a missed toolbar click leaves the home screen: retry once
        for (let attempt = 0; attempt < 2; attempt++) {
          const o = act(CAL.reports[s.report].open, `${t}-open.png`);
          if (DRY || / - \[[^\]]+\]\s*$/.test(/title: (.*)/.exec(o)?.[1] ?? '')) break;
          if (attempt === 1) throw new DriverError(`${t}: report "${CAL.reports[s.report].title}" did not open`);
          act('wait:2000');
        }
        let bad = null;
        try {
          selected = select(s, run, t);
        } catch (e) {
          if (!(e instanceof DriverError) || sa === 1) throw e;
          bad = e.message;
        }
        if (!bad && !DRY) {
          const k = CAL.reports[s.report].lotLevel ? run.lots.length : run.units.length;
          if (s.report === 'de' ? selected < k : selected !== k) bad = `selected ${selected}, oracle knows ${k}`;
        }
        if (!bad || sa === 1) break;
        log.push(`${t}: selection redone once (${bad})`);
      }
      setOptions(s);
      execute(s.report, selected);
      if (DRY) continue;
      // An app message box after Execute (e.g. "Bin Definition Map does not exist for the following Test Program(s)")
      // means the report did not run: record the scenario as BLOCKED with the app's own text, dismiss it, move on.
      const dlg = ps('dialog-text.ps1', []).split(/\r?\n/).filter((l) => /^dialog: .* :: \S/.test(l));
      if (dlg.length) {
        const text = dlg.map((l) => l.replace(/^dialog: '[^']*' :: /, '')).join(' / ');
        act('wait:300', `${t}-blocked.png`); // evidence: the message box
        ps('dialog-text.ps1', ['-dismiss']); // press its OK through its own handle (BM_CLICK); Enter would go to the main window
        matrix.scenarios.push({ id: s.id, report: s.report, kind: s.kind, run: `${run.facility} ${run.testProgram} ${run.lots.join('+')} ${run.probe}`, status: 'BLOCKED', reason: `app message after Execute: ${text}` });
        matrix.observations.push(`${s.id} [${run.lots.join('+')}]: BLOCKED — ${text}`);
        matrix.pending.push(`${s.id} [${run.lots.join('+')}]: BLOCKED by app precondition — ${text}`); // not verified is not passed (exit 4)
        continue;
      }
      const known = CAL.reports[s.report].lotLevel ? run.lots.length : run.units.length;
      if (s.report === 'de' ? selected < known : selected !== known) {
        // more wafers than the oracle knows: aggregated numbers would be meaningless; fewer: something is missing
        // a generated wafer that cannot be selected in a non-yield report is a defect (owner rule 2026-11-23)
        record(s, run, [{ what: 'wafers/lots selected', expected: known, actual: selected, ok: false }], 'selection');
        continue;
      }
      if (s.report === 'de') {
        const { file, csv } = readDataExtraction(t);
        const byKey = new Map();
        for (const u of run.units) byKey.set(`${u.waferId}|${probeClass(u.probeCount)}`, [...(byKey.get(`${u.waferId}|${probeClass(u.probeCount)}`) ?? []), u]);
        for (const [k, us] of byKey) {
          const [waferId, cls] = k.split('|');
          const dies = csv.rows
            .filter((r) => r.Lot_ID === run.lots[0] && r.Wafer_ID === waferId && probeClass(r.Probe_Count) === cls)
            .map((r) => ({ x: Number(r.X), y: Number(r.Y), hb: r.HBin_Number === '' ? null : Number(r.HBin_Number), sb: r.SBin_Number === '' ? null : Number(r.SBin_Number), pf: pfCode(r.PF_Flag) }));
          record(s, { ...run, lots: [run.lots[0]] }, compareDies(dies, us), 'csv', { wafer: k, evidence: [path.basename(file)] });
        }
        const gen = csv.rows.filter((r) => probeClass(r.Probe_Count) !== 'SRC' && !run.units.some((u) => !u.source && String(u.waferId) === r.Wafer_ID));
        if (gen.length) matrix.observations.push(`${s.id}: ${gen.length} die record(s) of generated wafers outside this phase's expectation appear in the export`);
        continue;
      }
      if (s.kind === 'presentation') act(CAL.reports[s.report].chartTab ?? 'wait:100', `${t}-chart.png`);
      const grid = readGrid(s.report, t, run.units.length);
      const subset = s.options?.['Specify Bins'] === 'subset' ? SCN.reports[s.report].axes['Specify Bins'].binsSubset : null;
      if (s.level === 'unsupported') {
        record(s, run, [], grid.source, { status: 'SCREENSHOT', note: `Group By "${s.options['Group By']}" has no oracle mapping; screenshot kept for the owner` });
        continue;
      }
      // expected groups at the scenario's level
      const groups = new Map();
      if (s.level === 'site') for (const [k, e] of aggregateBySite(run.units)) groups.set(k, e);
      else
        for (const u of s.report === 'yl' ? run.units.filter((x) => x.includeInYield !== false) : run.units) {
          const k = unitKey(s.level, u);
          groups.set(k, [...(groups.get(k) ?? []), u]);
        }
      const checks = [];
      const rowsByKey = new Map();
      for (const r of grid.rows) {
        const k = rowKey(s.level, r.cells);
        rowsByKey.set(k, [...(rowsByKey.get(k) ?? []), r]);
      }
      if (s.level === 'none' && !rowsByKey.has('') && grid.total) rowsByKey.set('', [{ cells: grid.total }]);
      for (const [k, v] of groups) {
        const exps = s.level === 'site' ? [v] : s.level === 'wafer' ? v.map((u) => ({ ...u.expected, wafers: 1 })) : [aggregate(v)];
        const rows = rowsByKey.get(k) ?? [];
        if (rows.length !== exps.length) {
          chk(checks, `rows for ${s.level} "${k}"`, exps.length, grid.source.startsWith('ocr') && !rows.length ? NaN : rows.length);
          continue;
        }
        const yOf = (cells) => num(cells['yield %'] ?? cells['yield (%)']) || 0;
        const es = [...exps].sort((a, b) => a.yield - b.yield || a.pass - b.pass);
        const rs = [...rows].sort((a, b) => yOf(a.cells) - yOf(b.cells));
        es.forEach((e, i) => checks.push(...compareRow(s.report, rs[i].cells, e, s.binKind, subset).map((x) => ({ ...x, what: `${k || 'all'}: ${x.what}` }))));
      }
      for (const k of rowsByKey.keys()) if (!groups.has(k)) matrix.observations.push(`${s.id} [${run.lots.join('+')}]: row "${k}" not in the selection's expectation`);
      if (s.report === 'wm') {
        const wh = compareWmHeaders(readChartHeader('wm', t), run.units);
        checks.push(...wh);
        if (wh.notVisible?.length) matrix.observations.push(`${s.id} [${run.lots.join('+')}]: chart panels not visible to OCR (grid-verified only): ${wh.notVisible.join(', ')}`);
      }
      if (s.report === 'yl') {
        // owner rule 2026-11-23: generated wafers appear only in Yield By Wafer/Screen; Yield By Lot counts sources
        const pages = readChartHeader('yl', t);
        const text = pages.flatMap((p) => p.page.map((l) => l.text)).join(' ');
        const all = aggregate(run.units.filter((x) => x.includeInYield !== false)); // Yield By Lot counts wafers included in yield only
        const read = (re) => num(re.exec(text)?.[1]);
        chk(checks, 'chart header Wafer Count', all.wafers, read(/Wafer Count:\s*(\d+)/));
        chk(checks, 'chart header Pass Count', all.pass, read(/Pass Count:\s*(\d+)/));
        chk(checks, 'chart header Total Unique Dies', all.total, read(/Total Unique Dies:\s*(\d+)/));
        const ay = read(/Average Yield:\s*([\d.]+)/);
        chk(checks, 'chart header Average Yield', r3(all.yield), ay, near3(ay, all.yield));
      }
      record(s, run, checks, grid.source, { evidence: [`${t}-data.png`] });
      } catch (e) {
        // one run's driver failure is that run not verified (exit 4), not the end of the whole verification
        if (!(e instanceof DriverError)) throw e;
        try { act('wait:300', `${t}-driver-error.png`); } catch {}
        matrix.scenarios.push({ id: s.id, report: s.report, kind: s.kind, run: `${run.facility} ${run.testProgram} ${run.lots.join('+')} ${run.probe}`, status: 'ERROR', reason: `driver: ${e.message}` });
        matrix.pending.push(`${s.id} [${run.lots.join('+')}]: not verified — driver error: ${e.message}`);
        log.push(`${t}: DRIVER ERROR ${e.message}`);
        if (++driverErrors >= 8) throw new DriverError(`stopping after ${driverErrors} driver errors; last: ${e.message}`);
      }
    }
  }
  closeAll();
} catch (e) {
  if (!(e instanceof DriverError)) throw e;
  matrix.driverError = e.message;
}

fs.writeFileSync(path.join(outDir, 'driver.log'), log.join('\n\n'));
fs.writeFileSync(path.join(outDir, 'matrix.json'), JSON.stringify(matrix, null, 1));
const status = (r) => r.status ?? (r.ok ? 'OK' : r.checks.some((x) => x.unreadable) && r.checks.filter((x) => !x.ok).every((x) => x.unreadable) ? 'UNREADABLE' : 'FAIL');
const md = [
  `# Desktop verification — ${matrix.module} phase \`${matrix.phase}\``,
  '',
  `Build ${matrix.build} · ${matrix.at}${DRY ? ' · DRY RUN (nothing driven)' : ''} · ${GEN.length} generated + ${SRC.length} source wafer(s)`,
  '',
  '| Scenario | Report | Run | Level | Read via | Status |',
  '|---|---|---|---|---|---|',
  ...matrix.scenarios.map((r) => `| ${r.id}${r.wafer ? ` (${r.wafer})` : ''} | ${r.report} | ${r.run ?? ''} | ${r.level ?? ''} | ${r.source ?? ''} | ${status(r)}${r.reason ? ` — ${r.reason}` : ''} |`),
  '',
  `Blockers: ${matrix.blockers.length} · Unreadable: ${matrix.unreadable.length} · Pending: ${matrix.pending.length} · Driver error: ${matrix.driverError ?? 'none'}`,
  ...matrix.blockers.map((b) => `- BLOCKER ${b}`),
  ...matrix.unreadable.map((b) => `- UNREADABLE ${b}`),
  ...matrix.observations.map((b) => `- observation: ${b}`),
];
fs.writeFileSync(path.join(outDir, 'matrix.md'), md.join('\n') + '\n');
console.log(md.slice(md.findIndex((l) => l.startsWith('Blockers:'))).join('\n'));
if (DRY) console.log(log.join('\n'));
process.exit(matrix.driverError || matrix.pending.length ? 4 : matrix.blockers.length || matrix.unreadable.length ? 3 : 0);
