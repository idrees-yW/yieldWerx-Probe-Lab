#!/usr/bin/env node
// Real-time upload through a yieldWerx Upload Process (the Upload Service publishes the Load events to the module
// APIs: PAT, GDBN, SPC, SBL/SYL). Nothing is hardcoded (QA owner 2026-12-04): the scan folder, execution mode and the
// metadata come from the chosen process's own settings ("Pick Parameters From": File Contents or Constant), resolved
// exactly as the loader resolves them (process-meta.mjs). Any process may be used; what matters is that the resolved
// metadata (facility, work center, device, test program, lot) is the one the template / rule / policy watches.
//
// The script decides by itself whether a file is NEW data or a RE-UPLOAD (QA owner 2026-12-04: a file that was
// already uploaded can always be uploaded again - with a changed wafer id):
//  - NEW data (what an end user does): its wafer id is not in the lot yet and the loaded-file history (FilesHistory)
//    has no file with this content -> uploaded UNCHANGED, keeping its own wafer id.
//  - RE-UPLOAD (internal testing): the wafer id already exists in the lot, or the same content is already loaded ->
//    uploaded again under a NEW wafer id that follows the lot's own format (numeric 1, 2, 3 ... -> next free number):
//      * process takes Wafer ID from the file (WIR.WAFER_ID): a copy of the file with ONLY its wafer id changed
//        (stdf-rewafer.mjs); the source file is never modified;
//      * process sets Wafer ID as a Constant (as "Customer X" did with 33): the file goes unchanged and the loader
//        uses the constant - which must not exist in the lot yet (the script never edits a process; change the
//        constant in Upload Service Manage first).
//
//   node upload-service.mjs [--process "REG-RT Customer X"] --file <path.std> [--new-wafer auto|ID]
//   node upload-service.mjs [--process ...] --tp prebake|postbake --lot 73631 --src-wafer N [--new-wafer auto|ID]
//        (--src-wafer N: wafer N's original file in --src-dir, default the Customer X "SWM Test Data" folder)
//   --new-wafer ID forces a re-upload under that id; --reprobe: that id deliberately EXISTS (a second probe of it)
//   optional checks, refused on mismatch: --expect-facility --expect-device --expect-tp (or --tp) --expect-lot (or --lot)
//   [--timeout-s 600] [--dry-run: resolve, decide and print; upload nothing]
// stdout: a JSON line with the decision and resolved metadata, then "WAFER_ID=<id>", and the new Wafer_Sequence as
// the LAST line. Exit 3 when no WAFER row appeared in time.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { db, fileMeta, fitsFormat, loadedBefore, lotKey, nextWaferId, processConfig, resolve, waferFormat } from './process-meta.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const flag = (k) => process.argv.includes(`--${k}`);
const fail = (m) => {
  console.error(m);
  process.exit(2);
};
const same = (a, b) => String(a ?? '').trim().toUpperCase() === String(b ?? '').trim().toUpperCase();

const processName = arg('process', 'REG-RT Customer X');
const newFile = arg('file', arg('new-file')); // --new-file kept as an alias
const srcWafer = arg('src-wafer');
let srcFile = arg('src-file');
const timeoutS = Number(arg('timeout-s', '600'));
const dryRun = flag('dry-run');
const reprobe = flag('reprobe');
if ([newFile, srcFile, srcWafer].filter(Boolean).length !== 1) fail('give exactly one of --file, --src-file, --src-wafer');

const cfg = processConfig(processName);
if (!/folder listener/i.test(cfg.ScheduleType ?? '')) {
  fail(`process "${processName}" runs as "${cfg.ScheduleType}", not Folder Listener: a file drop is never picked up. Run it from Admin Utilities > Upload Service Manage, or choose a Folder Listener process.`);
}
if (!/stdf/i.test(cfg.LoaderType ?? '')) fail(`process "${processName}" loader is ${cfg.LoaderType}; only STDF is supported here`);

if (srcWafer) {
  const tp = arg('tp');
  const lot = arg('lot');
  if (!/^\d+$/.test(srcWafer) || !tp || !lot) fail('--src-wafer needs --tp and --lot');
  const dir = arg('src-dir', path.join('D:\\D Drive Data\\Data to load\\SWM Test Data', `${tp.toLowerCase() === 'prebake' ? 'Prebake' : 'Postbake'} ${lot}`));
  const f = fs.readdirSync(dir).find((x) => new RegExp(`_${lot}_${srcWafer}_\\d+\\.std$`, 'i').test(x) && fileMeta(path.join(dir, x)).testProgram?.toLowerCase() === tp.toLowerCase());
  if (!f) fail(`no original file of ${tp} lot ${lot} wafer ${srcWafer} in ${dir}`);
  srcFile = path.join(dir, f);
}
const file = newFile ?? srcFile;
const meta = fileMeta(file);
if (meta.wafers.length !== 1) fail(`expected one wafer in ${path.basename(file)}, found ${meta.wafers.length}`);
const r = resolve(cfg, meta, path.basename(file));
const key = lotKey(r);

