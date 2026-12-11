#!/usr/bin/env node
// PAT_UPLOAD_CMD adapter (README "Real-time upload hooks"), through the Upload Service
// (shared/realtime/upload-service.mjs: metadata resolved from the upload process's own settings):
//   rewafer <lot> <srcWafer> <newWaferId|auto>  re-upload of an already uploaded wafer, ONLY its wafer id changed; the
//                                               id must follow the lot's format (numeric) and must not exist yet
//   reprobe <lot> <srcWafer> <waferId>          a second probe of an EXISTING wafer id (re-probe cases)
// Prints the lot last (the steps record the upload for the cleanup).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [kind, lot, src, newId] = process.argv.slice(2);
if (kind !== 'rewafer' && kind !== 'reprobe') {
  console.error(`upload-hook: kind "${kind}" is not wired yet (rewafer | reprobe)`);
  process.exit(2);
}
const args = [path.join(here, '..', '..', 'shared', 'realtime', 'upload-service.mjs'), '--tp', 'prebake', '--lot', lot, '--src-wafer', src, '--new-wafer', newId ?? 'auto'];
if (kind === 'reprobe') args.push('--reprobe');
const out = execFileSync(process.execPath, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const seq = out.trim().split(/\r?\n/).pop();
const id = (out.match(/^WAFER_ID=(.+)$/m) ?? [])[1] ?? newId;
console.error(`uploaded ${lot}/${id} as Wafer_Sequence ${seq}`); // the steps record it for the cleanup
console.log(lot);
