/**
 * Canonical filesystem paths, resolved once from this project's root
 * (web-modules/gdbn/ — independent of the outer yieldWerx-probe-lab repo root).
 *
 * Same rationale as the practice framework's src/core/paths.ts: every path the
 * project touches is defined here as an absolute path so nothing else does its
 * own __dirname arithmetic.
 */

import path from 'node:path';

/** This project's root (src/core/ is two levels down). */
export const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

/** Per-role storage states written by auth setup. */
export const AUTH_DIR = path.join(PROJECT_ROOT, '.auth');

/** Environment config JSON files. */
export const ENV_CONFIG_DIR = path.join(PROJECT_ROOT, 'config', 'environments');

/**
 * Absolute path of the storage-state file for one authenticated role.
 *
 * @param role - Role name (e.g. "qa", "admin").
 * @returns Absolute path like `<project>/.auth/qa.json`.
 */
export function authStatePath(role: string): string {
  return path.join(AUTH_DIR, `${role}.json`);
}
