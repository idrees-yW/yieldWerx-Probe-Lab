/**
 * Read-only desktop recon for SPC coverage wave 2 (feature 09): opens Yield By Wafer/Screen for the given test program,
 * clicks "Create/Request SPC Template" and lists every control of the "SPC Settings" window (all tabs, hidden ones too,
 * with offsets from the window's top-left corner), plus a capture of each tab. Closes the window with its Close button;
 * nothing is saved. If the desktop answers with a message instead (e.g. "SPC Template already Exists!"), that message is
 * captured and recorded. Usage: npx tsx adhoc/desk-recon.ts [PREBAKE|POSTBAKE]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { MSG_WIN, act, clickName, closeReports, dialogShot, rect, runReport, waitRect } from '../src/core/spcDesktop';
import { PROJECT_ROOT } from '../src/core/paths';

const tp = (process.argv[2] ?? 'POSTBAKE') as 'PREBAKE' | 'POSTBAKE';
const OUT = path.join(PROJECT_ROOT, 'reports', 'recon', 'wave2');
fs.mkdirSync(OUT, { recursive: true });
const DESK = path.join(PROJECT_ROOT, '..', 'shared', 'desktop');
const enumDlg = (title: string): string => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DESK, 'win-enum.ps1'), '-title', title], { encoding: 'utf8' });
const sleep = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

runReport('Yield By Wafer/Screen', tp);
clickName('Create/Request SPC Template', '', 300);
for (let i = 0; i < 40 && !rect('SPC Settings') && !rect('OK', MSG_WIN()); i++) sleep(300);
if (!rect('SPC Settings')) {
  dialogShot(`wave2-create-${tp}-message`);
  const msg = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DESK, 'dialog-text.ps1')], { encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(OUT, `desk-${tp}-message.txt`), msg);
  console.log(`no SPC Settings; message: ${msg}`);
  if (rect('OK', MSG_WIN())) clickName('OK', MSG_WIN(), 1000);
  closeReports();
  process.exit(0);
}
const d = waitRect('SPC Settings');
const all = enumDlg('SPC Settings');
fs.writeFileSync(path.join(OUT, `desk-${tp}-settings-controls.txt`), all);
console.log(all);
// a capture of each tab (tab offsets of spcDesktop.ts SETTINGS: 86/184/266, 114)
for (const [name, x] of [['general', 86], ['alarm', 184], ['rules', 266]] as const) {
  act(`click:${d.x + x - d.mx},${d.y + 114 - d.my};wait:600`, `wave2-tab-${name}`);
  dialogShot(`wave2-settings-${tp}-${name}`, 'SPC Settings');
  fs.writeFileSync(path.join(OUT, `desk-${tp}-settings-${name}-visible.txt`), execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DESK, 'win-enum.ps1'), '-title', 'SPC Settings', '-visibleOnly'], { encoding: 'utf8' }));
}
if (rect('Close', 'SPC Settings')) clickName('Close', 'SPC Settings', 1500);
closeReports();
console.log('done');
