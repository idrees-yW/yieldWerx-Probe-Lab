/**
 * Suite reset (setup and teardown). QA owner rule 2026-11-26: clean up by deleting ONLY from SpcTemplate and
 * SBYL_Rules, and only this suite's rules (SBLSYL-REG-*). The other SBL/SYL tables (SBYL_Rules_HoldData,
 * SBYLRuleWithLimit, SpcTemplate_Log, SpcTemplateControlLimit, SpcTemplateResult, SpcTemplateResultSummary) are left
 * as they are. Setup also logs in once and saves the session every scenario reuses.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

import { LoginPage } from '../pages/LoginPage';
import { credentialsFor, loadConfig } from './config';
import { execFileSync } from 'node:child_process';

import { dbTarget, query } from './db';
import { createLogger } from './logger';
import { AUTH_DIR, PROJECT_ROOT, authStatePath } from './paths';

const log = createLogger('SuiteReset');
export const SUITE_LIKE = `'SBLSYL-REG-%'`;

/** the 8 SBL/SYL tables the QA owner asked to check every time (row counts of this suite's rules) */
export function tableSnapshot(): Record<string, number> {
  const rules = `(select ID from SBYL_Rules where Rule_Name like ${SUITE_LIKE})`;
  const tpl = `(select Id from SpcTemplate where SBLSYLRuleId in ${rules})`;
  const one = (sql: string): number => Number(query(sql)[0]?.n ?? 0);
  return {
    SBYL_Rules: one(`select count(*) n from SBYL_Rules where Rule_Name like ${SUITE_LIKE}`),
    SpcTemplate: one(`select count(*) n from SpcTemplate where SBLSYLRuleId in ${rules}`),
    SBYL_Rules_HoldData: one(`select count(*) n from SBYL_Rules_HoldData`),
    SBYLRuleWithLimit: one(`select count(*) n from SBYLRuleWithLimit`),
    SpcTemplate_Log: one(`select count(*) n from SpcTemplate_Log`),
    SpcTemplateControlLimit: one(`select count(*) n from SpcTemplateControlLimit where SpcTemplateId in ${tpl}`),
    SpcTemplateResult: one(`select count(*) n from SpcTemplateResult r join SpcTemplateControlLimit l on l.Id = r.SpcTemplateControlLimitId where l.SpcTemplateId in ${tpl}`),
    SpcTemplateResultSummary: one(`select count(*) n from SpcTemplateResultSummary where SpcTemplateId in ${tpl}`),
  };
}

export function deleteSuiteRules(label: string): void {
  const before = tableSnapshot();
  // the read path (scripts/db-query.ps1) refuses writes; the two fixed deletes live in scripts/sblsyl-reset.ps1
  const { server, database } = dbTarget();
  const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROJECT_ROOT, 'scripts', 'sblsyl-reset.ps1'), '-server', server, '-database', database], { encoding: 'utf8' }).trim();
  log.info(`[${label}] deleted ${out}; tables before ${JSON.stringify(before)}`);
  fs.mkdirSync(path.join(PROJECT_ROOT, 'reports'), { recursive: true });
  fs.appendFileSync(path.join(PROJECT_ROOT, 'reports', 'tables.log'), `${new Date().toISOString()} ${label} before ${JSON.stringify(before)} after ${JSON.stringify(tableSnapshot())}\n`);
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
