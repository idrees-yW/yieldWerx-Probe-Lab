import { execFileSync } from 'node:child_process';
import os from 'node:os';

/**
 * The person logged in to the Windows system the application is used on, read at run time. QA owner rule
 * (2026-12-07): e-mail notification is optional; when a case uses it, Owner Name / Owner Email (and any e-mail address
 * field) carry this current system user, never a hardcoded name or address. The app login (role "qa") is a shared
 * account, so its YP_USERS row is not the current user.
 *
 *   name  = OWNER_NAME, else the Windows account's display name without its "[ Company ]" tag
 *           ("Muhammad Idrees [ YieldWerx ]" -> "Muhammad Idrees"), else git config user.name
 *   email = OWNER_EMAIL, else <Windows login name>@<OWNER_MAIL_DOMAIN, default yieldwerx.com>
 *           (the Windows UPN is a domain login, not a mailbox), else git config user.email
 */
export interface CurrentUser {
  name: string;
  email: string;
}

let cached: CurrentUser | undefined;

function run(cmd: string, args: string[]): string {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', windowsHide: true }).trim();
  } catch {
    return '';
  }
}

function windowsDisplayName(): string {
  if (process.platform !== 'win32') return '';
  const raw = run('powershell', [
    '-NoProfile',
    '-Command',
    'Add-Type -AssemblyName System.DirectoryServices.AccountManagement; [System.DirectoryServices.AccountManagement.UserPrincipal]::Current.DisplayName',
  ]);
  return raw.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
}

export function currentUser(): CurrentUser {
  if (cached) return cached;
  const login = os.userInfo().username.trim();
  const domain = (process.env.OWNER_MAIL_DOMAIN ?? 'yieldwerx.com').trim();
  const name = (process.env.OWNER_NAME ?? '').trim() || windowsDisplayName() || run('git', ['config', 'user.name']);
  const email = (process.env.OWNER_EMAIL ?? '').trim() || (login ? `${login}@${domain}` : '') || run('git', ['config', 'user.email']);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error('Current system user unknown: set OWNER_NAME / OWNER_EMAIL before running a case that uses e-mail notification.');
  }
  cached = { name, email };
  return cached;
}
