// Real-time upload hook: stage an STDF copy under a NEW wafer id and load it through the desktop app's
// Upload Data File(s) dialog into the SAME facility / work center / device / test program / lot (QA owner, 2026-11-24).
//
//   node upload.mjs --tp prebake|postbake --lot 73631|73632 --src-wafer N --new-wafer ID [--timeout-s 300]
//
// Prints the new Wafer_Sequence on the last stdout line. Desktop input only through ../desktop/act.ps1 (foreground
// guard: the 22023 window on yW_idrees_19_license2). Coordinates are window coords of the maximised 1920x1200 window
// (window = screen + 8), proven 2026-11-24 (evidence/01..09).
//
// STATUS 2026-11-24: the UI route is proven up to the database write; the load then fails in the environment:
//   BulkInsert "Cannot bulk load because the file \\ywsrv\dump\...tpm.txt could not be opened. Operating system
//   error code 5 (Access is denied.)" -> rolled back, no wafer created (FilesHistory "UNABLE_UPDATE_DATABASE").
// The SQL Server cannot read the dump share set in Application Preferences > Data Files Settings > Dump Folder
// Settings (\\ywsrv\dump). Until that share is readable by the SQL Server service account this hook exits 3.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const tp = String(arg('tp', '')).toLowerCase();
const lot = String(arg('lot', ''));
const srcWafer = String(arg('src-wafer', ''));
const newWafer = String(arg('new-wafer', ''));
const timeoutS = Number(arg('timeout-s', '300'));
if (!['prebake', 'postbake'].includes(tp) || !/^\d+$/.test(lot) || !/^\d+$/.test(srcWafer) || !/^[A-Za-z0-9-]{1,20}$/.test(newWafer)) {
  console.error('usage: node upload.mjs --tp prebake|postbake --lot 73631|73632 --src-wafer N --new-wafer ID');
  process.exit(2);
}
const SRC_ROOT = 'D:\\D Drive Data\\Data to load\\SWM Test Data';
const STAGING = 'D:\\D Drive Data\\Data to load\\REG-RT-Staging';
const srcDir = path.join(SRC_ROOT, `${tp === 'prebake' ? 'Prebake' : 'Postbake'} 73631`);
const src = fs.readdirSync(srcDir).find((f) => new RegExp(`^w_4670_${tp}_73631_${srcWafer}_\\d+\\.std$`, 'i').test(f));
if (!src) throw new Error(`no source file for ${tp} wafer ${srcWafer} in ${srcDir}`);

// 1. stage the rewafered copy (only WIR/WRR WAFER_ID change)
const staged = execFileSync(process.execPath, [path.join(here, 'stdf-rewafer.mjs'), path.join(srcDir, src), newWafer, STAGING], { encoding: 'utf8' })
  .trim()
  .split(/\r?\n/)
  .pop();

const ps = (file, args) => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file, ...args], { encoding: 'utf8' });
const act = (steps, out) => ps(path.join(here, '..', 'desktop', 'act.ps1'), ['-steps', steps, '-out', path.join(here, 'evidence', out)]);
const sendKeysText = (s) => s.replace(/[+^%~(){}[\]]/g, (c) => `{${c}}`);

// 2. open Upload Data File(s); dismiss a stale "No data found" box first (its OK sits at 969,615)
act('keys:{ESC};keys:^{F4};wait:600;click:34,80;wait:6000', 'run-01-open.png');
// 3. Select Data File Type = STDF (WinForms combo: CB_SETCURSEL + CBN_SELCHANGE)
ps(path.join(here, 'select-file-type.ps1'), ['-item', 'STDF']);
// 4. Browse... -> Multiple File Upload (Open) dialog -> focus File name -> path -> Enter
act(`click:1213,439;wait:3000;click:473,562;wait:500;keys:${sendKeysText(staged)};wait:500;keys:{ENTER};wait:3000`, 'run-02-listed.png');
// 5. Upload File(s) -> "View and Update Data File Key Attributes": Facility CUSTOMER X, Work Center WAFER SORT;
//    Device / Test Program / Lot / Wafer come from the file (MIR/WIR) and already match.
act(
  'click:1078,855;wait:6000;click:921,449;wait:300;keys:{END};keys:+{HOME};keys:{DEL};keys:CUSTOMER X;wait:300;' +
    'click:921,481;wait:300;keys:{END};keys:+{HOME};keys:{DEL};keys:WAFER SORT;wait:500;click:1145,764;wait:15000',
  'run-03-uploaded.png',
);

// 6. poll the DB for the new wafer
const q4 = path.join(here, 'db-wafer.ps1');
const deadline = Date.now() + timeoutS * 1000;
let seq = '';
while (Date.now() < deadline) {
  const out = ps(q4, ['-lot', lot, '-tp', tp.toUpperCase(), '-wafer', newWafer]).trim();
  const m = out.match(/SEQ=(\d+)/);
  if (m) {
    seq = m[1];
    break;
  }
  if (/STATUS=Error/i.test(out)) {
    console.error(`upload failed in the app: ${out}`);
    break;
  }
  execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep -Seconds 5']);
}
// close the Upload dialog (Close button)
act('click:1309,855;wait:1000', 'run-04-closed.png');
if (!seq) {
  console.error(`no WAFER row for lot ${lot} ${tp} wafer ${newWafer} (see DASReader.log under DesktopApp/Admin/Logs/Loaders)`);
  process.exit(3);
}
console.log(seq);
