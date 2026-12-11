// Chart Title typed with the real keyboard (shared/desktop/dlg-type.ps1), then Save Changes; is the title stored?
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { act, dialogShot, rect, waitRect } from '../src/core/spcDesktop';
import { query } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';
const D = path.join(PROJECT_ROOT, '..', 'shared', 'desktop');
const ps = (f: string, a: string[]): string => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(D, f), ...a], { encoding: 'utf8', cwd: D }).trim();
const before = Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m ?? 0);
const d = waitRect('SPC Settings');
act(`click:${d.x + 86 - d.mx},${d.y + 114 - d.my};wait:800`, 'typed-tab-general');
console.log(ps('dlg-type.ps1', ['-title', 'SPC Settings', '-dx', '297', '-dy', '171', '-text', 'SPC-REG-TYPED-TITLE', '-wmchar']));
dialogShot('typed-title', 'SPC Settings');
act(`click:${d.x + 633 - d.mx},${d.y + 711 - d.my};wait:4000`, 'typed-save');
if (rect('Cancel', 'yieldWerx')) { console.log('no-data prompt: OK'); act('wait:100', 'x'); require('child_process').execFileSync('powershell', ['-NoProfile','-ExecutionPolicy','Bypass','-File', path.join(D,'dialog-text.ps1'), '-dismiss']); }
console.log(ps('dialog-text.ps1', ['-waitMs', '5000']).split(/\r?\n/).filter((l) => l.startsWith('dialog:')).map((l) => l.slice(0, 160)).join('\n'));
for (let i = 0; i < 20; i++) { if (Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m) > before) break; execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep 2']); }
const rows = query(`select Id, Name from SpcTemplate where Id > ${before}`);
console.log('created', JSON.stringify(rows));
if (rows.length) fs.writeFileSync(path.join(PROJECT_ROOT, 'reports', 'spc-templates.json'), JSON.stringify(rows.map((r) => ({ id: Number(r.Id), all: [Number(r.Id)], intended: 'recon typed title' }))));
console.log('settings still open', !!rect('SPC Settings'));
