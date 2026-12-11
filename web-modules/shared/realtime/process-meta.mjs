// Resolves a data file's metadata exactly as a yieldWerx Upload Process does, from the process's own
// "Pick Parameters From" settings (QA owner 2026-12-04: nothing is hardcoded - a field comes from the file contents,
// or is a Constant set on the process, and the loader builds the metadata from those settings).
// Also follows a lot's existing wafer id format when a re-upload needs a new wafer id.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lastLine = (s) => s.trim().split(/\r?\n/).pop();

/** Read-only DB call through db-realtime.ps1 (one JSON line). */
export function db(action, params = {}) {
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(here, 'db-realtime.ps1'), '-action', action];
  for (const [k, v] of Object.entries(params)) args.push(`-${k}`, String(v));
  return JSON.parse(lastLine(execFileSync('powershell', args, { encoding: 'utf8' })));
}

/** The process's metadata settings (no credential column is read). */
export const processConfig = (name) => db('process', { name });

/** STDF metadata of a file (stdf-meta.mjs): { fields: { 'MIR.LOT_ID': ..., 'WIR.WAFER_ID': ... }, wafers: [...] } */
export const fileMeta = (file) => JSON.parse(lastLine(execFileSync(process.execPath, [path.join(here, 'stdf-meta.mjs'), file], { encoding: 'utf8' })));

export const FIELDS = ['Facility', 'TestFacility', 'WorkCenter', 'DeviceType', 'ProgramName', 'LotId', 'WaferID'];

/**
 * Each field's value as the loader will set it: { value, source, from }. value null = the file has no value and the
 * loader auto-generates it (its "Auto Generate if value is null" box), so it cannot be predicted here.
 * Sources not implemented yet are refused rather than guessed.
 */
export function resolve(cfg, meta, fileName) {
  const out = {};
  for (const f of FIELDS) {
    const source = cfg[f];
    let value;
    let from;
    if (source == null || source === '') {
      value = null;
      from = 'not set';
    } else if (/^constant$/i.test(source)) {
      value = cfg[`${f}Expression`];
      from = `Constant "${value}"`;
    } else if (/^file contents$/i.test(source)) {
      const field = cfg[`${f}FieldName`];
      if (!(field in meta.fields)) throw new Error(`${f}: field ${field} is not read from STDF yet (stdf-meta.mjs)`);
      value = meta.fields[field];
      from = `File Contents ${field}`;
    } else if (/^file ?name$/i.test(source)) {
      value = fileName;
      from = 'File Name';
    } else {
      throw new Error(`${f}: source "${source}" is not supported yet - refusing to guess the metadata`);
    }
    if (cfg[`${f}SkipCharacters`]) throw new Error(`${f}: SkipCharacters "${cfg[`${f}SkipCharacters`]}" is not supported yet`);
    const rx = cfg[`${f}RegExpression`];
    if (rx && value != null) {
      const m = String(value).match(new RegExp(rx));
      if (!m) throw new Error(`${f}: Pattern REGEX ${rx} does not match "${value}"`);
      value = m[1] ?? m[0];
      from += ` + REGEX ${rx}`;
    }
    out[f] = { value: value === '' ? null : value, source, from };
  }
  return out;
}

const sha256 = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/**
 * Was this exact file loaded before (and is still loaded)? Looks in the loaded-file history (FilesHistory) for rows of
 * the same size (any name - a renamed copy counts) or the same name, with status Success. A row whose stored copy is
 * still on disk is confirmed or ruled out by content (SHA-256); a same-name, same-size row whose copy is gone counts
 * as loaded before (cannot be ruled out). FilesHistory rows disappear when their wafers are deleted, so this answers
 * "is a file with this content currently loaded".
 * Returns { loaded: boolean, matches: [{ FileID, FileName, ProcessNumber, UploadedDate, by }] }.
 */
export function loadedBefore(file) {
  const bytes = fs.statSync(file).size;
  const mb = (bytes / 1048576).toFixed(6);
  const name = path.basename(file);
  const rows = db('history', { name, wafer: mb });
  const mine = sha256(file);
  const matches = [];
  for (const r of rows) {
    if (!/success/i.test(r.FileStatus ?? '')) continue;
    const sameSize = Math.abs(Number(r.FileSize) - Number(mb)) < 0.0000015;
    if (!sameSize) continue; // a different size is a different file
    const stored = [r.FileMovedToLocation, r.FileLocation].find((p) => p && fs.existsSync(p) && fs.statSync(p).isFile());
    if (stored) {
      if (sha256(stored) === mine) matches.push({ ...pick(r), by: `identical content (${stored})` });
    } else if (r.FileName === name || r.FileName.startsWith(name.replace(/\.std$/i, '_'))) {
      matches.push({ ...pick(r), by: 'same name and size (stored copy no longer on disk)' });
    }
  }
  return { loaded: matches.length > 0, matches };
}
const pick = (r) => ({ FileID: r.FileID, FileName: r.FileName, ProcessNumber: r.ProcessNumber, UploadedDate: r.UploadedDate });

/** The lot key used to look wafers up in the DB (facility / device / test program / lot). */
export function lotKey(r) {
  const missing = ['Facility', 'DeviceType', 'ProgramName', 'LotId'].filter((f) => r[f].value == null);
  if (missing.length) throw new Error(`cannot locate the lot: ${missing.join(', ')} would be auto-generated by the loader`);
  return { facility: r.Facility.value, device: r.DeviceType.value, tp: r.ProgramName.value, lot: r.LotId.value };
}

/** Wafer id format of a lot: all numeric (1, 2, 3 ...), or one common prefix + number (W01, W02 ...). */
export function waferFormat(existing) {
  if (!existing.length) return null;
  if (existing.every((w) => /^\d+$/.test(w))) {
    const widths = new Set(existing.map((w) => w.length));
    return { kind: 'numeric', prefix: '', pad: widths.size === 1 && existing.some((w) => w.startsWith('0')) ? [...widths][0] : 0 };
  }
  const parts = existing.map((w) => w.match(/^(.*?)(\d+)$/));
  if (parts.every(Boolean) && new Set(parts.map((m) => m[1])).size === 1) {
    const widths = new Set(parts.map((m) => m[2].length));
    return { kind: 'prefixed', prefix: parts[0][1], pad: widths.size === 1 ? [...widths][0] : 0 };
  }
  return { kind: 'mixed' };
}

export const fitsFormat = (fmt, id) =>
  fmt == null || (fmt.kind === 'numeric' && /^\d+$/.test(id)) || (fmt.kind === 'prefixed' && new RegExp(`^${fmt.prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d+$`).test(id));

/** Next unused wafer id in the lot's own format (max + 1). */
export function nextWaferId(existing) {
  const fmt = waferFormat(existing);
  if (!fmt) throw new Error('the lot has no wafers yet - give the new wafer id explicitly (--new-wafer)');
  if (fmt.kind === 'mixed') throw new Error(`the lot's wafer ids have no single format (${existing.slice(0, 8).join(', ')}) - give --new-wafer explicitly`);
  const nums = existing.map((w) => Number(w.slice(fmt.prefix.length)));
  const n = Math.max(...nums) + 1;
  return fmt.prefix + String(n).padStart(fmt.pad, '0');
}
