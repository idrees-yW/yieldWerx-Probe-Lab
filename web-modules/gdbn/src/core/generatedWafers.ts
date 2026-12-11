/**
 * Full verification of a generated wafer plus the bookkeeping the QA owner
 * requires (2026-11-17): source unchanged, table footprint matrix, and a log
 * of generated wafer identifiers for the later desktop verification
 * (reports/generated-wafers.json).
 */
import fs from 'node:fs';
import path from 'node:path';

import { predictGdbnDies } from './gdbnPrediction';
import { PROJECT_ROOT } from './paths';
import { gdbnInvariants, snapshotsDiff, wafer, waferFootprint, type FootprintRow, type WaferSnapshot } from './oracle';

export const GENERATED_LOG = path.join(PROJECT_ROOT, 'reports', 'generated-wafers.json');

export interface GeneratedWaferRecord {
  scenario: string;
  kind: string;
  waferSequence: number;
  probingSequence: number;
  lotId: string;
  waferId: string;
  sourceWaferSequence: number;
  policy: string | null;
  recordedAt: string;
}

export function recordGeneratedWafer(rec: Omit<GeneratedWaferRecord, 'recordedAt'>): void {
  fs.mkdirSync(path.dirname(GENERATED_LOG), { recursive: true });
  const all: GeneratedWaferRecord[] = fs.existsSync(GENERATED_LOG) ? (JSON.parse(fs.readFileSync(GENERATED_LOG, 'utf8')) as GeneratedWaferRecord[]) : [];
  all.push({ ...rec, recordedAt: new Date().toISOString() });
  fs.writeFileSync(GENERATED_LOG, JSON.stringify(all, null, 1));
}

export interface FullVerification {
  violations: string[];
  footprint: FootprintRow[];
}

/**
 * Invariants + source snapshot diff + footprint for one generated wafer.
 * Violations are blockers (pass / fail dies, yield, counts, bins, source
 * changed); footprint rows marked "NOT VERIFIED" are reported, not failed.
 */
export function verifyGeneratedWafer(args: {
  scenario: string;
  kind: 'G' | 'Z' | 'MG' | 'MZ';
  newSeq: number;
  srcSeq: number;
  expectedPs: number;
  policy?: string;
  sourceSnapshots?: WaferSnapshot[];
  /** Dies the scenario changed on purpose (Down Grade / Scrap Die), allowed on top of the GDBN prediction. */
  extraChanged?: string[];
}): FullVerification {
  const ruleKind = args.kind === 'Z' || args.kind === 'MZ' ? 'GDBNZ' : 'GDBN';
  const inv = gdbnInvariants(args.newSeq, args.srcSeq, args.expectedPs, { policy: args.policy, kind: ruleKind, allowFailRebin: args.extraChanged });
  const violations = [...inv.violations];
  violations.push(...snapshotsDiff(args.sourceSnapshots ?? []));
  // which dies: every changed die must be one the SFM oracle predicts (G / MG); GDBN-Z stacking is not yet wired (open point: stack membership)
  if (args.policy && (args.kind === 'G' || args.kind === 'MG')) {
    const pred = predictGdbnDies(args.policy, args.srcSeq);
    if (!pred) violations.push('no rule found for the which-die prediction');
    else {
      const allowed = new Set([...pred.gdbnDies, ...(args.extraChanged ?? [])]);
      // Re-binned dies = pass dies plus, for a Specific Bin/s rule, the fail dies of those bins (QA owner, 2026-11-24).
      const rebinned = [...inv.changed, ...inv.changedSpecificBin];
      const unexpected = rebinned.filter((k) => !allowed.has(k));
      const missing = [...pred.gdbnDies].filter((k) => !rebinned.includes(k));
      if (unexpected.length) violations.push(`oracle: ${unexpected.length} die(s) re-binned that the SFM oracle does not flag (gross ${pred.selectedGross.toFixed(7)}): ${unexpected.slice(0, 20).join(' ')}`);
      if (missing.length) violations.push(`oracle: ${missing.length} die(s) the SFM oracle flags were not re-binned: ${missing.slice(0, 20).join(' ')}`);
    }
  }
  const nw = wafer(args.newSeq);
  const footprint = waferFootprint(args.newSeq, args.srcSeq, nw.program);
  recordGeneratedWafer({
    scenario: args.scenario,
    kind: args.kind,
    waferSequence: nw.seq,
    probingSequence: nw.ps,
    lotId: nw.lotId,
    waferId: nw.waferId,
    sourceWaferSequence: args.srcSeq,
    policy: nw.policy,
  });
  return { violations: violations.map((v) => `${args.kind} ${args.newSeq} vs ${args.srcSeq}: ${v}`), footprint };
}
