#!/usr/bin/env node
// Non-destructive PAT regression run: only the scenarios that create no wafers
// (rule / zone / policy create-edit-copy-delete, validation messages, Manual PAT
// without save, automation dialogs up to Cancel, automation-entry deletion).
// Sets SKIP_WAFER_CLEAR=1 (no desktop wafer clearing) and PAT_NO_WAFER_WRITES=1
// (every wafer-writing step refuses to run). Extra arguments go to Playwright.
// Usage: npm run pat:safe [-- --grep @TC-PAT-REG-012]
import { spawnSync } from 'node:child_process';

export const SAFE_TCS = [
  '001', '002', '003', '004', '005', '006', '008', '009', '010', '011',
  '012', '013', '014', '015', '016', '017', '018', '019', '020', '021', '022',
  '024', '025', '027', '029', '030', '031', '032', '048', '049', '050', '051', '052',
];

const extra = process.argv.slice(2);
const hasGrep = extra.some((a) => a === '--grep' || a.startsWith('--grep='));
const args = ['node_modules/@playwright/test/cli.js', 'test', '--project=chromium', ...(hasGrep ? [] : ['--grep', SAFE_TCS.map((t) => `@TC-PAT-REG-${t}\\b`).join('|')]), ...extra];
const env = { ...process.env, SKIP_WAFER_CLEAR: '1', PAT_NO_WAFER_WRITES: '1' };
const r = spawnSync(process.execPath, args, { stdio: 'inherit', env });
process.exit(r.status ?? 1);
