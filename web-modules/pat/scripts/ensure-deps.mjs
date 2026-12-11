/**
 * Make a missing or stale dependency tree fix itself instead of stopping
 * whoever just typed `npm run swm:regression` on a machine that has never
 * run `npm install` here — the single command this project promises anyone
 * can run is worth nothing if the very first thing it does is fail with
 * `sh: playwright: command not found`.
 *
 * Adapted from the outer yieldWerx-probe-lab repo's own
 * `scripts/ensure-deps.mjs` (same reasoning, same approach), trimmed to one
 * package instead of two: this project is fully independent and only ever
 * installs itself.
 *
 * NOTHING MAY BE IMPORTED HERE BUT `node:` BUILTINS. The whole point is to
 * run when the dependency tree is absent, so a single import of a package
 * would reintroduce the failure it exists to remove. That is also why this
 * is `.mjs` run by `node` and not `.ts` run by `tsx` — tsx is exactly the
 * kind of thing that goes missing.
 *
 * Usage:
 *   node scripts/ensure-deps.mjs          # install if needed
 *   node scripts/ensure-deps.mjs --check  # report only, install nothing
 *
 * Silent when the tree is already healthy, because it runs ahead of every
 * test-running npm script here and a guard that narrates every healthy run
 * is noise people learn to scroll past.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODULES_DIR = path.join(PROJECT_ROOT, 'node_modules');

function say(message) {
  console.log(`swm: ${message}`);
}

/**
 * Why this tree needs installing, or null when it does not.
 *
 * The test is the one that actually answers "will the next command run": is
 * every package this project declares present on disk. Deliberately NOT a
 * hash of package-lock.json — npm rewrites that file on some platforms, so a
 * lockfile-hash stamp never settles and dirties git on every run.
 *
 * `node_modules/.package-lock.json` is npm's own record of what it laid
 * down; its absence beside a present `node_modules` means an interrupted
 * install.
 */
function reasonToInstall() {
  if (!fs.existsSync(MODULES_DIR)) return 'dependencies are not installed';
  if (!fs.existsSync(path.join(MODULES_DIR, '.package-lock.json'))) {
    return 'the dependency tree looks incomplete';
  }

  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
  const declared = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
  /* A scoped name is two path segments, so split rather than use the raw name. */
  const absent = declared.filter((name) => !fs.existsSync(path.join(MODULES_DIR, ...name.split('/'))));
  if (absent.length === 0) return null;

  const shown = absent.slice(0, 3).join(', ');
  return absent.length <= 3
    ? `${shown} ${absent.length === 1 ? 'is' : 'are'} declared but not installed`
    : `${absent.length} declared packages are missing (${shown}, …)`;
}

/**
 * `--include=dev` is load-bearing, not decoration: without it this install
 * inherits `--omit=dev` or `NODE_ENV=production` from whatever invoked it
 * and quietly reproduces the exact failure being repaired (every real
 * dependency this project needs at test time — Playwright, playwright-bdd,
 * typescript — is a devDependency).
 */
function install() {
  /*
   * Run through a shell, as one string: Windows needs it (npm there is a
   * .cmd, and spawning one without `shell: true` throws EINVAL since the
   * CVE-2024-27980 fix), and one fixed literal string avoids the DEP0190
   * warning that passing an args array alongside `shell: true` prints.
   */
  const command = 'npm install --include=dev --no-audit --no-fund';
  const result = spawnSync(command, { cwd: PROJECT_ROOT, stdio: 'inherit', env: process.env, shell: true });
  if (result.error) {
    say(`could not run npm: ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    say(`npm install failed (exit ${result.status}). Run it yourself to see why: ${command}`);
    return false;
  }
  return true;
}

const checkOnly = process.argv.includes('--check');
const reason = reasonToInstall();

if (reason === null) {
  process.exit(0);
}

if (checkOnly) {
  say(reason);
  process.exit(1);
}

say(`${reason} — installing now, this runs once.`);
process.exit(install() ? 0 : 1);
