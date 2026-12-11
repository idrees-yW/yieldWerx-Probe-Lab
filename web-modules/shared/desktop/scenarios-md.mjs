#!/usr/bin/env node
// Write the owner-reviewable scenario list (SCENARIOS.md) from desktop-scenarios.json + calibration + discovered
// option lists. Offline; drives nothing.   node shared/desktop/scenarios-md.mjs <out.md>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandScenarios } from './lib/scenarios.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8'));
const SCN = read('desktop-scenarios.json');
const CAL = read('desktop-calibration.json');
const DISC = fs.existsSync(path.join(HERE, 'desktop-options.discovered.json')) ? read('desktop-options.discovered.json') : {};
const out = process.argv[2];
if (!out) throw new Error('usage: scenarios-md.mjs <out.md>');

const compared = {
  de: 'every die record: X, Y, HBin, SBin, PF (multiset); pass/fail record counts; every hard and soft bin incl. 61/62/65',
  bh: 'Total Unique Die, Total Die(s) Test, Yield % (3 dp), every Bin:N count (expected bins = oracle, all others 0), fail dies',
  sbd: 'Total Unique Die, Total Die(s) Test, Yield % (3 dp), every Bin:N count, fail dies',
  wm: 'Data tab: Total Unique Die, Total Die(s) Test, Yield %; Chart tab header per wafer: Dies Count TF/T/P/F/X and Yield (OCR)',
  yw: 'per wafer: Pass Count, Total Unique Die(s), Yield (%) (3 dp)',
  yl: 'per lot: Wafer Count, Pass Count, Total Unique Die(s), Yield; chart header totals: Wafer Count, Pass Count, Total Unique Dies, Average Yield',
};
const list = expandScenarios(SCN, CAL, DISC);
const lines = [
  '# Desktop verification scenarios',
  '',
  `Generated from \`shared/desktop/desktop-scenarios.json\` (data-driven; edit that file, not this one) on ${new Date().toISOString().slice(0, 10)} for build ${CAL.build}.`,
  '',
  '## Rules',
  '',
  `- **Owner rule (2026-11-23):** ${SCN.ownerRule}`,
  '- **Oracle:** every expected value is derived from the source wafer\'s die rows plus the PAT oracle\'s fails (and the test\'s own TC-028 downgrades) — never from the generated wafer\'s rows or the desktop. Source-only scenarios use the source die rows, which the DB verifier\'s snapshot proves unchanged.',
  `- **Bin basis:** ${CAL.binCountBasis}`,
  '- **Blockers:** any mismatch stops the run with the wafers kept (exit 3). A value that cannot be read (OCR noise, a count/percent pair that disagrees with itself, a missing row) is **not passed** and also stops (exit 3). A scenario that is not calibrated or whose option list has not been discovered is PENDING and stops the run (exit 4) — nothing is silently skipped.',
  '- **Reading order:** grid copy to clipboard (TSV) → OCR of the Data tab (column edges from the filter icons) as fallback. Data Extraction is always the exported CSV.',
  '- **numbers** scenarios compare values; **presentation** scenarios (sort, colour, display format, labels) keep a Chart-tab screenshot and still compare the Data-tab numbers, which must not change.',
  '',
  '## Selections',
  '',
  '| Selection | Wafers | Lots |',
  '|---|---|---|',
  ...Object.entries(SCN.selections).map(([k, v]) => `| ${k} | ${v.$ ?? v.probe} | ${v.lots}${v.single ? ', single wafer' : ''} |`),
  '',
];
for (const [report, R] of Object.entries(SCN.reports)) {
  lines.push(`## ${R.title}`, '', `Compared: ${compared[report] ?? ''}.`, '');
  const axes = Object.entries(R.axes ?? {}).map(([n, a]) => {
    const disc = DISC[report]?.groups?.find((g) => g.group === n)?.items ?? (n === 'Export' ? DISC[report]?.exports : null);
    return `- **${n}** — ${disc ? `discovered: ${disc.join(', ')}` : `seen by hand: ${(a.observed ?? []).join(', ') || '—'}${a.discover ? '; full list read on the first live run (--discover)' : ''}`}${a.presentation ? ' (presentation only)' : ''}`;
  });
  lines.push('Option space:', '', ...axes, '');
  lines.push('| Scenario | Options | Selection | Kind | Level | Status |', '|---|---|---|---|---|---|');
  for (const s of list.filter((x) => x.report === report))
    lines.push(`| ${s.id} | ${Object.entries(s.options ?? {}).map(([k, v]) => `${k}=${v}`).join('; ') || '—'} | ${s.selection} | ${s.kind}${/^(P|MP|GEN)$/.test(s.selectionDef?.probe ?? '') ? ' (generated: mandatory)' : ''} | ${s.level} | ${s.pending ? `PENDING: ${s.pending}` : 'ready'} |`);
  lines.push('');
}
lines.push(
  '## Not modelled (listed for the owner)',
  '',
  '- Group By items with no oracle mapping (anything other than None / Wafer / Lot / Test Program / Facility / Site / Probe Count) run as screenshot-only and are listed in the phase matrix.',
  '- Specify Die Types, Filter Data By (Limit), UID Code(s) and Column Header Settings change which dies or columns are in scope through dialogs not captured by hand; they are presentation-only until the owner names the cases that matter.',
  '- Parametric Histogram (YWPD-TC-6164..6173) is outside this verifier: it reads stored PAT limits, not bins and yield (see TC-PAT-REG-042).',
  '',
);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, lines.join('\n'));
console.log(`${list.length} scenarios (${list.filter((s) => s.pending).length} pending) -> ${out}`);
