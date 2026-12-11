/**
 * Desktop-verification expectations for one phase (playwright.desktop.config.ts; DESKTOP_PHASE=<phase>).
 *
 * Runs AFTER the DB verifier passed (reports/verification/<phase>-verify.json) and BEFORE any wafer is cleared.
 * For every generated wafer it derives, independently of the generated wafer's own rows, what each desktop report
 * must show: the SOURCE wafer's die records with the oracle's PAT fails applied (bins and PF from the rule), plus the
 * TC-PAT-REG-028 manual downgrades the test itself made. Output: reports/desktop/<phase>/expected.json, the input of
 * shared/desktop/desktop-verify.mjs (module-agnostic; GDBN builds the same file from its own oracle).
 */
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

import { num, query } from '../src/core/db';
import { finalSourceWafers, policyRules, waferBySeq, waferOracle, type RuleRow } from '../src/core/oracle';
import { PROJECT_ROOT } from '../src/core/paths';

const PHASE = process.env.DESKTOP_PHASE ?? '';

interface VerifiedWafer {
  wafer: number;
  lot: string;
  facility: string;
  testProgram: string;
  waferId: string;
  probingSequence: number;
  policy: string;
  source: number;
  changedDies?: string[];
}

test(`desktop expectations — ${PHASE}`, () => {
  expect(PHASE, 'DESKTOP_PHASE').not.toBe('');
  const verifyFile = path.join(PROJECT_ROOT, 'reports', 'verification', `${PHASE}-verify.json`);
  const report = JSON.parse(fs.readFileSync(verifyFile, 'utf8')) as { blockers: string[]; generatedWafers: VerifiedWafer[] };
  expect(report.blockers, `DB verification of ${PHASE} must have passed first`).toEqual([]);

  const rulesOf = new Map<string, RuleRow[]>();
  const wafers = report.generatedWafers.map((g) => {
    if (!rulesOf.has(g.policy)) rulesOf.set(g.policy, policyRules(g.policy));
    const src = waferBySeq(g.source);
    const o = waferOracle(src, rulesOf.get(g.policy) ?? []);
    const fails = new Map(o.fails.map((f) => [`${f.X},${f.Y}`, f]));
    // manual Down Grade / Scrap Die of TC-PAT-REG-028 (an action of the test, not of the oracle), as recorded by the
    // DB verifier: "x,y: HB../SB../P -> HB65/SB65/F (manual Down Grade / Scrap Die, TC-PAT-REG-028)"
    const downgraded = new Map<string, { hb: number; sb: number; pf: string }>();
    for (const line of g.changedDies ?? []) {
      const m = /^(-?\d+,-?\d+): .*-> HB(\d+)\/SB(\d+)\/(\w+) \(manual Down Grade/.exec(line);
      if (m) downgraded.set(m[1], { hb: Number(m[2]), sb: Number(m[3]), pf: m[4] });
    }
    let downgradedGood = 0;
    const dies = sourceDies(src.Program_Name, src.Wafer_Sequence).map((d): DieTuple => {
      const xy = `${d[0]},${d[1]}`;
      const f = fails.get(xy);
      const dg = downgraded.get(xy);
      if (dg) {
        if (d[4] === 'P' && d[5] === 1) downgradedGood++;
        return [d[0], d[1], dg.hb, dg.sb, dg.pf.startsWith('P') ? 'P' : 'F', d[5], d[6]];
      }
      if (f) return [d[0], d[1], f.hb, f.sb, f.failFlag ? 'F' : d[4], d[5], d[6]];
      return d;
    });
    const good = o.good - downgradedGood;
    const e = summarise(dies);
    // the die-level derivation and the oracle must agree before anything is compared with the desktop
    expect(e.total, `wafer ${g.wafer}: unique dies in yield (die rows) = oracle total`).toBe(o.total);
    expect(e.pass, `wafer ${g.wafer}: good dies (die rows) = oracle good`).toBe(good);
    return {
      waferSeq: g.wafer,
      sourceSeq: g.source,
      policy: g.policy,
      facility: g.facility,
      testProgram: g.testProgram,
      lot: g.lot,
      waferId: g.waferId,
      probeCount: g.probingSequence === -5 ? 'MP' : 'P',
      expected: { ...e, patFails: { lower: o.lowerFails, upper: o.upperFails, downgraded: downgraded.size } },
    };
  });

  // Source wafers of every facility / test program / lot the phase generated on: the "source", "all" and lot-level
  // scenarios. Their expectation is their own die rows (generation must leave them untouched; the DB verifier's
  // snapshot diff already proves the rows did not change, so the desktop must show exactly these).
  const scopes = new Map<string, { facility: string; testProgram: string; lot: string }>();
  for (const w of wafers) scopes.set(`${w.facility}|${w.testProgram}|${w.lot}`, { facility: w.facility, testProgram: w.testProgram, lot: w.lot });
  const sources = [...scopes.values()].flatMap((s) =>
    finalSourceWafers(s.facility, DEVICE, [s.testProgram], [s.lot]).map((src) => ({
      waferSeq: src.Wafer_Sequence,
      facility: s.facility,
      testProgram: s.testProgram,
      lot: s.lot,
      waferId: String(src.Wafer_ID),
      probeCount: String(query<{ p: number }>(`select Probing_Sequence p from WAFER where Wafer_Sequence=${src.Wafer_Sequence}`)[0]?.p),
      source: true,
      expected: summarise(sourceDies(src.Program_Name, src.Wafer_Sequence)),
    })),
  );

  const out = path.join(PROJECT_ROOT, 'reports', 'desktop', PHASE);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'expected.json'), JSON.stringify({ phase: PHASE, module: 'PAT', at: new Date().toISOString(), wafers, sources }, null, 1));
  console.log(`desktop expectations for ${PHASE}: ${wafers.length} generated + ${sources.length} source wafer(s) -> ${path.relative(PROJECT_ROOT, out)}/expected.json`);
});

const DEVICE = '4670';

/** [X, Y, HBin, SBin, PF "P"|"F"|"-", IsIncludeInYield 0|1, Site_Number] — one per die record. */
type DieTuple = [number, number, number | null, number | null, string, number, number | null];

function sourceDies(program: string, waferSeq: number): DieTuple[] {
  const pfOf = (v: unknown): string => {
    const t = String(v ?? '').trim().toUpperCase();
    return t.startsWith('P') ? 'P' : t.startsWith('F') ? 'F' : '-';
  };
  return query<{ X: number; Y: number; pf: string | null; hb: number | null; sb: number | null; iy: number; site: number | null }>(
    `select X, Y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy, Site_Number site from ${program.toLowerCase()}_001 where Wafer_Sequence=${waferSeq}`,
  ).map((d) => [Number(d.X), Number(d.Y), num(d.hb), num(d.sb), pfOf(d.pf), Number(d.iy), num(d.site)]);
}

/**
 * Report-level numbers from die records (binCountBasis in desktop-calibration.json): total = dies in yield,
 * tested = records with a bin, pass = good dies in yield, bins = records per bin.
 */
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
