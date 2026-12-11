/**
 * The PAT regression suite's ownership boundary. Every rule, policy, radial
 * zone and automation this suite creates, edits or deletes is named with
 * SUITE_PREFIX; nothing else in the shared environment may be touched. Every
 * mutating page-object action calls assertSuiteName() first so a wrong name
 * fails loudly instead of editing someone else's record.
 */
export const SUITE_PREFIX = 'PAT-REG-';

export function isSuiteName(name: string): boolean {
  return name.startsWith(SUITE_PREFIX);
}

export function assertSuiteName(name: string, what = 'item'): void {
  if (!isSuiteName(name)) {
    throw new Error(`Refusing to touch ${what} "${name}": only ${SUITE_PREFIX}* items belong to this suite`);
  }
}

/** Data the cases name (build 4.2.27.22021, CUSTOMER X / WAFER SORT / 4670). */
export const DATA = {
  workCenter: 'WAFER SORT',
  device: '4670',
  testProgram: 'PREBAKE',
  lots: ['73631', '73632'] as const,
  /** "800.1 Contact_Test tdat_clk 49" — die column T1 in prebake_001. */
  parameter: { label: '800.1 Contact_Test tdat_clk 49', testNumber: 800.1, testName: 'Contact_Test tdat_clk 49', column: 'T1' },
} as const;

/** Lookups table ids the PAT tables store (independent of the UI). */
export const LOOKUP = {
  flag: { Fail: 75, Pass: 76 },
  limitToApply: { 'Both (Lower & Upper) PAT Limits': 79, 'Lower PAT Limit': 80, 'Upper PAT Limit': 81 },
} as const;

/** Probing_Sequence values of generated (web) wafers. -1 is a merged source, never generated. */
export const GENERATED_PROBING_SEQUENCES = [-2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -13] as const;
export const P_WAFER_PS = -2;
export const MP_WAFER_PS = -5;
