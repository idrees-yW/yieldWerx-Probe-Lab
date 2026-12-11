// Turn Windows OCR output (shared/desktop/ocr.ps1) of a yieldWerx report "Data" grid into rows keyed by column header.
// Pure function, no I/O: tested offline against the manual-session screenshots.
//
// Grid layout (Infragistics grid, every report): a title line, a header row, a filter-icon row, data rows, a "Total"
// row. Cells are left-aligned at their column start, so a column is identified by its header's left edge.

const GAP = 14; // header words closer than this belong to the same column caption
const ROW_TOL = 5; // words whose top edges are within this many pixels are on one row

/** Normalise an OCR'd header caption: Windows OCR reads "Bin:0" as "Bin:O", "Bin:1" as "Sin. 1" or "Bin:l". */
export function normaliseHeader(raw) {
  let s = raw.replace(/\s+/g, ' ').trim();
  s = s.replace(/^(?:Sin\.?|Bin\.|Bin;|8in:|Bin:)\s*/i, 'Bin:');
  if (s.startsWith('Bin:')) {
    s = 'Bin:' + s.slice(4).replace(/^([0-9OolIi|]+)/, (m) => m.replace(/[Oo]/g, '0').replace(/[lIi|]/g, '1'));
    s = s.replace(/^Bin:(\d+)\s*_?\s*/, 'Bin:$1 ');
    s = s.replace(/Pct\s*%?/i, 'Pct').replace(/Count/i, 'Count').trim();
  }
  return s;
}

/** Key used by the verifier: "bin:<n>:count" / "bin:<n>:pct" or the lower-cased caption. */
export function columnKey(caption) {
  const m = /^Bin:(\d+)\s*(Count|Pct)?/i.exec(caption);
  if (m) return `bin:${m[1]}:${(m[2] ?? 'count').toLowerCase()}`;
  return caption.toLowerCase().replace(/[^a-z0-9%()/ ]/g, '').replace(/\s+/g, ' ').trim();
}

function rowsOf(words) {
  const sorted = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const w of sorted) {
    const r = rows.find((row) => Math.abs(row.y - w.y) <= ROW_TOL);
    if (r) r.words.push(w);
    else rows.push({ y: w.y, words: [w] });
  }
  for (const r of rows) r.words.sort((a, b) => a.x - b.x);
  return rows.sort((a, b) => a.y - b.y);
}

/**
 * @param {{lines:{words:{text:string,x:number,y:number,w:number,h:number}[]}[]}} ocr
 * @param {{headerHint?: RegExp}} [opts] headerHint matches a caption that must be on the header row (default: "Lot ID")
 * @returns {{columns:{x:number, caption:string, key:string}[], rows:{y:number, cells:Record<string,string>}[], total?:Record<string,string>}}
 */
export function tableFromOcr(ocr, opts = {}) {
  const hint = opts.headerHint ?? /\b(Lot\s*ID|Count|Facility)\b/i;
  const words = ocr.lines.flatMap((l) => l.words);
  const rows = rowsOf(words);
  // header rows: the caption row may be split over two OCR rows (a caption whose words sit a pixel or two lower)
  const hIdx = rows.findIndex((r) => hint.test(r.words.map((w) => w.text).join(' ')));
  if (hIdx < 0) throw new Error(`grid header not found (hint ${hint})`);
  const header = rows[hIdx];
  // caption words may sit on two OCR rows a few pixels apart ("Bin:O" at y22, "Count" at y24): take both
  const hWords = rows
    .filter((r) => r.y >= header.y - 8 && r.y <= header.y + 8)
    .flatMap((r) => r.words)
    .sort((a, b) => a.x - b.x);
  const columns = [];
  const funnels = (ocr.funnels ?? []).map(Number).sort((a, b) => a - b);
  if (funnels.length >= 3) {
    // preferred: column starts from the filter funnels (ocr.ps1); a caption starts at or just left of its funnel
    const starts = funnels.map((f) => f - 6);
    for (let i = 0; i < starts.length; i++) {
      const lo = starts[i];
      const hi = i + 1 < starts.length ? starts[i + 1] : Infinity;
      const ws = hWords.filter((w) => w.x >= lo && w.x < hi);
      columns.push({ x: lo, right: hi, caption: ws.map((w) => w.text).join(' ') });
    }
  } else {
    for (const w of hWords) {
      const last = columns[columns.length - 1];
      if (last && w.x - last.right <= GAP) {
        last.caption += ' ' + w.text;
        last.right = w.x + w.w;
      } else columns.push({ x: w.x, right: w.x + w.w, caption: w.text });
    }
  }
  // the right-most column is usually cut off by the crop: a caption without a full word is dropped by the verifier
  const headerRows = new Set(rows.filter((r) => r.y >= header.y - 8 && r.y <= header.y + 8));
  for (const c of columns) {
    c.caption = normaliseHeader(c.caption);
    c.key = columnKey(c.caption);
  }
  const colFor = (x) => {
    let k = -1;
    for (let i = 0; i < columns.length; i++) if (columns[i].x <= x + 2) k = i;
    return k;
  };
  const data = [];
  let total;
  for (const r of rows.slice(hIdx + 1)) {
    if (headerRows.has(r)) continue;
    const cells = {};
    for (const w of r.words) {
      const i = colFor(w.x);
      if (i < 0) continue;
      const k = columns[i].key;
      cells[k] = cells[k] ? `${cells[k]} ${w.text}` : w.text;
    }
    if (!Object.keys(cells).length) continue;
    const first = r.words[0]?.text ?? '';
    if (/^Total$/i.test(first)) {
      total = cells;
      break;
    }
    // a data row carries at least one numeric cell; filter-icon rows and stray captions do not
    if (!Object.values(cells).some((v) => /^-?\d/.test(v))) continue;
    data.push({ y: r.y, cells });
  }
  return { columns: columns.map(({ x, caption, key }) => ({ x, caption, key })), rows: data, total };
}

/**
 * Merge horizontally scrolled pages of the same grid (same rows, different columns). Rows are matched by order;
 * the identity columns must agree on every page that shows them, otherwise the merge refuses.
 */
export function mergePages(pages) {
  if (!pages.length) throw new Error('no grid pages');
  const n = pages[0].rows.length;
  for (const p of pages) if (p.rows.length !== n) throw new Error(`grid pages disagree on row count (${pages.map((q) => q.rows.length).join('/')})`);
  const rows = pages[0].rows.map(() => ({}));
  for (const p of pages)
    p.rows.forEach((r, i) => {
      for (const [k, v] of Object.entries(r.cells)) {
        if (rows[i][k] !== undefined && rows[i][k] !== v && ['lot id', 'wafer id', 'probe count'].includes(k))
          throw new Error(`grid row ${i + 1}: "${k}" reads "${rows[i][k]}" on one page and "${v}" on another`);
        rows[i][k] ??= v;
      }
    });
  const columns = [...new Set(pages.flatMap((p) => p.columns.map((c) => c.key)))];
  return { columns, rows };
}

/** Parse a numeric cell strictly; OCR noise ("9l.093", "1,2") returns NaN so the verifier reports it as unreadable. */
export function num(cell) {
  if (cell === undefined || cell === null) return NaN;
  const s = String(cell).trim();
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
