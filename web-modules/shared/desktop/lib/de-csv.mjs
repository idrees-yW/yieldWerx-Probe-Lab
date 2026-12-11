// Parse a yieldWerx desktop "Data Extraction" CSV export (C:\Reports\DataExtraction\*.csv). Pure, no I/O.
// Line 1 is a caption ("Data Extraction [Total/Filtered: n/n]"), line 2 the header, then one row per die record.

export function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

/** @returns {{caption:string, declared:{total:number, filtered:number}|null, header:string[], rows:Record<string,string>[]}} */
export function parseDataExtraction(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.length);
  if (lines.length < 2) throw new Error('Data Extraction CSV has no header');
  const caption = lines[0];
  const m = /Total\/Filtered:\s*(\d+)\/(\d+)/.exec(caption);
  const header = splitCsvLine(lines[1]).map((h) => h.trim());
  const rows = lines.slice(2).map((l) => {
    const v = splitCsvLine(l);
    const r = {};
    header.forEach((h, i) => {
      if (h) r[h] = (v[i] ?? '').trim();
    });
    return r;
  });
  const declared = m ? { total: Number(m[1]), filtered: Number(m[2]) } : null;
  if (declared && declared.filtered !== rows.length) throw new Error(`Data Extraction CSV declares ${declared.filtered} rows but holds ${rows.length}`);
  return { caption, declared, header, rows };
}

/** PF_Flag as exported ("Pass"/"Fail"/"") or as stored ("P"/"F"/null) -> "P" | "F" | "-". */
export const pfCode = (v) => { const t = String(v ?? "").trim().toUpperCase(); return t.startsWith("P") ? "P" : t.startsWith("F") ? "F" : "-"; };

const n = (s) => (s === '' || s === undefined ? null : Number(s));

/**
 * Die records of one wafer group, keyed the way the expectation is: lot + wafer id + probe count ("P" automation,
 * "MP" manual PAT). Two generated wafers with the same key (e.g. two policies on one source) are indistinguishable
 * in the export, so the caller compares them as one multiset.
 */
export function diesOf(csv, { lot, waferId, probeCount }) {
  return csv.rows
    .filter((r) => r.Lot_ID === String(lot) && r.Wafer_ID === String(waferId) && r.Probe_Count === String(probeCount))
    .map((r) => ({ x: n(r.X), y: n(r.Y), hb: n(r.HBin_Number), sb: n(r.SBin_Number), pf: pfCode(r.PF_Flag) }));
}

/** Multiset key of a die record. */
export const dieKey = (d) => `${d.x},${d.y}|H${d.hb}|S${d.sb}|${d.pf}`;

export function countBy(items, f) {
  const m = {};
  for (const it of items) {
    const k = f(it);
    m[k] = (m[k] ?? 0) + 1;
  }
  return m;
}
