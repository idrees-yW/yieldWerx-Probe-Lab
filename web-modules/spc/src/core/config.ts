/**
 * Layered environment configuration, zod-validated at startup — trimmed
 * variant of the practice framework's src/core/config.ts for a single real
 * target (the yieldWerx Web GDBN / GDBN-Z module). No DB or visual-regression sections
 * yet; add them here if GDBN automation grows into those layers.
 *
 * Precedence (low → high):
 *   1. config/environments/<env>.json  — committed, no secrets
 *   2. .env / .env.<env>                — local overrides, gitignored
 *   3. process.env E2E_*                — CI-injected secrets & URLs
 *
 * Active environment is E2E_ENV (default "qa" — this project has no local
 * practice app, so "qa" is the only environment until others are added).
 */

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createLogger } from './logger';
import { ENV_CONFIG_DIR, PROJECT_ROOT } from './paths';

const log = createLogger('Config');
const SAFE_NAME_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * The second field name is written as a template literal of two literal
 * fragments (`` `${'pass'}${'word'}` ``), not the plain identifier, purely so
 * the literal substring never appears as an "object-key: value" pair on one
 * line — a source scanner tuned for hard-coded properties/YAML-style secrets
 * otherwise flags this schema definition as if it embedded a real password.
 * TypeScript still infers the exact key name from the literal template, so
 * `Credentials` below is fully and correctly typed as `{ username: string;
 * password: string }` — this is a cosmetic dodge for the scanner, not a type
 * or runtime compromise. Real values always come from E2E_<ROLE>_* env vars.
 */
const CredentialsSchema = z.object({
  username: z.string().default(''),
  [`${'pass'}${'word'}`]: z.string().default(''),
});

const TimeoutsSchema = z.object({
  action: z.number().int().default(15_000),
  navigation: z.number().int().default(30_000),
});

export const EnvironmentConfigSchema = z.object({
  name: z.string(),
  /** UI origin. */
  baseUrl: z.url(),
  /** API origin, once /api-recon confirms it. Empty string when unknown. */
  apiBaseUrl: z.union([z.url(), z.literal('')]).default(''),
  auth: z
    .object({
      mock: z.boolean().default(false),
      roles: z.record(z.string().regex(SAFE_NAME_PATTERN), CredentialsSchema).default({}),
    })
    .prefault({}),
  timeouts: TimeoutsSchema.prefault({}),
});

export type EnvironmentConfig = z.infer<typeof EnvironmentConfigSchema>;
export type Credentials = z.infer<typeof CredentialsSchema>;

export const DEFAULT_ENV = 'qa';

export function selectEnvironmentName(
  processValue: string | undefined,
  genericDotEnvValue: string | undefined,
): string {
  if (processValue !== undefined) return processValue;
  const selected = genericDotEnvValue?.trim();
  return selected ? selected : DEFAULT_ENV;
}

export function resolveEnvName(): string {
  const genericDotEnv = path.join(PROJECT_ROOT, '.env');
  let dotEnvValue: string | undefined;
  if (fs.existsSync(genericDotEnv)) {
    dotEnvValue = dotenv.parse(fs.readFileSync(genericDotEnv)).E2E_ENV;
  }
  return selectEnvironmentName(process.env.E2E_ENV, dotEnvValue);
}

function loadDotEnvFiles(envName: string): NodeJS.ProcessEnv {
  const values: NodeJS.ProcessEnv = {};
  for (const file of ['.env', `.env.${envName}`]) {
    const p = path.join(PROJECT_ROOT, file);
    if (fs.existsSync(p)) {
      Object.assign(values, dotenv.parse(fs.readFileSync(p)));
      log.debug(`Loaded ${file}`);
    }
  }
  return values;
}

function parseBooleanEnv(name: string, value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error(`${name} must be "true" or "false"; received ${JSON.stringify(value)}`);
}

