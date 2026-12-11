/**
 * Visible, paced reproduction for the QA owner (2026-12-03). One case per run:
 *   rule-negative     desktop Rule9 "-1" is accepted               (candidate 1)
 *   recipient-invalid desktop Alert Recipient "not-an-email" saved (candidate 2)
 *   rule-text         desktop Rule9 "abc" -> raw .NET message       (candidate 3)
 * Yield By Wafer/Screen, Customer X / PREBAKE, both lots, Years / 5. Every step pauses so it can be followed on screen;
 * messages stay up 6 s. A created template is recorded in reports/spc-templates.json (suite cleanup).
 * Usage: npx tsx adhoc/repro.ts <case>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { act, clickName, closeReports, dialogShot, rect, runReport, waitRect } from '../src/core/spcDesktop';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';

const C = process.argv[2] as 'rule-negative' | 'recipient-invalid' | 'rule-text';
if (!['rule-negative', 'recipient-invalid', 'rule-text'].includes(C)) throw new Error('case?');
const D = path.join(PROJECT_ROOT, '..', 'shared', 'desktop');
const ps = (f: string, a: string[]): string => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(D, f), ...a], { encoding: 'utf8', cwd: D }).trim();
const pause = (ms: number): void => void execFileSync('powershell', ['-NoProfile', '-Command', `Start-Sleep -Milliseconds ${ms}`]);
const say = (m: string): void => console.log(`${new Date().toTimeString().slice(0, 8)}  ${m}`);
const TAB = { general: [86, 114], alarm: [184, 114], rules: [266, 114] } as const;
const F = { timePeriod: ['general', 414, 463], interval: ['general', 559, 463], sending: ['alarm', 272, 171], recipient: ['alarm', 272, 250], rule: ['rules', 302, 161] } as const;
const tab = (t: keyof typeof TAB): void => { const d = waitRect('SPC Settings'); act(`click:${d.x + TAB[t][0] - d.mx},${d.y + TAB[t][1] - d.my};wait:1500`, `repro-tab-${t}`); };
function set(f: keyof typeof F, v: string): string {
  const [t, dx, dy] = F[f]; tab(t); const d = waitRect('SPC Settings');
  const a = ['-x', String(d.x + dx), '-y', String(d.y + dy)];
  if (f === 'timePeriod' || f === 'interval') {
    const items = ps('win32-set.ps1', [...a, '-items']).split(/\r?\n/).map((l) => l.match(/^\d+ : (.*)$/)?.[1]).filter((x): x is string => x !== undefined);
    return ps('win32-set.ps1', [...a, '-index', String(items.indexOf(v))]);
  }
  act(`click:${d.x + dx - d.mx},${d.y + dy - d.my};wait:300`, `repro-focus-${f}`);
  const r = ps('win32-set.ps1', [...a, '-text', v]);
  act(`click:${d.x + TAB[t][0] - d.mx},${d.y + TAB[t][1] - d.my};wait:400`, `repro-blur-${f}`);
  return r;
}

const before = Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m ?? 0);
say(`REPRO ${C}: Reports > Yield Trend > Yield By Wafer/Screen, Customer X / PREBAKE, both lots`);
closeReports();
runReport('Yield By Wafer/Screen');
pause(2500);
say('click "Create/Request SPC Template"');
clickName('Create/Request SPC Template', '', 4000);
waitRect('SPC Settings', '', 60_000); pause(2500);
say('General Settings: Historical Data Time Frame = Years, Interval 5 (so the 2022 data is included)');
set('timePeriod', 'Years'); pause(1200); set('interval', '5'); pause(2500);
say(`SPC Alarm Settings: Sending = muhammad.idrees@yieldwerx.com, Recipient = ${C === 'recipient-invalid' ? '"not-an-email"' : 'muhammad.idrees@yieldwerx.com'}`);
set('sending', 'muhammad.idrees@yieldwerx.com'); pause(1200);
set('recipient', C === 'recipient-invalid' ? 'not-an-email' : 'muhammad.idrees@yieldwerx.com'); pause(3500);
const ruleValue = C === 'rule-negative' ? '-1' : C === 'rule-text' ? 'abc' : '98.5';
say(`SPC Rules: Rule9 "Yield drops from" = ${ruleValue}`);
set('rule', ruleValue); pause(3500);
dialogShot(`repro-${C}-before-save`, 'SPC Settings');
say('click "Save Changes"');
const d = waitRect('SPC Settings');
act(`click:${d.x + 633 - d.mx},${d.y + 711 - d.my};wait:2500`, `repro-${C}-save`);
const msg = ps('dialog-text.ps1', ['-waitMs', '8000']).split(/\r?\n/).filter((l) => l.startsWith('dialog:') && !/General Settings/.test(l));
say(`message on screen: ${msg.map((l) => l.replace(/^dialog: '[^']*' :: /, '')).join(' | ')}`);
dialogShot(`repro-${C}-message`);
pause(6000);
ps('dialog-text.ps1', ['-dismiss']);
pause(3000);
const created = query(`select Id, Name, RequestStatus, SpcRuleValues, SPCRuleDescription, AlarmEmailTo, AlertEmailCC from SpcTemplate where Id > ${before}`);
if (created.length) {
  const f = path.join(PROJECT_ROOT, 'reports', 'spc-templates.json');
  const list = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as unknown[]) : [];
  for (const r of created) list.push({ id: Number(r.Id), all: [Number(r.Id)], intended: `repro ${C}`, source: 'Yield By Wafer/Screen', created: new Date().toISOString() });
  fs.writeFileSync(f, JSON.stringify(list, null, 1));
}
say(`database: ${created.length ? JSON.stringify(created) : 'no template created'}`);
say(`SPC Settings still open: ${!!rect('SPC Settings')}`);
fs.appendFileSync(path.join(PROJECT_ROOT, 'reports', 'recon', 'repro.jsonl'), JSON.stringify({ at: new Date().toISOString(), case: C, message: msg, created }) + '\n');
