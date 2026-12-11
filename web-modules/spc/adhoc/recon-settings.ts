/**
 * Recon 2026-12-03 (QA owner: "nothing should miss in recon"): open "SPC Settings" from a desktop report, inventory
 * every control of every tab (shared/desktop/win-enum.ps1, read-only), capture each tab, then Close WITHOUT saving
 * and confirm no SpcTemplate row was created. Usage: npx tsx adhoc/recon-settings.ts [wafer|lot] [keep-open]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { act, closeReports, clickName, dialogShot, rect, runReport, waitRect } from '../src/core/spcDesktop';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';

const report = process.argv[2] === 'lot' ? 'Yield By Lot' : 'Yield By Wafer/Screen';
const OUT = path.join(PROJECT_ROOT, 'reports', 'recon', `settings-${process.argv[2] ?? 'wafer'}`);
fs.mkdirSync(OUT, { recursive: true });
const enumDlg = (title: string): string =>
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROJECT_ROOT, '..', 'shared', 'desktop', 'win-enum.ps1'), '-title', title], { encoding: 'utf8' });
const TABS = { general: [86, 114], alarm: [184, 114], rules: [266, 114] } as const;

const before = Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m ?? 0);
if (!rect('SPC Settings')) {
  runReport(report);
  clickName('Create/Request SPC Template', '', 6000);
}
const d = waitRect('SPC Settings', '', 60_000);
for (const [tab, [dx, dy]] of Object.entries(TABS)) {
  act(`click:${d.x + dx - d.mx},${d.y + dy - d.my};wait:1200`, `recon-tab-${tab}`);
  const inv = enumDlg('SPC Settings');
  fs.writeFileSync(path.join(OUT, `${tab}.txt`), inv);
  dialogShot(`recon-${process.argv[2] ?? 'wafer'}-${tab}`, 'SPC Settings');
  console.log(`--- ${tab}\n${inv.split(/\r?\n/).filter((l) => l.startsWith('vis')).join('\n')}`);
}
if (process.argv[3] !== 'keep-open') {
  if (rect('Close', 'SPC Settings')) clickName('Close', 'SPC Settings', 2500);
  // a "discard changes?" style prompt, if any, is recorded, not answered blindly
  const prompt = rect('Yes') || rect('No') || rect('OK');
  if (prompt) dialogShot(`recon-close-prompt`);
  console.log(`after Close: SPC Settings open=${!!rect('SPC Settings')}, prompt=${!!prompt}`);
  const after = Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m ?? 0);
  console.log(`SpcTemplate max Id before ${before}, after ${after} (Close must create nothing)`);
  if (!prompt) closeReports();
}
