// Scenario expansion and oracle aggregation for desktop-verify.mjs (pure; no I/O beyond what the caller passes in).

/** Items of a Report Options combo as discovered from the live UI (options.ps1), or null when not discovered yet. */
export function optionItems(disc, report, name) {
  // toolbar drop-downs discovered only after Execute are recorded as 'afterExecute' / afterExecute: true -> not known yet
  const list = name === 'Export' ? disc?.[report]?.exports : disc?.[report]?.groups?.find((g) => g.group === name && !g.afterExecute)?.items;
  return Array.isArray(list) && list.length ? list : null;
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Aggregation level a scenario's numbers are compared at. */
export function levelOf(scn, scenario) {
  const gb = scenario.options?.['Group By'];
  if (gb === undefined) return scenario.selectionDef?.lotLevel ? 'lot' : 'wafer';
  return scn.groupByLevels.find((l) => new RegExp(l.match, 'i').test(gb))?.level ?? 'unsupported';
}

/**
 * Expand the scenarios file: a "*" option value becomes one scenario per discovered item; a scenario that needs
 * something not calibrated or not discovered yet is kept with `pending` set (a pending scenario is NOT passed).
 */
export function expandScenarios(scn, cal, disc) {
  const out = [];
  for (const [report, R] of Object.entries(scn.reports)) {
    for (const s of R.scenarios) {
      const star = Object.entries(s.options ?? {}).find(([, v]) => v === '*');
      let list = [s];
      if (star) {
        const items = optionItems(disc, report, star[0]);
        list = items?.length
          ? items.map((it) => ({ ...s, id: s.id.replace('*', slug(it)), options: { ...s.options, [star[0]]: it }, expandedFrom: s.id }))
          : [{ ...s, pending: `"${star[0]}" items not discovered yet (run desktop-verify.mjs --discover)` }];
      }
      for (const x of list) {
        const e = { ...x, report, selectionDef: scn.selections[x.selection] ?? null };
        if (!e.selectionDef) e.pending ??= `unknown selection "${x.selection}"`;
        if (e.selectionDef?.single && !cal.selection.waferListFirstRow) e.pending ??= 'single-wafer selection not calibrated (selection.waferListFirstRow)';
        if (x.options?.['Specify Bins'] === 'subset' && !cal.specifyBinsSubset) e.pending ??= 'Specify Bins subset steps not calibrated (specifyBinsSubset)';
        if (x.options?.Export && x.options.Export !== '*' && !cal.reports[report]?.exports?.[x.options.Export]) e.pending ??= `export "${x.options.Export}" save path not calibrated (reports.${report}.exports)`;
        for (const [name, value] of Object.entries(x.options ?? {})) {
          if (['Export', 'Specify Bins'].includes(name) && value !== 'All') continue;
          if (value === '*') continue;
          const items = optionItems(disc, report, name);
          const known = items ? items.includes(value) : cal.optionIndex?.[name]?.[value] !== undefined || R.axes?.[name]?.observed?.[0] === value;
          if (!known) e.pending ??= `option ${name}=${value} not in the discovered/observed list`;
        }
        e.level = levelOf(scn, e);
        e.binKind = x.options?.['Bin Type'] === 'Soft Bin' ? 'softBins' : 'hardBins';
        out.push(e);
      }
    }
  }
  return out;
}

/** Combo index of a value: discovered list first, hand-observed index second. -1 = unknown. */
export function optionIndex(cal, disc, report, name, value) {
  const items = optionItems(disc, report, name);
  if (items) return items.indexOf(value);
  const i = cal.optionIndex?.[name]?.[value];
  if (i !== undefined) return i;
  return -1;
}

export const probeClass = (label) => {
  const t = String(label ?? '').trim().toUpperCase();
  // Generated-wafer kinds: PAT P / MP, GDBN G / MG, GDBN-Z Z / MZ; anything else is a source (probe count) wafer.
  return ['P', 'MP', 'G', 'MG', 'Z', 'MZ'].includes(t) ? t : 'SRC';
};

/** Group key of one wafer unit at a level (site handled separately: it splits a wafer). */
export function unitKey(level, u) {
  switch (level) {
    case 'wafer':
      return `${u.lot}|${u.waferId}|${probeClass(u.probeCount)}`;
    case 'lot':
      return String(u.lot);
    case 'none':
      return '';
    case 'testProgram':
      return u.testProgram;
    case 'facility':
      return u.facility;
    case 'probeCount':
      return probeClass(u.probeCount);
    default:
      return null;
  }
}

/** Same key read from a grid row's cells. */
export function rowKey(level, cells) {
  const c = (k) => String(cells[k] ?? '').trim();
  switch (level) {
    case 'wafer':
      return `${c('lot id')}|${c('wafer id')}|${probeClass(c('probe count'))}`;
    case 'lot':
      return c('lot id');
    case 'none':
      return '';
    case 'testProgram':
      return c('test program');
    case 'facility':
      return c('facility');
    case 'probeCount':
      return probeClass(c('probe count'));
    case 'site': {
      const k = Object.keys(cells).find((x) => /site/.test(x) && !/^(spcf|sblf|sylf)$/.test(x));
      return k ? c(k) : '';
    }
    default:
      return null;
  }
}

const add = (a, b) => {
  const m = { ...a };
  for (const [k, v] of Object.entries(b)) m[k] = (m[k] ?? 0) + v;
  return m;
};

/** Sum wafer expectations (pooled yield = pass / total, as the desktop's Total rows show). */
export function aggregate(units) {
  const e = { total: 0, tested: 0, pass: 0, passRecords: 0, fail: 0, hardBins: {}, softBins: {}, passBins: { hardBins: [], softBins: [] }, wafers: units.length, untested: 0 };
  const passH = new Set();
  const passS = new Set();
  const failH = new Set();
  const failS = new Set();
  for (const u of units) {
    const x = u.expected;
    e.total += x.total;
    e.tested += x.tested;
    e.pass += x.pass;
    e.passRecords += x.passRecords;
    e.fail += x.fail;
    e.hardBins = add(e.hardBins, x.hardBins);
    e.softBins = add(e.softBins, x.softBins);
    for (const b of x.passBins.hardBins) passH.add(b);
    for (const b of x.passBins.softBins) passS.add(b);
    for (const b of Object.keys(x.hardBins).map(Number)) if (!x.passBins.hardBins.includes(b)) failH.add(b);
    for (const b of Object.keys(x.softBins).map(Number)) if (!x.passBins.softBins.includes(b)) failS.add(b);
    e.untested += (x.dies ?? []).filter((d) => d[5] === 1 && d[2] === null).length;
  }
  e.passBins = { hardBins: [...passH].filter((b) => !failH.has(b)), softBins: [...passS].filter((b) => !failS.has(b)) };
  e.yield = e.total ? (100 * e.pass) / e.total : 0;
  return e;
}

/** Per-site expectations from die records ([x,y,hb,sb,pf,iy,site]). */
export function aggregateBySite(units) {
  const sites = new Map();
  for (const u of units)
    for (const d of u.expected.dies ?? []) {
      const k = String(d[6] ?? '');
      if (!sites.has(k)) sites.set(k, []);
      sites.get(k).push(d);
    }
  const out = new Map();
  for (const [k, dies] of sites) {
    const total = dies.filter((d) => d[5] === 1).length;
    const pass = dies.filter((d) => d[5] === 1 && d[4] === 'P').length;
    const bins = (i) => dies.filter((d) => d[i] !== null).reduce((m, d) => ({ ...m, [d[i]]: (m[d[i]] ?? 0) + 1 }), {});
    out.set(k, { total, pass, tested: dies.filter((d) => d[2] !== null).length, passRecords: dies.filter((d) => d[4] === 'P').length, fail: dies.filter((d) => d[4] === 'F').length, yield: total ? (100 * pass) / total : 0, hardBins: bins(2), softBins: bins(3), passBins: { hardBins: [], softBins: [] } });
  }
  return out;
}
