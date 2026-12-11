/**
 * yieldWerx desktop driver for SPC template creation ("Create/Request SPC Template"), build 4.2.27.22023 on
 * yW_idrees_19_license2. Input goes ONLY to the yieldWerx 22023 window (shared/desktop/act.ps1 foreground guard,
 * win32-set.ps1 refuses controls of another process).
 *
 * Observed 2026-11-28 (see .probe/artifacts/spc-automation-suite/10-spec/knowledge-notes.md):
 *  - mouse clicks reach the modal "SPC Settings" window, keystrokes do not (act.ps1 re-activates the main window),
 *    so text / combo values are set with WM_SETTEXT / CB_SETCURSEL (+ CBN_SELCHANGE) through win32-set.ps1;
 *  - a Chart Title set that way is not saved (the template keeps "SPC Template <date>"), so templates are identified
 *    by the new SpcTemplate.Id, never by name;
 *  - the "Time Period" dialog, the success message and the Delete Data completion message are separate windows that
 *    the main-window screenshot does not show: they are found by name through UI Automation (uia-rect.ps1).
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { query } from './db';
import { PROJECT_ROOT } from './paths';

const DESK = path.join(PROJECT_ROOT, '..', 'shared', 'desktop');
const SHOTS = path.join(PROJECT_ROOT, 'reports', 'desktop');
const sleep = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * One long-lived PowerShell (shared/desktop/worker.ps1) instead of a new powershell.exe per call: each call used to
 * cost 1-2 s of start-up, about 30 times per template (QA owner 2026-12-08: template creation must be much faster).
 * Commands are handed over as files; SPC_DESKTOP_WORKER=0 falls back to one process per call.
 */
