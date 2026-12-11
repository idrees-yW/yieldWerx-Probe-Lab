/**
 * Run-level source-wafer baseline (blocking). globalSetup fingerprints every original
 * (probe / merged) wafer of the fixture lots BEFORE the setup reset; globalTeardown diffs
 * them BEFORE the final wafer clear and fails the run on any change.
 *
 * The fingerprint is WAFER row + die rows + BIN_SUMMARY only (see fingerprints()). It holds no
 * rule / filter / policy / automation rows, so the setup and teardown resets — which
 * deactivate this suite's own GDBN-REG-* records, classified by name prefix — cannot
 * change it and cannot raise a false "source wafer changed" blocker.
 * The per-scenario snapshots in the steps remain and are blocking as well.
 */
import fs from 'node:fs';
import path from 'node:path';

import { lit, num, query } from './db';
import { DATA } from './gdbnFixtures';
import { createLogger } from './logger';
import { dieTable } from './oracle';
import { PROJECT_ROOT } from './paths';

interface Fingerprint {
  seq: number;
  program: string;
  waferRow: string;
  dieCount: number;
  dieChecksum: number;
  binSummaryChecksum: number;
}

/**
 * Every original wafer (Probing_Sequence >= 1 or merged -1, active) of the fixture lots, one
 * query per test program: full WAFER row (JSON), die row count + checksum, BIN_SUMMARY checksum.
 */
function fingerprints(): Fingerprint[] {
  const lots = DATA.lots.map((l) => lit(l)).join(', ');
  return [DATA.prebake, DATA.postbake].flatMap((program) => {
    const dt = dieTable(program);
    // the suite's own real-time uploads (Wafer_ID 51-99) are excluded: TC-GDBN-REG-065 re-probes one on purpose
    return query(
      `select w.Wafer_Sequence seq,
        (select x.* from WAFER x where x.Wafer_Sequence = w.Wafer_Sequence for json path, without_array_wrapper) waferRow,
        (select count(*) from [${dt}] d where d.Wafer_Sequence = w.Wafer_Sequence) n,
        (select checksum_agg(binary_checksum(*)) from [${dt}] d where d.Wafer_Sequence = w.Wafer_Sequence) dc,
        (select checksum_agg(binary_checksum(*)) from BIN_SUMMARY b where b.Wafer_Sequence = w.Wafer_Sequence) bc
      from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
      where l.Lot_ID in (${lots}) and l.Program_Name = ${lit(program)} and l.Facility_ID = ${lit(DATA.facility)} and l.Part_Type = ${lit(DATA.device)}
        and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1) and w.IsActive = 1
        and isnull(try_cast(w.Wafer_ID as int), 0) not between 51 and 99
      order by w.Wafer_Sequence`,
    ).map((r) => ({ seq: num(r.seq), program, waferRow: String(r.waferRow), dieCount: num(r.n), dieChecksum: num(r.dc), binSummaryChecksum: num(r.bc) }));
  });
}

const log = createLogger('SourceBaseline');
const FILE = path.join(PROJECT_ROOT, 'reports', 'source-baseline.json');
const DIFF_FILE = path.join(PROJECT_ROOT, 'reports', 'source-baseline-diff.json');

export function captureSourceBaseline(): void {
  const snaps = fingerprints();
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ capturedAt: new Date().toISOString(), snapshots: snaps }, null, 2));
  fs.rmSync(DIFF_FILE, { force: true });
  log.info(`source baseline: ${snaps.length} original wafer(s) fingerprinted before the setup reset`);
}

/** Returns the violations (empty = every source wafer unchanged) and writes them to reports/source-baseline-diff.json. */
export function verifySourceBaseline(): string[] {
  if (!fs.existsSync(FILE)) return ['source baseline missing: reports/source-baseline.json was not written by globalSetup'];
  const { snapshots } = JSON.parse(fs.readFileSync(FILE, 'utf8')) as { snapshots: Fingerprint[] };
  const now = new Map(fingerprints().map((f) => [f.seq, f]));
  const violations: string[] = snapshots.length ? [] : ['source baseline is empty: no original wafer was fingerprinted'];
  for (const b of snapshots) {
    const n = now.get(b.seq);
    if (!n) {
      violations.push(`source ${b.seq} (${b.program}): no longer an active original wafer`);
      continue;
    }
    if (n.waferRow !== b.waferRow) violations.push(`source ${b.seq} (${b.program}): WAFER row changed`);
    if (n.dieCount !== b.dieCount || n.dieChecksum !== b.dieChecksum) violations.push(`source ${b.seq} (${b.program}): die rows changed`);
    if (n.binSummaryChecksum !== b.binSummaryChecksum) violations.push(`source ${b.seq} (${b.program}): BIN_SUMMARY changed`);
  }
  fs.writeFileSync(DIFF_FILE, JSON.stringify({ checkedAt: new Date().toISOString(), wafers: snapshots.length, violations }, null, 2));
  log.info(`source baseline: ${snapshots.length} wafer(s) checked, ${violations.length} violation(s)`);
  return violations;
}
