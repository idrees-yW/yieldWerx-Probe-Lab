// Read-only STDF V4 summary: byte order, MIR lot/part/job, every WIR/WRR wafer id. Usage: node stdf-info.mjs <file>
import fs from 'node:fs';
const b = fs.readFileSync(process.argv[2]);
const cpu = b[4]; // FAR: REC_LEN(2) TYP(1)=0 SUB(1)=10 CPU_TYPE(1)
const le = cpu === 2;
const u2 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
const cn = (o) => [b.toString('latin1', o + 1, o + 1 + b[o]), o + 1 + b[o]];
let o = 0; const out = { cpu, le, records: 0 };
while (o + 4 <= b.length) {
  const len = u2(o), typ = b[o + 2], sub = b[o + 3], body = o + 4;
  out.records++;
  if (typ === 1 && sub === 10) { // MIR
    let p = body + 15; const f = [];
    for (let i = 0; i < 6; i++) { const [s, n] = cn(p); f.push(s); p = n; } // LOT_ID PART_TYP NODE_NAM TSTR_TYP JOB_NAM JOB_REV
    out.mir = { LOT_ID: f[0], PART_TYP: f[1], NODE_NAM: f[2], TSTR_TYP: f[3], JOB_NAM: f[4], JOB_REV: f[5] };
  }
  if (typ === 2 && sub === 10) out.wir = cn(body + 6)[0];
  if (typ === 2 && sub === 20) out.wrr = cn(body + 26)[0];
  o = body + len;
}
console.log(JSON.stringify(out));