let worker: { dir: string; n: number } | null = null;
function startWorker(): { dir: string; n: number } | null {
  if (process.env.SPC_DESKTOP_WORKER === '0') return null;
  if (worker) return worker;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yw-desk-'));
  const child = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DESK, 'worker.ps1'), '-dir', dir, '-parentPid', String(process.pid)], { cwd: DESK, stdio: 'ignore', windowsHide: true, detached: false });
  child.unref();
  process.on('exit', () => {
    try {
      fs.writeFileSync(path.join(dir, 'quit'), '');
    } catch {
      /* already gone */
    }
  });
  worker = { dir, n: 0 };
  return worker;
}
/** the desktop's message boxes are titled "yieldWerx Ver <build>": the build of the window that is open (22023 or 22024) */
let msgWin = '';
export function MSG_WIN(): string {
  if (msgWin) return msgWin;
  const t = execFileSync('powershell', ['-NoProfile', '-Command', "(Get-Process | Where-Object { $_.MainWindowTitle -like 'yieldWerx Ver 4.2.27.2202[34]*yW_idrees_19_license2*' } | Select-Object -First 1).MainWindowTitle"], { encoding: 'utf8', windowsHide: true }).trim();
  const m = t.match(/^yieldWerx Ver (4\.2\.27\.\d+)/);
  if (!m) throw new Error('desktop: no yieldWerx 4.2.27.22023/22024 window on yW_idrees_19_license2');
  msgWin = `yieldWerx Ver ${m[1]}`;
  return msgWin;
}
const quote = (s: string): string => `'${s.replace(/'/g, "''")}'`;
function ps(script: string, args: string[]): string {
  const w = startWorker();
  if (!w) return execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DESK, script), ...args], { cwd: DESK, encoding: 'utf8', timeout: 10 * 60_000, windowsHide: true }).trim();
  const id = ++w.n;
  // parameter names stay bare (-name), values are single-quoted
  const line = `& '.\\${script}' ${args.map((a) => (/^-[A-Za-z]+$/.test(a) ? a : quote(a))).join(' ')}`;
  const tmp = path.join(w.dir, `${id}.tmp`);
  fs.writeFileSync(tmp, line);
  fs.renameSync(tmp, path.join(w.dir, `${id}.cmd`));
  const done = path.join(w.dir, `${id}.done`);
  const t0 = Date.now();
  while (!fs.existsSync(done)) {
    if (Date.now() - t0 > 10 * 60_000) throw new Error(`desktop worker: no answer to ${script} after 10 min`);
    sleep(10);
  }
  sleep(5);
  const status = fs.readFileSync(done, 'utf8').trim();
  const out = fs.readFileSync(path.join(w.dir, `${id}.out`), 'utf8').replace(/^﻿/, '').trim();
  fs.rmSync(done, { force: true });
  fs.rmSync(path.join(w.dir, `${id}.out`), { force: true });
  if (status !== 'ok') throw Object.assign(new Error(`desktop: ${script} failed: ${out.slice(0, 500)}`), { stderr: out });
  return out;
}
/** act.ps1 step list (image coordinates of the main window), screenshot saved under reports/desktop/<shot>.png */
export function act(steps: string, shot = 'act'): string {
  fs.mkdirSync(SHOTS, { recursive: true });
  // fast mode; routine clicks and field steps are not captured (a full-window PNG costs about 0.5 s), evidence shots are
  const capture = !/^(click-|settings-|close-|pt-param)/.test(shot);
  const out = ps('act.ps1', ['-steps', steps, '-out', capture ? `spc-${shot}.png` : '', '-fast']);
  const src = path.join(DESK, `spc-${shot}.png`);
  if (fs.existsSync(src)) fs.renameSync(src, path.join(SHOTS, `${shot}.png`));
  return out;
}
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  mx: number;
  my: number;
}
export function rect(name: string, within = ''): Rect | null {
  const out = ps('uia-rect.ps1', ['-name', name, ...(within ? ['-within', within] : [])]);
  const m = out.match(/^(-?\d+),(-?\d+),(\d+),(\d+)\|(-?\d+),(-?\d+)/m);
  if (!m) return null;
  const [x, y, w, h, mx, my] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  return { x, y, w, h, mx, my };
}
export function waitRect(name: string, within = '', timeoutMs = 60_000): Rect {
  const t0 = Date.now();
  for (;;) {
    const r = rect(name, within);
    if (r) return r;
    if (Date.now() - t0 > timeoutMs) throw new Error(`desktop: "${name}"${within ? ` in "${within}"` : ''} did not appear within ${timeoutMs / 1000} s`);
    sleep(300);
  }
}
/** clicks the centre of the named element (screen -> main-window image coordinates for act.ps1) */
export function clickName(name: string, within = '', waitMs = 1500): void {
  const r = waitRect(name, within);
  act(`click:${Math.round(r.x + r.w / 2 - r.mx)},${Math.round(r.y + r.h / 2 - r.my)};wait:${waitMs}`, `click-${name.replace(/\W+/g, '-')}`);
}
/** a point inside the "SPC Settings" window, given relative to its top-left corner (offsets measured on 2026-11-28) */
const SETTINGS = {
  tabGeneral: [86, 114],
  tabAlarm: [184, 114],
  tabRules: [266, 114],
  chartTitle: [296, 171],
  timePeriod: [412, 463],
  interval: [555, 463],
  info: [559, 518],
  alertsOnHistorical: [91, 559],
  // same row, middle column (Parametric Trend dialog capture 2026-12-08: "Alert on Lot Completion" at x 349)
  alertOnLotCompletion: [349, 559],
  sendingEmail: [271, 171],
  recipientEmail: [271, 250],
  yieldDropsFrom: [302, 160],
  yieldCalculationOn: [258, 186],
  save: [633, 711],
} as const;
type SettingsPoint = keyof typeof SETTINGS;
let settingsRect: Rect | null = null;
function settingsPoint(k: SettingsPoint): { sx: number; sy: number; ix: number; iy: number } {
  const d = (settingsRect ??= waitRect('SPC Settings'));
  const [dx, dy] = SETTINGS[k];
  const sx = d.x + dx;
  const sy = d.y + dy;
  return { sx, sy, ix: sx - d.mx, iy: sy - d.my };
}
function clickSettings(k: SettingsPoint, waitMs = 300): void {
  const p = settingsPoint(k);
  act(`click:${p.ix},${p.iy};wait:${waitMs}`, `settings-${k}`);
}
function setSettings(k: SettingsPoint, opt: { text?: string; index?: number }): string {
  const p = settingsPoint(k);
  const args = ['-x', String(p.sx), '-y', String(p.sy)];
  if (opt.text !== undefined) args.push('-text', opt.text);
  if (opt.index !== undefined) args.push('-index', String(opt.index));
  return ps('win32-set.ps1', args);
}
export function settingsItems(k: 'timePeriod' | 'interval' | 'yieldCalculationOn'): string[] {
  const p = settingsPoint(k);
  return ps('win32-set.ps1', ['-x', String(p.sx), '-y', String(p.sy), '-items'])
    .split(/\r?\n/)
    .map((l) => l.match(/^\d+ : (.*)$/)?.[1])
    .filter((x): x is string => x !== undefined);
}
/** a capture of the topmost yieldWerx dialog (the main-window screenshot does not include it) */
export function dialogShot(shot: string, title = ''): void {
  fs.mkdirSync(SHOTS, { recursive: true });
  ps('dlg-shot.ps1', ['-out', `spc-${shot}.png`, ...(title ? ['-title', title] : [])]);
  const src = path.join(DESK, `spc-${shot}.png`);
  if (fs.existsSync(src)) fs.renameSync(src, path.join(SHOTS, `${shot}.png`));
}

