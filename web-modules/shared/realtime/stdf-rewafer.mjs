// Copies an STDF V4 file under a new wafer id for real-time upload tests (QA owner, 2026-11-24: "re-uploading any
// wafer with new wafer id"; same facility, work center, device, test program and lot). Only the WAFER_ID of the WIR
// (2,10) and WRR (2,20) records changes (their REC_LEN is adjusted); every other byte is copied unchanged.
// The source file is never modified. The output name keeps the loader's pattern w_<part>_<job>_<lot>_<wafer>_<time>.std.
//
// Usage: node stdf-rewafer.mjs <source.std> <newWaferId> <outDir>
// Prints the output path on its last stdout line.
import fs from 'node:fs';
import path from 'node:path';

const [src, newId, outDir] = process.argv.slice(2);
if (!src || !newId || !outDir) {
  console.error('usage: node stdf-rewafer.mjs <source.std> <newWaferId> <outDir>');
  process.exit(2);
}
if (!/^[A-Za-z0-9-]{1,20}$/.test(newId)) {
  console.error(`refusing wafer id "${newId}"`);
  process.exit(2);
}
const b = fs.readFileSync(src);
if (b[2] !== 0 || b[3] !== 10) throw new Error('not an STDF V4 file (first record is not FAR)');
const le = b[4] === 2;
const u2 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
const idBytes = Buffer.from(newId, 'latin1');

const parts = [];
let o = 0;
let wir = 0;
let wrr = 0;
let oldId = null;
while (o + 4 <= b.length) {
  const len = u2(o);
  const typ = b[o + 2];
  const sub = b[o + 3];
  const body = o + 4;
  const end = body + len;
  // WAFER_ID offset inside the record body: WIR = HEAD_NUM, SITE_GRP, START_T(4) = 6; WRR = 2 + FINISH_T(4) + 5 x U4 = 26
  const at = typ === 2 && sub === 10 ? 6 : typ === 2 && sub === 20 ? 26 : -1;
  if (at >= 0 && at < len) {
    const p = body + at;
    const n = b[p];
    oldId ??= b.toString('latin1', p + 1, p + 1 + n);
    const newBody = Buffer.concat([b.subarray(body, p), Buffer.from([idBytes.length]), idBytes, b.subarray(p + 1 + n, end)]);
    const head = Buffer.alloc(4);
    if (le) head.writeUInt16LE(newBody.length, 0);
    else head.writeUInt16BE(newBody.length, 0);
    head[2] = typ;
    head[3] = sub;
    parts.push(head, newBody);
    if (sub === 10) wir++;
    else wrr++;
  } else parts.push(b.subarray(o, end));
  o = end;
}
if (wir !== 1 || wrr !== 1) throw new Error(`expected exactly one WIR and one WRR, found ${wir} / ${wrr}`);

const base = path.basename(src);
const m = base.match(/^(w_[^_]+_[^_]+_[^_]+)_([^_]+)_(.+)$/);
const outName = m ? `${m[1]}_${newId}_${m[3]}` : base.replace(/\.std$/i, `_${newId}.std`);
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, outName);
if (path.resolve(out) === path.resolve(src)) throw new Error('output would overwrite the source');
fs.writeFileSync(out, Buffer.concat(parts));
console.log(`wafer ${oldId} -> ${newId}`);
console.log(out);
