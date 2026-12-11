/**
 * Small helpers shared by the PAT step files (no step definitions here).
 */
import { test } from './fixtures';

/** All double-quoted values in a step fragment, in order: `"a", "b" and "c"` -> [a, b, c]. */
export function quoted(text: string): string[] {
  return [...text.matchAll(/"([^"]*)"/g)].map((m) => m[1] as string);
}

export function need<T>(state: Map<string, unknown>, key: string): T {
  if (!state.has(key)) throw new Error(`Scenario state "${key}" was not recorded by an earlier step`);
  return state.get(key) as T;
}

/** Records a deviation or observation on the running test (shown in the HTML report). */
export function note(type: string, description: string): void {
  test.info().annotations.push({ type, description });
}

export const toNumber = (s: string): number => Number(String(s).replace(/[^0-9.eE+-]/g, ''));

/** "checked" / "unchecked" from the cases. */
export function checkedFlag(word: string): boolean {
  const w = word.trim().toLowerCase();
  if (w === 'checked') return true;
  if (w === 'unchecked') return false;
  throw new Error(`Expected "checked" or "unchecked", got "${word}"`);
}

/** Case-insensitive option match (cases write "Lognormal", the app "LogNormal"). */
export function matchOption(options: readonly string[], wanted: string): string {
  const hit = options.find((o) => o.trim().toLowerCase() === wanted.trim().toLowerCase());
  if (!hit) throw new Error(`No option "${wanted}" among [${options.join(', ')}]`);
  return hit;
}

export const todayMMDDYY = (): string => {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}/${p(d.getDate())}/${String(d.getFullYear()).slice(2)}`;
};

/** Splits "Deleted ...: a, b ... Not deleted ...: c" into its deleted and not-deleted parts. */
export function splitDeletedInfo(info: string): [string, string] {
  const i = info.search(/not\s+(been\s+)?deleted|could\s*not|can ?not|cannot|unable|in use|is used|attached/i);
  return i < 0 ? [info, ''] : [info.slice(0, i), info.slice(i)];
}