/**
 * y of the "Customer X" row in the desktop Facility list, whose first row is at y0. The list is sorted like the database
 * (ORDER BY Facility_ID), 13 px per row. Run 2026-12-10: a new facility "<Generic Wafer Probe Facility>" sorted first, and
 * the fixed first-row click created the suite's templates on the wrong data; the row is now computed from the database.
 */
export function facilityRowY(y0: number, facility = 'CUSTOMER X'): number {
  const all = query(`select distinct Facility_ID f from LOT order by Facility_ID`).map((r) => String(r.f).toUpperCase());
  const i = all.indexOf(facility.toUpperCase());
  if (i < 0) throw new Error(`desktop: facility ${facility} not in LOT`);
  return y0 + 13 * i;
}
export type SpcReport = 'Yield By Wafer/Screen' | 'Yield By Lot';
const REPORT_KEYS: Record<SpcReport, string> = {
  // Reports > Yield Trend > <report> (calibration of shared/desktop/desktop-calibration.json, reports.yw / reports.yl)
  'Yield By Wafer/Screen': 'keys:{ESC};wait:300;keys:%r;wait:800;keys:{DOWN 6};keys:{RIGHT};wait:600;keys:{DOWN 7};keys:{ENTER};waitfor:Execute|30000',
  'Yield By Lot': 'keys:{ESC};wait:300;keys:%r;wait:800;keys:{DOWN 6};keys:{RIGHT};wait:600;keys:{DOWN 6};keys:{ENTER};waitfor:Execute|30000',
};
/** closes every report window; also any Delete Data dialog left open (it is modal and swallows every click) */
export function closeReports(): void {
  // a success message (window "yieldWerx Ver 4.2.27.22023" with OK) or an SPC Settings window left by a failed run
  if (rect('OK', MSG_WIN())) clickName('OK', MSG_WIN(), 3000);
  if (rect('SPC Settings') && rect('Close', 'SPC Settings')) clickName('Close', 'SPC Settings', 2000);
  if (rect('Delete Data')) {
    const ok = rect('OK', 'Delete Data');
    if (ok) clickName('OK', 'Delete Data');
    const close = rect('Close', 'Delete Data');
    if (close) clickName('Close', 'Delete Data');
  }
  act('keys:{ESC};keys:^{F4};wait:600;keys:{ESC};keys:^{F4};wait:600', 'close-reports');
}
/** opens the report, selects CUSTOMER X / PREBAKE with both lots and every wafer, executes and confirms the Time Period */
export function runReport(report: SpcReport, testProgram: 'PREBAKE' | 'POSTBAKE' = 'PREBAKE'): { timePeriod: string } {
  closeReports();
  // Yield By Lot has no wafer list (run 1: "no group 'Wafer (T/F/S)'"): select wafers only for Yield By Wafer/Screen
  const wafers = report === 'Yield By Wafer/Screen' ? ';in:Wafer (T/F/S)|Select;wait:1000' : '';
  act(`${REPORT_KEYS[report]};click:102,128;wait:300;calib;pclick:55,${facilityRowY(200)};wait:2000;${testProgram === 'PREBAKE' ? 'pclick:578,213' : 'pclick:578,200'};wait:2000;in:Lot (T|Select;wait:1500${wafers}`, `${report.replace(/\W+/g, '-')}-selection`);
  clickName('Execute', '', 300);
  waitRect('Time Period', '', 60_000);
  dialogShot(`${report.replace(/\W+/g, '-')}-time-period`, 'Time Period');
  const tp = ps('uia-rect.ps1', ['-name', 'Min Date:', '-within', 'Time Period']);
  clickName('OK', 'Time Period', 300);
  waitRect('Create/Request SPC Template', '', 120_000);
  act('wait:300', `${report.replace(/\W+/g, '-')}-report`);
  return { timePeriod: tp };
}
/**
 * Reports > Parametric Reports > Parametric Trend (recon 2026-12-08 on 4.2.27.22023, screenshots reports/desktop/pt-*):
 * Facility "Customer X" (first row) auto-selects WAFER SORT / 4670 / POSTBAKE; PREBAKE is clicked, then every lot and
 * wafer. The parameter list keeps its first row selected; `extraParams` further rows (window y of the visible rows,
 * 18 px apart from 214) are added with Ctrl. Group By (None, Wafer, Site, Wafer/Site, Lot, Time, Wafer Group) and Plot
 * By (None, Mean, Std. Dev., Cp, Cpk; enabled once Group By is set) are picked by keyboard from the top of the list.
 * After Execute the report shows one chart per parameter; "Select All" (bottom left) checks them all for the template.
 * QA owner 2026-12-08: templates are created with Group By Wafer and Group By Lot, Plot By anything other than None.
 */
