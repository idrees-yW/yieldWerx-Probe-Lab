/**
 * Lightweight structured logger (zero dependencies) — copied verbatim from
 * the practice framework's src/core/logger.ts so this independent project
 * carries the same log shape without depending on that repo's code.
 *
 * - JSON lines when LOG_FORMAT=json (CI), human-readable otherwise.
 * - Level-filtered via LOG_LEVEL (debug|info|warn|error, default info).
 * - `child()` creates nested contexts: "SwmPage:sync".
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const isJson = process.env.LOG_FORMAT === 'json';
const configuredLevel = (process.env.LOG_LEVEL ?? 'info').toLowerCase() as LogLevel;

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

function shouldLog(msgLevel: LogLevel): boolean {
  return (LEVELS[msgLevel] ?? 1) >= (LEVELS[configuredLevel] ?? 1);
}

function format(
  lvl: LogLevel,
  context: string,
  message: string,
  meta?: Record<string, unknown>,
): string {
  const ts = new Date().toISOString();
  if (isJson) {
    return JSON.stringify({ ts, level: lvl, context, message, ...meta });
  }
  const prefix = `[${ts}] [${lvl.toUpperCase().padEnd(5)}] [${context}]`;
  const metaStr = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${prefix} ${message}${metaStr}`;
}

export interface Logger {
  debug: (msg: string, meta?: Record<string, unknown>) => void;
  info: (msg: string, meta?: Record<string, unknown>) => void;
  warn: (msg: string, meta?: Record<string, unknown>) => void;
  error: (msg: string, meta?: Record<string, unknown>) => void;
  child: (subContext: string) => Logger;
}

/**
 * Create a named logger. Routing: `error` → console.error, `warn` →
 * console.warn, everything else → raw stdout.
 *
 * @param context - Context label shown on every line (e.g. class name).
 */
export function createLogger(context: string): Logger {
  const log = (lvl: LogLevel, message: string, meta?: Record<string, unknown>): void => {
    if (!shouldLog(lvl)) return;
    const line = format(lvl, context, message, meta);
    if (lvl === 'error') console.error(line);
    else if (lvl === 'warn') console.warn(line);
    else process.stdout.write(`${line}\n`);
  };

  return {
    debug: (msg, meta) => log('debug', msg, meta),
    info: (msg, meta) => log('info', msg, meta),
    warn: (msg, meta) => log('warn', msg, meta),
    error: (msg, meta) => log('error', msg, meta),
    child: (subContext) => createLogger(`${context}:${subContext}`),
  };
}
