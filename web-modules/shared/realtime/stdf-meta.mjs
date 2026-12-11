// Read-only: prints the metadata of an STDF V4 file as one line of JSON. The file is never modified.
//   {"file": "<name>", "fields": {"MIR.LOT_ID": ..., "MIR.PART_TYP": ..., "MIR.JOB_NAM": ..., "MIR.TEST_COD": ...,
//    "MIR.FACIL_ID": ..., ..., "WIR.WAFER_ID": ...}, "wafers": [...],
//    "lot": ..., "device": ..., "testProgram": ..., "facility": ...}
// "fields" uses the names the Upload Process "Pick Parameters From" settings use (MIR.<FIELD>, WIR.WAFER_ID), so a
// process's "File Contents" mapping can be resolved exactly as the loader resolves it (process-meta.mjs).
//
// Usage: node stdf-meta.mjs <file.std>
import fs from 'node:fs';
import path from 'node:path';

const file = process.argv[2];
if (!file) {
  console.error('usage: node stdf-meta.mjs <file.std>');
  process.exit(2);
}
const b = fs.readFileSync(file);
if (b[2] !== 0 || b[3] !== 10) throw new Error('not an STDF V4 file (first record is not FAR)');
const le = b[4] === 2;
const u2 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
// a Cn field: 1 length byte, then that many characters; returns [text, next offset]
const cn = (o) => [b.toString('latin1', o + 1, o + 1 + b[o]), o + 1 + b[o]];

// MIR after its 15 fixed bytes (SETUP_T U4, START_T U4, STAT_NUM U1, MODE_COD, RTST_COD, PROT_COD C1, BURN_TIM U2,
// CMOD_COD C1): these Cn fields, in STDF V4 order
const MIR_CN = ['LOT_ID', 'PART_TYP', 'NODE_NAM', 'TSTR_TYP', 'JOB_NAM', 'JOB_REV', 'SBLOT_ID', 'OPER_NAM', 'EXEC_TYP', 'EXEC_VER', 'TEST_COD', 'TST_TEMP', 'USER_TXT', 'AUX_FILE', 'PKG_TYP', 'FAMLY_ID', 'DATE_COD', 'FACIL_ID', 'FLOOR_ID', 'PROC_ID', 'OPER_FRQ', 'SPEC_NAM', 'SPEC_VER', 'FLOW_ID', 'SETUP_ID', 'DSGN_REV', 'ENG_ID', 'ROM_COD', 'SERL_NUM', 'SUPR_NAM'];

const fields = {};
const wafers = [];
for (let o = 0; o + 4 <= b.length; ) {
  const len = u2(o);
  const typ = b[o + 2];
  const sub = b[o + 3];
  const body = o + 4;
  if (typ === 1 && sub === 10) {
    fields['MIR.RTST_COD'] = String.fromCharCode(b[body + 11]);
    let p = body + 15;
    for (const name of MIR_CN) {
      if (p >= body + len) break;
      const [t, n] = cn(p);
      fields[`MIR.${name}`] = t;
      p = n;
    }
  } else if (typ === 2 && sub === 10) {
    // WIR: HEAD_NUM U1, SITE_GRP U1, START_T U4, then WAFER_ID Cn
    const w = cn(body + 6)[0];
    wafers.push(w);
    fields['WIR.WAFER_ID'] ??= w;
  }
  o = body + len;
}
console.log(JSON.stringify({
  file: path.basename(file),
  fields,
  wafers,
  lot: fields['MIR.LOT_ID'] ?? null,
  device: fields['MIR.PART_TYP'] ?? null,
  testProgram: fields['MIR.JOB_NAM'] ?? null,
  facility: fields['MIR.FACIL_ID'] ?? null,
}));