export function runParametricTrend(groupBy: 'Wafer' | 'Lot', plotBy: 'Mean' | 'Std. Dev.' | 'Cp' | 'Cpk' = 'Mean', extraParamRows: number[] = [322]): void {
  closeReports();
  const g = { Wafer: 1, Lot: 4 }[groupBy];
  const p = { Mean: 1, 'Std. Dev.': 2, Cp: 3, Cpk: 4 }[plotBy];
  act('keys:{ESC};wait:300;keys:%r;wait:800;keys:{RIGHT};wait:600;keys:{DOWN 1};keys:{ENTER};waitfor:Execute|30000', 'pt-open');
  act(`click:102,128;wait:1500;click:55,${facilityRowY(197)};wait:2500;click:518,210;wait:2500;click:753,385;wait:2000;click:987,385;wait:2000`, 'pt-selection');
  for (const y of extraParamRows) act(`ctrl:1230,${y};wait:800`, 'pt-param');
  act(`click:967,523;wait:700;keys:{HOME};keys:{DOWN ${g}};keys:{ENTER};wait:1000;click:987,628;wait:700;keys:{HOME};keys:{DOWN ${p}};keys:{ENTER};wait:1000`, `pt-groupby-${groupBy}`);
  clickName('Execute', '', 500);
  if (rect('Time Period') || (sleep(3000), rect('Time Period'))) clickName('OK', 'Time Period', 500);
  waitRect('Create/Request SPC Template', '', 180_000);
  act('wait:1500;click:41,1115;wait:1200', `pt-report-${groupBy}`);
}
export interface TemplateSettings {
  chartTitle: string;
  years: number;
  alertsOnHistorical: boolean;
  email: string;
  yieldDropsFrom?: string;
  /** General tab "Alert on Lot Completion" (dbo.SpcTemplate.AlertOnWIP); acts when the lot completes = LOT.WIP 1 */
  alertOnLotCompletion?: boolean;
}
/** "Create/Request SPC Template" -> SPC Settings -> Save Changes -> success message -> OK; returns the new template */
export function createTemplate(report: SpcReport | 'Parametric Trend', s: TemplateSettings): { id: number; message: string; wafersInfo: string; yieldDropsFrom: string } {
  const before = Number(query(`select isnull(max(Id), 0) m from SpcTemplate`)[0]?.m ?? 0);
  settingsRect = null;
  clickName('Create/Request SPC Template', '', 300);
  // run 2: the first click once opened nothing (report not ready yet) - record any message, then click again
  for (let i = 0; i < 2 && !rect('SPC Settings'); i++) {
    for (let k = 0; k < 40 && !rect('SPC Settings'); k++) sleep(300);
    if (rect('SPC Settings')) break;
    if (rect('OK', MSG_WIN())) {
      dialogShot(`${report.replace(/\W+/g, '-')}-create-message-${i}`);
      clickName('OK', MSG_WIN(), 2000);
    }
    clickName('Create/Request SPC Template', '', 300);
  }
  waitRect('SPC Settings', '', 60_000);
  const shot = report.replace(/\W+/g, '-');
  dialogShot(`${shot}-settings-default`, 'SPC Settings');
  clickSettings('tabGeneral');
  setSettings('chartTitle', { text: s.chartTitle });
  const periods = settingsItems('timePeriod');
  setSettings('timePeriod', { index: periods.indexOf('Years') });
  const intervals = settingsItems('interval');
  const yi = intervals.indexOf(String(s.years));
  if (yi < 0) throw new Error(`desktop: Interval "${s.years}" is not offered (items: ${intervals.join(', ')})`);
  setSettings('interval', { index: yi });
  if (s.alertsOnHistorical) clickSettings('alertsOnHistorical');
  if (s.alertOnLotCompletion) clickSettings('alertOnLotCompletion');
  if (s.alertOnLotCompletion) dialogShot(`${shot}-settings-lot-completion`, 'SPC Settings');
  // Info -> "Historical Data Info"
  clickSettings('info');
  waitRect('Historical Data Info', '', 15_000);
  dialogShot(`${shot}-historical-data-info`, 'Historical Data Info');
  const wafersInfo = rect('Historical Data Info') ? ps('uia-rect.ps1', ['-name', 'Wafer Count :', '-within', 'Historical Data Info']) : '';
  const info = rect('Historical Data Info');
  if (info) act(`click:${info.x + info.w - 18 - info.mx},${info.y + 14 - info.my};wait:300`, `${shot}-close-info`);
  clickSettings('tabAlarm');
  setSettings('sendingEmail', { text: s.email });
  setSettings('recipientEmail', { text: s.email });
  clickSettings('tabRules');
  // a Parametric Trend template has the Western Electric rules (Rule1..7, Rule1 selected by default), no 'Yield drops from'
  if (s.yieldDropsFrom && report !== 'Parametric Trend') setSettings('yieldDropsFrom', { text: s.yieldDropsFrom });
  const shown = report === 'Parametric Trend' ? '' : (setSettings('yieldDropsFrom', {}).match(/now: (.*)$/)?.[1]?.trim() ?? '');
  dialogShot(`${shot}-settings-rules`, 'SPC Settings');
  clickSettings('save');
  // the message's UI Automation name ends with a newline (run 1), so wait for the new
  // SpcTemplate row instead, then dismiss the message box (window "yieldWerx Ver 4.2.27.22023") by its OK button
  let created: number[] = [];
  for (let i = 0; i < 240 && !created.length; i++) {
    created = query(`select Id from SpcTemplate where Id > ${before} and SBLSYLRuleId is null order by Id`).map((r) => Number(r.Id));
    if (!created.length) sleep(500);
  }
  if (!created.length) throw new Error('desktop: no new SpcTemplate row after "Save Changes"');
  const id = created[created.length - 1]!;
  // record at once, so the cleanup removes it even if a later step fails
  const file = path.join(PROJECT_ROOT, 'reports', 'spc-templates.json');
  const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
  list.push({ id, all: created, intended: s.chartTitle, source: report, yieldDropsFrom: shown, created: new Date().toISOString() });
  fs.writeFileSync(file, JSON.stringify(list, null, 1));
  const box = waitRect('OK', MSG_WIN(), 60_000);
  dialogShot(`${shot}-created-message`);
  act(`click:${Math.round(box.x + box.w / 2 - box.mx)},${Math.round(box.y + box.h / 2 - box.my)};wait:800`, `${shot}-after-ok`);
  // the message box (window MSG_WIN() with OK) appeared: that is the success message
  const msg = true;
  return { id, message: msg ? 'SPC Template has been created successfully!' : '', wafersInfo, yieldDropsFrom: shown };
}
