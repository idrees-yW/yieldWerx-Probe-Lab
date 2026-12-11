/**
 * GDBN desktop-verification expectations (playwright.desktop.config.ts; DESKTOP_PHASE=<phase>). Database only, no
 * browser, no writes. Mirrors ../pat/desktop-verification/expected.spec.ts.
 *
 * Collects every ACTIVE generated GDBN wafer (Probing_Sequence -3 G, -4 Z, -6 MG, -7 MZ) whose Policy_Name is
 * GDBN-REG-*, plus the original source wafers of every facility / test program / lot they were generated on, and
 * writes reports/desktop/<phase>/expected.json for ../shared/desktop/desktop-verify.mjs.
 *
 * Every expected value is derived from the DIE TABLE (<program>_001) — never from WAFER.Good_Count / Yield or
 * BIN_SUMMARY, which are what the desktop reports display and therefore what is being verified (YWPD-36830 is exactly
 * a WAFER/BIN_SUMMARY vs die-table disagreement). The die rows themselves were checked against the source wafer and
 * the SFM oracle by the suite's inline DB verification (src/core/generatedWafers.ts) before this runs.
 */
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

import { lit, num, query } from '../src/core/db';
import { DATA } from '../src/core/gdbnFixtures';
import { originalWafers, wafer } from '../src/core/oracle';
import { PROJECT_ROOT } from '../src/core/paths';

const PHASE = process.env.DESKTOP_PHASE ?? '';

/** Desktop "probe count" label of each generated kind (Probing_Sequence written by the GDBN module). */
const KIND: Record<number, string> = { [-3]: 'G', [-4]: 'Z', [-6]: 'MG', [-7]: 'MZ' };

/** [X, Y, HBin, SBin, PF "P"|"F"|"-", IsIncludeInYield 0|1, Site_Number] — one per die record. */
type DieTuple = [number, number, number | null, number | null, string, number, number | null];

test(`GDBN desktop expectations — ${PHASE}`, () => {
  expect(PHASE, 'DESKTOP_PHASE').not.toBe('');

  const gen = query(
    `select w.Wafer_Sequence s, w.Probing_Sequence ps, w.Policy_Name pol, w.Wafer_ID wid, w.SourceWaferSequence src,
            l.Lot_ID lot, l.Facility_ID fac, l.Program_Name prog
       from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where w.IsActive = 1 and w.Probing_Sequence in (-3, -4, -6, -7) and w.Policy_Name like ${lit('GDBN-REG-%')}
      order by w.Wafer_Sequence`,
  );

  const wafers = gen.map((g) => {
    const seq = num(g.s);
    const program = String(g.prog);
    const dies = dieTuples(program, seq);
    const e = summarise(dies);
    // the die rows must describe the same wafer the WAFER row names (dies present at all, one record per position)
    expect(dies.length, `generated wafer ${seq}: die rows present`).toBeGreaterThan(0);
    expect(new Set(dies.map((d) => `${d[0]},${d[1]}`)).size, `generated wafer ${seq}: one die record per X,Y`).toBe(dies.length);
    return {
      waferSeq: seq,
      sourceSeq: g.src === null ? null : num(g.src),
      policy: String(g.pol),
      facility: String(g.fac),
      testProgram: program,
      lot: String(g.lot),
      waferId: String(g.wid),
      probeCount: KIND[num(g.ps)] ?? String(g.ps),
      expected: { ...e, gdbn: { kind: KIND[num(g.ps)], gdbnDies: dies.filter((d) => d[2] === 111 || d[2] === 113).length } },
    };
  });

  // Source wafers of every facility / test program / lot that has generated wafers ("source", "all" and lot scenarios).
  const scopes = new Map<string, { facility: string; testProgram: string; lot: string }>();
  for (const w of wafers) scopes.set(`${w.facility}|${w.testProgram}|${w.lot}`, { facility: w.facility, testProgram: w.testProgram, lot: w.lot });
  const sources = [...scopes.values()].flatMap((s) =>
    originalWafers(s.lot, s.testProgram).map((src) => ({
      waferSeq: src.seq,
      facility: s.facility,
      testProgram: s.testProgram,
      lot: s.lot,
      waferId: src.waferId,
      probeCount: String(wafer(src.seq).ps),
      source: true,
      expected: summarise(dieTuples(s.testProgram, src.seq)),
    })),
  );

  const out = path.join(PROJECT_ROOT, 'reports', 'desktop', PHASE);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'expected.json'), JSON.stringify({ phase: PHASE, module: 'GDBN', device: DATA.device, at: new Date().toISOString(), wafers, sources }, null, 1));
  console.log(`GDBN desktop expectations for ${PHASE}: ${wafers.length} generated + ${sources.length} source wafer(s) -> ${path.relative(PROJECT_ROOT, out)}/expected.json`);
});

function dieTuples(program: string, waferSeq: number): DieTuple[] {
  if (!/^[A-Za-z0-9_]+$/.test(program)) throw new Error(`Unexpected test program name "${program}"`);
  const pfOf = (v: unknown): string => {
    const t = String(v ?? '').trim().toUpperCase();
    return t.startsWith('P') ? 'P' : t.startsWith('F') ? 'F' : '-';
  };
  const n = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
  return query(
    `select X x, Y y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy, Site_Number site
       from ${program.toLowerCase()}_001 where Wafer_Sequence = ${waferSeq}`,
  ).map((d) => [Number(d.x), Number(d.y), n(d.hb), n(d.sb), pfOf(d.pf), Number(d.iy), n(d.site)]);
}

/** Report-level numbers from die records: total = dies in yield, tested = records with a bin, pass = good dies in yield. */
function summarise(dies: DieTuple[]) {
  const bins = (i: 2 | 3): Record<number, number> => {
    const m: Record<number, number> = {};
    for (const d of dies) if (d[i] !== null) m[d[i] as number] = (m[d[i] as number] ?? 0) + 1;
    return m;
  };
  const passBinsOf = (i: 2 | 3): number[] => {
    const pass = new Set(dies.filter((d) => d[4] === 'P' && d[i] !== null).map((d) => d[i] as number));
    for (const d of dies) if (d[4] !== 'P' && d[i] !== null) pass.delete(d[i] as number);
    return [...pass];
  };
  const total = dies.filter((d) => d[5] === 1).length;
  const pass = dies.filter((d) => d[5] === 1 && d[4] === 'P').length;
  return {
    total,
    tested: dies.filter((d) => d[2] !== null).length,
    pass,
    passRecords: dies.filter((d) => d[4] === 'P').length,
    fail: dies.filter((d) => d[4] === 'F').length,
    yield: total ? (100 * pass) / total : 0,
    hardBins: bins(2),
    softBins: bins(3),
    passBins: { hardBins: passBinsOf(2), softBins: passBinsOf(3) },
    dies,
  };
}
