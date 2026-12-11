#!/usr/bin/env node
// PAT_UPLOAD_CMD adapter (pat/steps/realtime.steps.ts contract: `<kind> [args]`, prints the affected Lot_ID on its
// last stdout line) onto the proven desktop upload route web-modules/shared/realtime/upload.mjs
// (`--tp <tp> --lot <lot> --src-wafer <n> --new-wafer <id>`, prints the new Wafer_Sequence on its last line).
//
// QA owner rule (2026-11-24): real-time data = an existing CUSTOMER X wafer re-uploaded under a NEW wafer id, in the
// SAME facility / work center / device / test program / lot. So every kind uploads into lot 73631 (PREBAKE) and the
// "Lot_ID" printed is 73631 — NOT a separate new lot. The PAT real-time cases (TC-PAT-REG-043..047) were written for a
// separate new lot ("exactly W new P wafers ... all in the new lot"); with this adapter they need the amendment noted in
// web-modules/combined/README-realtime.md before their counts are meaningful.
//
// Kinds:
//   new-lot               -> lot 73631, source wafer 1 re-uploaded as wafer 61                      (mapped)
//   same-parameters       -> lot 73631, source wafer 2 re-uploaded as wafer 62                      (mapped)
//   reprobe <lot> <wafer> -> <lot>, source wafer <wafer> re-uploaded under the SAME wafer id        (mapped)
//   large                 -> lot 73631, source wafers 1..10 re-uploaded as wafers 71..80            (mapped, 10 files)
//   additional-parameters -> NOT MAPPABLE: the available STDF files all carry the same test parameters; producing a
//                            file with extra parameters means synthesising PTR records, which is not real data.
//                            Exits 3 with that message so the scenario fails visibly instead of passing silently.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Upload Service route (2026-11-26): only the service publishes Load events to the PAT API; upload.mjs (desktop
// Upload icon) is kept for manual loads only.
const UPLOAD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'shared', 'realtime', 'upload-service.mjs');
const LOT = '73631';
const TP = 'prebake';
const [kind, ...rest] = process.argv.slice(2);

/** One upload through upload.mjs; returns the new Wafer_Sequence it printed. */
function upload(lot, srcWafer, newWafer, reprobe = false) {
  const args = [UPLOAD, '--tp', TP, '--lot', lot, '--src-wafer', String(srcWafer), '--new-wafer', String(newWafer)];
  if (reprobe) args.push('--reprobe'); // a second probe of an EXISTING wafer id
  const out = execFileSync(process.execPath, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    timeout: 30 * 60_000,
  });
  process.stdout.write(out);
  return out.trim().split(/\r?\n/).pop();
}

switch (kind) {
  case 'rewafer': {
    // rewafer <lot> <srcWafer> <newWafer>: the case names the exact re-upload (TC-PAT-REG-043 amendment 2026-11-26)
    const [lot, src, nw] = rest;
    if (!lot || !src || !nw) {
      console.error('rewafer needs <lot> <srcWafer> <newWafer>');
      process.exit(2);
    }
    upload(lot, src, nw);
    console.log(lot);
    break;
  }
  case 'new-lot':
    upload(LOT, 1, 61);
    console.log(LOT);
    break;
  case 'same-parameters':
    upload(LOT, 2, 62);
    console.log(LOT);
    break;
  case 'reprobe': {
    const [lot, wafer] = rest;
    if (!lot || !wafer) {
      console.error('reprobe needs <lot> <wafer>');
      process.exit(2);
    }
    upload(lot, wafer, wafer, true);
    console.log(lot);
    break;
  }
  case 'large':
    for (let w = 1; w <= 10; w++) upload(LOT, w, 70 + w);
    console.log(LOT);
    break;
  case 'additional-parameters':
    console.error('additional-parameters is not mappable: the available STDF files all carry the same test parameters (see header)');
    process.exit(3);
    break;
  default:
    console.error(`unknown kind "${kind}" (new-lot | same-parameters | reprobe <lot> <wafer> | large | additional-parameters)`);
    process.exit(2);
}