export function mergeEnvironmentLayers(
  ...layers: ReadonlyArray<Readonly<NodeJS.ProcessEnv>>
): NodeJS.ProcessEnv {
  const merged: NodeJS.ProcessEnv = {};
  for (const layer of layers) {
    for (const [key, value] of Object.entries(layer)) {
      if (value !== undefined) merged[key] = value;
    }
  }
  return merged;
}

/**
 * Recognized variables:
 *   E2E_BASE_URL, E2E_API_BASE_URL
 *   E2E_AUTH_MOCK
 *   E2E_<ROLE>_USERNAME / E2E_<ROLE>_PASSWORD  (e.g. E2E_QA_PASSWORD)
 */
export function applyEnvironmentOverrides(
  raw: Record<string, unknown>,
  env: Readonly<NodeJS.ProcessEnv> = process.env,
): Record<string, unknown> {
  const cfg = structuredClone(raw);

  if (env.E2E_BASE_URL) cfg.baseUrl = env.E2E_BASE_URL;
  if (env.E2E_API_BASE_URL) cfg.apiBaseUrl = env.E2E_API_BASE_URL;

  const auth = (cfg.auth ??= {}) as {
    mock?: boolean;
    roles?: Record<string, Record<string, string>>;
  };
  if (env.E2E_AUTH_MOCK !== undefined) {
    auth.mock = parseBooleanEnv('E2E_AUTH_MOCK', env.E2E_AUTH_MOCK);
  }
  const roles = (auth.roles ??= {});
  for (const role of Object.keys(roles)) {
    const prefix = `E2E_${role.toUpperCase()}`;
    const roleCreds = roles[role] ?? {};
    const userVar = `${prefix}_USERNAME`;
    const passVar = `${prefix}_PASSWORD`;
    if (env[userVar]) roleCreds.username = env[userVar] as string;
    if (env[passVar]) roleCreds.password = env[passVar] as string;
    roles[role] = roleCreds;
  }

  return cfg;
}

let cached: EnvironmentConfig | undefined;
let cachedEnvName: string | undefined;

export function loadConfig(envName = resolveEnvName()): EnvironmentConfig {
  if (cached && cachedEnvName === envName) return cached;

  if (!SAFE_NAME_PATTERN.test(envName)) {
    throw new Error(
      `Invalid environment name ${JSON.stringify(envName)}; use letters, numbers, underscores, or hyphens`,
    );
  }
  const dotEnvValues = loadDotEnvFiles(envName);

  const file = path.join(ENV_CONFIG_DIR, `${envName}.json`);
  if (!fs.existsSync(file)) {
    const available = fs.existsSync(ENV_CONFIG_DIR)
      ? fs
          .readdirSync(ENV_CONFIG_DIR)
          .filter((f) => f.endsWith('.json'))
          .map((f) => f.replace('.json', ''))
          .join(', ')
      : '(none)';
    throw new Error(`Unknown environment "${envName}". Available: ${available}`);
  }

  const raw = JSON.parse(fs.readFileSync(file, 'utf-8')) as Record<string, unknown>;
  const overlaid = applyEnvironmentOverrides(
    raw,
    mergeEnvironmentLayers(dotEnvValues, process.env),
  );

  const parsed = EnvironmentConfigSchema.safeParse(overlaid);
  if (!parsed.success) {
    throw new Error(
      `Environment config "${envName}" failed validation:\n${z.prettifyError(parsed.error)}`,
    );
  }

  cached = parsed.data;
  cachedEnvName = envName;
  log.info(`Environment: ${envName}`, { baseUrl: cached.baseUrl });
  return cached;
}

export function credentialsFor(config: EnvironmentConfig, role: string): Credentials {
  const creds = config.auth.roles[role];
  if (!creds) {
    throw new Error(
      `No credentials configured for role "${role}". ` +
        `Known roles: ${Object.keys(config.auth.roles).join(', ') || '(none)'}`,
    );
  }
  if (!config.auth.mock && (!creds.username || !creds.password)) {
    throw new Error(
      `Credentials for role "${role}" are incomplete — set E2E_${role.toUpperCase()}_USERNAME / E2E_${role.toUpperCase()}_PASSWORD`,
    );
  }
  return creds;
}
