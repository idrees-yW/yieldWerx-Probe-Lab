/**
 * Recon 2026-12-03: what "Save Changes" in the desktop "SPC Settings" does with each negative / boundary input.
 * One case = set fields -> Save Changes -> read every yieldWerx message (shared/desktop/dialog-text.ps1) -> dismiss it ->
 * record whether a SpcTemplate row was created (and its stored values). Accepted cases create a template: it is recorded
 * in reports/spc-templates.json (suite cleanup) and the report + dialog are reopened for the next case.
 * Usage: npx tsx adhoc/recon-save.ts <wafer|lot> <caseName,caseName|all>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { act, clickName, closeReports, dialogShot, rect, runReport, waitRect } from '../src/core/spcDesktop';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';
import { deleteSuiteTemplates } from '../src/core/suite';

const DESK = path.join(PROJECT_ROOT, '..', 'shared', 'desktop');
const ps = (f: string, a: string[]): string => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DESK, f), ...a], { encoding: 'utf8', cwd: DESK }).trim();
const sleep = (ms: number): void => void execFileSync('powershell', ['-NoProfile', '-Command', `Start-Sleep -Milliseconds ${ms}`]);
const report = process.argv[2] === 'lot' ? 'Yield By Lot' : 'Yield By Wafer/Screen';
const OUT = path.join(PROJECT_ROOT, 'reports', 'recon', `save-${process.argv[2] ?? 'wafer'}.jsonl`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });

type Tab = 'general' | 'alarm' | 'rules';
const TAB: Record<Tab, [number, number]> = { general: [86, 114], alarm: [184, 114], rules: [266, 114] };
// control centres relative to the SPC Settings window (shared/desktop/win-enum.ps1 inventory, 2026-12-03)
const F = {
  chartTitle: ['general', 297, 171], exclude: ['general', 403, 399], timePeriod: ['general', 414, 463], interval: ['general', 559, 463],
  sendingEmail: ['alarm', 272, 171], recipient: ['alarm', 272, 250], afterN: ['alarm', 418, 489],
  rule: ['rules', 302, 161], calc: ['rules', 258, 186],
} as const satisfies Record<string, [Tab, number, number]>;
type Field = keyof typeof F;
interface Case { name: string; set?: Partial<Record<Field, string | number>>; click?: string[]; }
const VALID: Partial<Record<Field, string | number>> = { chartTitle: 'SPC-REG-RECON', timePeriod: 'Years', interval: '5', sendingEmail: 'muhammad.idrees@yieldwerx.com', recipient: 'muhammad.idrees@yieldwerx.com' };
const CASES: Case[] = [
  { name: 'defaults-zero-wafers', set: {} },
  { name: 'title-empty', set: { ...VALID, chartTitle: '' } },
  { name: 'title-300', set: { ...VALID, chartTitle: 'T'.repeat(300) } },
  { name: 'title-blur', set: { ...VALID, chartTitle: 'SPC-REG-TITLE-BLUR' } },
  { name: 'title-special', set: { ...VALID, chartTitle: `SPC-REG <'"&;%> ü` } },
  { name: 'rule-empty', set: { ...VALID, rule: '' } },
  { name: 'rule-text', set: { ...VALID, rule: 'abc' } },
  { name: 'rule-negative', set: { ...VALID, rule: '-1' } },
  { name: 'rule-101', set: { ...VALID, rule: '101' } },
  { name: 'rule-100.5', set: { ...VALID, rule: '100.5' } },
  { name: 'sending-empty', set: { ...VALID, sendingEmail: '' } },
  { name: 'sending-invalid', set: { ...VALID, sendingEmail: 'not-an-email' } },
  { name: 'recipient-empty', set: { ...VALID, recipient: '' } },
  { name: 'recipient-invalid', set: { ...VALID, recipient: 'not-an-email' } },
  { name: 'recipient-mixed', set: { ...VALID, recipient: 'muhammad.idrees@yieldwerx.com,bad' } },
  { name: 'interval-0', set: { ...VALID, interval: '0' } },
  { name: 'exclude-own-tp', set: { ...VALID, exclude: 'PREBAKE' } },
  { name: 'collective-no-frequency', set: { ...VALID }, click: ['Send Emails As Part Of Collective Dashboard'] },
  { name: 'rule-0', set: { ...VALID, rule: '0' } },
  { name: 'rule-100', set: { ...VALID, rule: '100' } },
];
const want = process.argv[3] === 'all' || !process.argv[3] ? CASES : CASES.filter((c) => process.argv[3]!.split(',').includes(c.name));

function dlg(): { x: number; y: number; mx: number; my: number } { return waitRect('SPC Settings', '', 60_000); }
function tab(t: Tab): void { const d = dlg(); act(`click:${d.x + TAB[t][0] - d.mx},${d.y + TAB[t][1] - d.my};wait:700`, `save-tab-${t}`); }
function setField(f: Field, v: string | number): string {
  const [t, dx, dy] = F[f]; tab(t); const d = dlg();
  const a = ['-x', String(d.x + dx), '-y', String(d.y + dy)];
  if (f === 'timePeriod' || f === 'interval' || f === 'calc' || f === 'afterN') {
    const items = ps('win32-set.ps1', [...a, '-items']).split(/\r?\n/).map((l) => l.match(/^\d+ : (.*)$/)?.[1]).filter((x): x is string => x !== undefined);
    const i = items.indexOf(String(v)); if (i < 0) return `no item ${v} in [${items.join('|')}]`;
    return ps('win32-set.ps1', [...a, '-index', String(i)]);
  }
  // focus the box with a real click first, and click the tab header afterwards so the box loses focus (Leave /
  // Validating fire as they would after typing) - the app may read a text box only then
  act(`click:${d.x + dx - d.mx},${d.y + dy - d.my};wait:300`, `save-focus-${f}`);
  const r = ps('win32-set.ps1', [...a, '-text', String(v)]);
  act(`click:${d.x + TAB[t][0] - d.mx},${d.y + TAB[t][1] - d.my};wait:500`, `save-blur-${f}`);
  return `${r} | after blur: ${ps('win32-set.ps1', a).match(/now: (.*)$/m)?.[1] ?? '?'}`;
}
function open(): void {
  if (rect('SPC Settings')) return;
  try { runReport(report); } catch (e) { console.log(`runReport retry: ${(e as Error).message.split('\n')[0]}`); closeReports(); runReport(report); }
  clickName('Create/Request SPC Template', '', 6000);
  dlg();
}
function maxId(): number { return Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m ?? 0); }

open();
for (const c of want) {
  try {
  open();
  const before = maxId();
  const setLog = Object.entries(c.set ?? {}).map(([f, v]) => `${f}=${JSON.stringify(v).slice(0, 30)}: ${setField(f as Field, v as string)}`);
  for (const n of c.click ?? []) { tab('alarm'); clickName(n, 'SPC Settings', 800); }
  const d = dlg(); act(`click:${d.x + 633 - d.mx},${d.y + 711 - d.my};wait:2500`, `save-${c.name}`);
  const messages: string[] = [];
  for (let i = 0; i < 4; i++) {
    const t = ps('dialog-text.ps1', ['-waitMs', '2500']).split(/\r?\n/).filter((l) => l.startsWith('dialog:') && (!/^dialog: 'SPC Settings' :: SPC Settings/.test(l)) && !/^dialog: '[^']*' :: (SPC Settings | )?General Settings/.test(l));
    if (!t.length) break;
    dialogShot(`save-${c.name}-msg${i}`);
    messages.push(...t);
    ps('dialog-text.ps1', ['-dismiss']);
    sleep(1500);
  }
  sleep(2000);
  const after = maxId();
  const created = after > before ? query(`select Id, Name, RequestStatus, SpcRuleValues, SPCRuleDescription, AlarmEmailTo, AlertEmailCC, ExcludedTestPrograms, ProcessHistoricalDataDate, FailureAlertTime, YieldCalculationOn from SpcTemplate where Id > ${before}`) : [];
  if (created.length) {
    const file = path.join(PROJECT_ROOT, 'reports', 'spc-templates.json');
    const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : [];
    for (const r of created) list.push({ id: Number(r.Id), all: [Number(r.Id)], intended: `recon ${c.name}`, source: report, created: new Date().toISOString() });
    fs.writeFileSync(file, JSON.stringify(list, null, 1));
    closeReports();
    deleteSuiteTemplates('recon-' + c.name); // an existing template blocks the next Create/Request ('SPC Template already Exists!')
  }
  const row = { case: c.name, set: setLog, messages, dialogStillOpen: !!rect('SPC Settings'), created };
  console.log(JSON.stringify(row));
  fs.appendFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n');
  // every case starts from a freshly opened dialog (a refused case leaves its invalid value behind)
  if (rect('SPC Settings')) { clickName('Close', 'SPC Settings', 2000); closeReports(); }
  } catch (e) {
    const msg = (e as Error).message.split('\n')[0];
    dialogShot(`save-${c.name}-lost`);
    const row = { case: c.name, error: msg, dialogs: ps('dialog-text.ps1', []) };
    console.log(JSON.stringify(row));
    fs.appendFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n');
    closeReports();
  }
}
if (rect('SPC Settings')) clickName('Close', 'SPC Settings', 2000);
closeReports();
