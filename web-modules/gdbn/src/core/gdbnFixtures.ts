import { lit, query } from './db';

/**
 * The suite's own fixture vocabulary. Every record this suite creates, edits or
 * deletes is named with SUITE_PREFIX — the global reset deletes exactly the
 * active records whose names start with it (filters, rules, policies and the
 * Automate Business Rules built on those policies) and nothing else.
 */
export const SUITE_PREFIX = 'GDBN-REG-';

export const isSuiteName = (name: string): boolean => name.startsWith(SUITE_PREFIX);

/** CUSTOMER X data that exists on build 4.2.27.22021 (README "Test data and fixtures"). */
export const DATA = {
  facility: 'CUSTOMER X',
  workCenter: 'WAFER SORT',
  device: '4670',
  prebake: 'PREBAKE',
  postbake: 'POSTBAKE',
  lots: ['73631', '73632'],
  wafersPerLot: 10,
} as const;

/** Probing_Sequence values written by the web modules (user-confirmed). */
export const PS = { P: -2, G: -3, Z: -4, MG: -6, MZ: -7 } as const;

/**
 * The bins the suite's rules write. GDBN and GDBN-Z use different bins so a die's
 * origin is visible from its bin (QA owner, 2026-11-24): GDBN Hard 111 / Soft 112,
 * GDBN-Z Hard 113 / Soft 114.
 */
export const GDBN_BIN = 111;
export const GDBN_SOFT_BIN = 112;
export const GDBNZ_BIN = 113;
export const GDBNZ_SOFT_BIN = 114;

/** Proven rule values (04-gdbn-rule-creation.feature description). */
export const TP_RULE_DEFAULTS = {
  facility: DATA.facility,
  workCenter: DATA.workCenter,
  device: DATA.device,
  testProgram: DATA.prebake,
  binType: 'Hard Bin',
  deviceLevel: false,
  filterOption: 'Gross',
  grossFilter: 'Gross(3x3)',
  repeaterFilter: '',
  selectBins: 'Bin(s) to Pass: All Pass Bins',
  grossThreshold: '0.3',
  repeaterThreshold: '0.7',
  gdbnBin: 'HB 111 / SB 112 / Fail',
  enableGdbnz: true,
  gdbnzThreshold: '0.5',
  // Not a fixed number: resolved per rule to the count of source wafers GDBN runs on (QA owner, 2026-11-24).
  gdbnzTrigger: 'Minimum Wafer to Run GDBN-Z: source wafers',
  gdbnzBin: 'HB 113 / SB 114 / Fail',
  binsToDetect: '',
  binsToSkip: '',
} as const;

export type RuleSpec = {
  -readonly [K in keyof typeof TP_RULE_DEFAULTS]: (typeof TP_RULE_DEFAULTS)[K] extends boolean ? boolean : string;
} & { name: string; description?: string };

/** Parses "HB 111 / SB 111 / Fail". */
export function parseBinDetails(text: string): { hb: string; sb: string; flag: string } {
  const m = text.match(/HB\s*(\d+)\s*\/\s*SB\s*(\d+)\s*\/\s*(Pass|Fail)/i);
  if (!m) throw new Error(`Bin details "${text}" must look like "HB 111 / SB 111 / Fail"`);
  return { hb: m[1] as string, sb: m[2] as string, flag: (m[3] as string)[0]?.toUpperCase() + (m[3] as string).slice(1).toLowerCase() };
}

/** Parses "Minimum Wafer to Run GDBN-Z: 1", "... : source wafers" (unresolved, see resolveTrigger) or "LOT Completion". */
export function parseTrigger(text: string): { lotCompletion: boolean; minWafers: string } {
  if (/LOT Completion/i.test(text)) return { lotCompletion: true, minWafers: '' };
  const m = text.match(/Minimum Wafers? to Run GDBN-Z\s*:\s*(\d+|source wafers)/i);
  if (!m) throw new Error(`GDBN-Z trigger "${text}" is neither "LOT Completion" nor "Minimum Wafer to Run GDBN-Z: N"`);
  return { lotCompletion: false, minWafers: m[1] as string };
}

/**
 * The name the app stores and shows for a filter. Suite cases name filters
 * exactly as stored ("GDBN-REG-Filter-Gross(3 * 3)" — the app appends the
 * matrix size); only the environment filter written "Gross(3x3)" needs mapping
 * to "Gross(3 * 3)".
 */
export function appFilterName(name: string): string {
  const m = name.match(/^(Gross|Repeater)\((\d)x(\d)\)$/);
  return m ? `${m[1]}(${m[2]} * ${m[3]})` : name;
}

export const splitList = (text: string): string[] =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/** GDBN_Filters.ID of the active filter a case name refers to (see appFilterName). */
export function filterIdByName(name: string): number {
  const stored = appFilterName(name);
  const r = query(`select ID from GDBN_Filters where IsActive = 1 and Name = ${lit(stored)}`);
  if (r.length !== 1) throw new Error(`Expected one active GDBN_Filters row for "${name}" (stored as "${stored}"), found ${r.length}`);
  return Number(r[0]?.ID);
}