// optional expectations: the template / rule / policy the upload is meant to reach
const expect = { Facility: arg('expect-facility'), DeviceType: arg('expect-device'), ProgramName: arg('expect-tp', arg('tp')), LotId: arg('expect-lot', arg('lot')) };
const wrong = Object.entries(expect).filter(([f, v]) => v && !same(r[f].value, v)).map(([f, v]) => `${f} would be "${r[f].value}" (${r[f].from}), expected "${v}"`);
if (wrong.length) fail(`refused - with process "${processName}" this file loads into the wrong place:\n  ${wrong.join('\n  ')}`);

const existing = db('wafers', key);
let waferId;
let staged;
const PENDING = path.join(path.dirname(cfg.ToBeUploadedFilesPath), 'pending');
const history = loadedBefore(file);
const fileWafer = r.WaferID.value;
const fromConstant = /^constant$/i.test(r.WaferID.source);
const asked = arg('new-wafer');
const alreadyUploaded = history.loaded || (!fromConstant && fileWafer != null && existing.some((w) => same(w, fileWafer)));
let mode;
let rewrite = false;
if (fromConstant) {
  // the process itself sets the wafer id; the file's own wafer id is ignored by the loader
  if (asked) fail(`process "${processName}" sets Wafer ID to the Constant "${fileWafer}"; --new-wafer cannot change that. Change the constant in Upload Service Manage, or use a process that reads WIR.WAFER_ID.`);
  waferId = fileWafer;
  mode = alreadyUploaded ? 're-upload (wafer id = process Constant)' : 'new (wafer id = process Constant)';
  if (existing.some((w) => same(w, waferId)) && !reprobe) fail(`process "${processName}" sets Wafer ID to the Constant "${waferId}", which already exists in lot ${key.lot}. To re-upload, change that constant to a free id first (next free in this lot: ${nextWaferId(existing)}).`);
} else {
  if (cfg.WaferIDFieldName !== 'WIR.WAFER_ID') fail(`process "${processName}" takes Wafer ID from ${cfg.WaferIDFieldName}; only WIR.WAFER_ID can be rewritten`);
  if (!asked && !alreadyUploaded) {
    if (fileWafer == null) fail('the file has no wafer id and the loader would auto-generate one; cannot follow it');
    waferId = fileWafer;
    mode = 'new (uploaded unchanged)';
  } else {
    waferId = !asked || asked === 'auto' ? nextWaferId(existing) : asked;
    mode = 're-upload (only the wafer id changed)';
    rewrite = !same(waferId, fileWafer);
  }
  const fmt = waferFormat(existing);
  if (!fitsFormat(fmt, waferId)) fail(`refused: wafer id "${waferId}" does not follow the lot's format (${fmt.kind}${fmt.prefix ? ` "${fmt.prefix}"` : ''}: ${existing.slice(0, 6).join(', ')} ...)`);
  const exists = existing.some((w) => same(w, waferId));
  if (exists && !reprobe) fail(`refused: wafer ${waferId} already exists in lot ${key.lot} (a re-probe of it needs --reprobe)`);
  if (!exists && reprobe) fail(`refused: --reprobe but wafer ${waferId} does not exist in lot ${key.lot}`);
}

console.log(JSON.stringify({ process: processName, mode, file: path.basename(file), fileWaferId: meta.wafers[0], waferId, loadedBefore: history.matches, metadata: Object.fromEntries(Object.entries(r).map(([f, v]) => [f, v.value ?? '(auto-generated by the loader)'])), existingWafers: existing.length }));
console.log(`WAFER_ID=${waferId}`);
if (dryRun) process.exit(0);

// stage outside the listened folder, then move in atomically so the listener never reads a half-written file
fs.mkdirSync(PENDING, { recursive: true });
if (rewrite) {
  staged = execFileSync(process.execPath, [path.join(here, 'stdf-rewafer.mjs'), file, waferId, PENDING], { encoding: 'utf8' }).trim().split(/\r?\n/).pop();
} else {
  staged = path.join(PENDING, path.basename(file));
  fs.copyFileSync(file, staged, fs.constants.COPYFILE_EXCL); // the source file itself is never moved or modified
}
// unique file name: a listened folder keeps every loaded file, and a re-dropped known name was loaded as an extra
// wafer "AUTO_WAFER_<time>" (2026-12-01) - never reuse a name
const target = path.join(cfg.ToBeUploadedFilesPath, path.basename(staged).replace(/\.std$/i, `_${Date.now().toString(36)}.std`));
if (fs.existsSync(target)) fail(`refusing to overwrite ${target}`);
fs.renameSync(staged, target);
console.error(`dropped ${path.basename(target)} into "${processName}" (${cfg.ToBeUploadedFilesPath})`);

const deadline = Date.now() + timeoutS * 1000;
while (Date.now() < deadline) {
  const { seq } = db('seq', { ...key, wafer: waferId });
  if (seq) {
    console.log(seq);
    process.exit(0);
  }
  execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep -Seconds 5']);
}
console.error(`no WAFER row for ${key.lot} wafer ${waferId} after ${timeoutS}s (check the Upload Service process list)`);
process.exit(3);
