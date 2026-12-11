/**
 * SPC suite setup / teardown. Login once (session reused by every scenario). Cleanup deletes ONLY the SpcTemplate rows
 * this suite created (ids recorded in reports/spc-templates.json by the desktop driver), through scripts/spc-reset.ps1.
 * SPC_KEEP=1 keeps them (the real-time stage runs after the historical stage on the same templates).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';

import { LoginPage } from '../pages/LoginPage';
import { credentialsFor, loadConfig } from './config';
import { dbTarget, query } from './db';
import { createLogger } from './logger';
import { AUTH_DIR, PROJECT_ROOT, authStatePath } from './paths';

const log = createLogger('SpcSuite');
export const TEMPLATES_FILE = path.join(PROJECT_ROOT, 'reports', 'spc-templates.json');

export function suiteTemplateIds(): number[] {
  if (!fs.existsSync(TEMPLATES_FILE)) return [];
  const list = JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf8')) as { id: number; all?: number[] }[];
  return [...new Set(list.flatMap((t) => [t.id, ...(t.all ?? [])]))].filter((n) => Number.isInteger(n));
}
/** SPC tables of the suite's templates (snapshot before / after cleanup, as for SBL/SYL) */
export function tableSnapshot(ids = suiteTemplateIds()): Record<string, number> {
  const inIds = ids.length ? ids.join(',') : '-1';
  const one = (sql: string): number => Number(query(sql)[0]?.n ?? 0);
  return {
    SpcTemplate: one(`select count(*) n from SpcTemplate where Id in (${inIds})`),
    SpcTemplateControlLimit: one(`select count(*) n from SpcTemplateControlLimit where SpcTemplateId in (${inIds})`),
    SpcTemplateResult: one(`select count(*) n from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId where c.SpcTemplateId in (${inIds})`),
    SpcTemplateResultSummary: one(`select count(*) n from SpcTemplateResultSummary where SpcTemplateId in (${inIds})`),
  };
}
export function deleteSuiteTemplates(label: string): void {
  const ids = suiteTemplateIds();
  const before = tableSnapshot(ids);
  const { server, database } = dbTarget();
  const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROJECT_ROOT, 'scripts', 'spc-reset.ps1'), '-server', server, '-database', database, '-ids', ids.join(',') || '0'], { encoding: 'utf8' }).trim();
  log.info(`[${label}] deleted ${out}; tables before ${JSON.stringify(before)}`);
  fs.appendFileSync(path.join(PROJECT_ROOT, 'reports', 'tables.log'), `${new Date().toISOString()} ${label} before ${JSON.stringify(before)} after ${JSON.stringify(tableSnapshot(ids))}\n`);
  if (fs.existsSync(TEMPLATES_FILE)) fs.renameSync(TEMPLATES_FILE, path.join(PROJECT_ROOT, 'reports', `spc-templates-deleted-${Date.now()}.json`));
}
export async function login(): Promise<void> {
  const config = loadConfig();
  const browser = await chromium.launch({ headless: false, args: ['--start-maximized'] });
  try {
    const context = await browser.newContext({ viewport: null, baseURL: config.baseUrl });
    const p = await context.newPage();
    p.on('dialog', (d) => void d.accept().catch(() => undefined));
    await new LoginPage(p).signIn(credentialsFor(config, 'qa'));
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    await context.storageState({ path: authStatePath('qa') });
    const version = ((await p.getByText(/^\s*Version \d+\.\d+/).first().textContent().catch(() => '')) ?? '').trim();
    log.info(`application build: ${version || 'not found'}`);
    fs.mkdirSync(path.join(PROJECT_ROOT, 'reports'), { recursive: true });
    if (version) fs.writeFileSync(path.join(PROJECT_ROOT, 'reports', 'build.txt'), `${version}\n`);
  } finally {
    await browser.close();
  }
}
