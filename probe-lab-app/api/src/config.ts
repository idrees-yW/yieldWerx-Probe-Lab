import net from 'node:net';

import { z } from 'zod';

export const DEFAULT_LOCAL_AUTH_SECRET = 'probe-lab-local-secret-change-before-sharing';

/** The presets proxy-addr accepts by name. */
const PROXY_PRESETS = new Set(['loopback', 'linklocal', 'uniquelocal']);

/**
 * Whether a dotted IPv4 netmask is one proxy-addr will accept.
 *
 * A netmask is a run of ones followed by a run of zeros. `255.255.0.1` and
 * `255.0.255.0` are four legal octets and not netmasks, and `0.0.0.0` is a
 * width of zero — proxy-addr throws on all three, at boot.
 *
 * @param mask - The dotted quad after the slash, already known to parse as IPv4.
 * @returns Whether it is contiguous and covers at least one bit.
 */
function isContiguousNetmask(mask: string): boolean {
  const octets = mask.split('.').map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet > 255)) {
    return false;
  }
  /* Unsigned, because a leading 255 makes the signed 32-bit value negative. */
  const bits = octets.reduce((accumulator, octet) => accumulator * 256 + octet, 0);
  if (bits === 0) return false;
  /* A contiguous mask plus its own complement-plus-one is exactly 2^32. Written
     with arithmetic rather than bitwise operators so the 32nd bit is not a sign. */
  const hostBits = 4_294_967_296 - bits;
  return (hostBits & (hostBits - 1)) === 0;
}

/**
 * Whether one comma-separated hop is something Fastify's proxy-addr will accept.
 *
 * @param hop - One entry from YW_TRUST_PROXY.
 * @returns Whether it names a preset, an address, or an address with a prefix.
 */
function isTrustedHop(hop: string): boolean {
  const trimmed = hop.trim();
  if (trimmed === '') return false;
  if (PROXY_PRESETS.has(trimmed)) return true;

  const [address, prefix, ...rest] = trimmed.split('/');
  if (rest.length > 0 || address === undefined) return false;

  const family = net.isIP(address);
  if (family === 0) return false;
  if (prefix === undefined) return true;

  /* An IPv4 range may be written as a dotted netmask — proxy-addr accepts
     `10.0.0.0/255.0.0.0` — so allow that form for IPv4 addresses. But only a
     CONTIGUOUS, non-zero mask: proxy-addr throws on `0.0.0.0` (a width of zero,
     the same case the prefix branch below rejects) and on a mask with a gap in
     it such as `255.0.255.0` or `255.255.0.1`. Accepting those made this
     validation pass four values that then crashed Fastify at boot — the silent
     restart loop it exists to prevent, reached through the one branch that
     never checked anything beyond "is it four numbers". */
  if (family === 4 && net.isIP(prefix) === 4) return isContiguousNetmask(prefix);

  /*
   * A prefix width of ZERO is where this went wrong before. proxy-addr rejects
   * a range of 0, and `0.0.0.0/0` is the first thing an operator writes for
   * "trust everything" — so accepting it here meant Fastify threw at startup,
   * which under `Restart=always` is the silent restart loop this validation
   * exists to prevent. Leading zeros likewise: `/00` parsed as 0.
   */
  if (!/^(0|[1-9]\d{0,2})$/u.test(prefix)) return false;
  const width = Number(prefix);
  return width >= 1 && width <= (family === 4 ? 32 : 128);
}

const environmentSchema = z.object({
  YW_API_HOST: z.string().min(1).default('127.0.0.1'),
  YW_API_PORT: z.coerce.number().int().min(1).max(65_535).default(5000),
  YW_AUTH_SECRET: z.string().min(32).default(DEFAULT_LOCAL_AUTH_SECRET),
  YW_AUTH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(86_400).default(28_800),
  YW_DB_PATH: z.string().min(1).default('./data/practice-probe-db.sqlite'),
  /*
   * Which hop's address to believe. Empty means "the socket peer", which is
   * right when nothing fronts the API. Behind a reverse proxy the socket peer
   * is the proxy, so every request appears to come from `127.0.0.1` and the
   * access log stops naming anybody — set this to the proxy's address so the
   * forwarded client is used instead. Naming the hop rather than passing `true`
   * means an outside caller cannot spoof X-Forwarded-For and be believed.
   *
   * It used to key a per-address rate limit as well. That limit was removed
   * (see `routes/auth.ts`); the logging reason stands on its own, and this is
   * additionally one of the two signals `sharedHostReason` reads below.
   */
  YW_TRUST_PROXY: z
    .string()
    .default('')
    /* Fastify hands this to proxy-addr, which throws on anything that is not a
       preset, an address, or a CIDR range. Thrown at boot under Restart=always
       that is a silent restart loop whose only trace is one journal line.
       `net.isIP` is the same judgement proxy-addr makes about an address, from
       a builtin. A regex was both too loose (10.0.0.256 passed and then threw)
       and too tight (it refused the legal preset "loopback"). This accepts a
       subset of what proxy-addr does — an unusual short form such as `127.1`
       is refused here though ipaddr.js would take it — which is the safe
       direction: refusing a valid value says so at startup, accepting an
       invalid one crashes in a restart loop. */
    .refine((value) => value === '' || value.split(',').every(isTrustedHop), {
      message:
        'YW_TRUST_PROXY must be empty, one of loopback/linklocal/uniquelocal, or an IP ' +
        'address or CIDR range (comma-separated for several) naming the proxy hop to ' +
        'believe — not a hostname, and not "true".',
    }),
  /*
   * The escape hatch for running on the shipped development secret. It exists
   * so the guard below can fail closed in production without making every
   * laptop configure a secret first.
   */
  YW_ALLOW_DEFAULT_SECRET: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export interface ApplicationConfig {
  api: { host: string; port: number; trustProxy: string };
  auth: { secret: string; tokenTtlSeconds: number };
  database: { path: string };
}

export function resolveDatabasePath(environment: NodeJS.ProcessEnv): string {
  return environmentSchema.pick({ YW_DB_PATH: true }).parse(environment).YW_DB_PATH;
}

/** Hosts that only this machine can reach. */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * Whether other people can reach this application, and WHICH signal says so.
 *
 * This is the one question the seeding and reset guards need answered, and it
 * returns the reason rather than a boolean because a refusal that names the
 * wrong variable sends an operator to change something that was not the cause.
 *
 * TWO signals, because either alone misses a real deployment:
 *
 *   - `YW_TRUST_PROXY` is set only when something fronts the application, which
 *     is to say only on a deployment. This catches the nginx case, where the
 *     API deliberately stays bound to loopback and the bind address therefore
 *     says nothing.
 *   - A non-loopback `YW_API_HOST` catches the opposite case — `0.0.0.0` on a
 *     shared machine with no proxy at all, which the trust-proxy signal alone
 *     read as a private laptop and seeded `admin`/`admin` on, exit 0, silently.
 *
 * Lives here rather than in either script so the seed and the reset cannot
 * drift into disagreeing about what a shared host is — they did, and the
 * disagreement deleted a database.
 *
 * @param environment - The environment to read, normally `process.env`.
 * @returns A phrase naming the signal, or null when this host is private.
 */
export function sharedHostReason(environment: NodeJS.ProcessEnv): string | null {
  const proxy = (environment.YW_TRUST_PROXY ?? '').trim();
  if (proxy !== '') return `YW_TRUST_PROXY is set to ${proxy}`;
  const host = (environment.YW_API_HOST ?? '').trim();
  if (host !== '' && !LOOPBACK_HOSTS.has(host)) {
    return `YW_API_HOST is ${host} rather than a loopback address`;
  }
  return null;
}

export function loadApplicationConfig(environment: NodeJS.ProcessEnv): ApplicationConfig {
  const values = environmentSchema.parse(environment);
  const usingDefaultSecret = values.YW_AUTH_SECRET === DEFAULT_LOCAL_AUTH_SECRET;

  /*
   * Two independent reasons to refuse the shipped secret, because one of them
   * stopped being enough.
   *
   * The bind-host check assumed that reaching the network meant binding to it.
   * Behind a reverse proxy that is false: the API stays pinned to loopback —
   * the deployment unit pins it deliberately — while nginx supplies exactly the
   * public exposure this guard exists to catch, so the condition could never
   * fire on the one deployment that needed it. NODE_ENV is the intent the
   * bind address stopped expressing.
   */
  if (usingDefaultSecret && !values.YW_ALLOW_DEFAULT_SECRET) {
    if (environment.NODE_ENV === 'production') {
      throw new Error(
        'YW_AUTH_SECRET is still the shipped development value, which is public in the ' +
          'repository — anyone holding it can sign an admin token. Set a real secret ' +
          '(openssl rand -hex 32), or set YW_ALLOW_DEFAULT_SECRET=true to accept the risk.',
      );
    }
    if (!LOOPBACK_HOSTS.has(values.YW_API_HOST)) {
      throw new Error(
        'YW_AUTH_SECRET must be changed before binding the API beyond the loopback interface.',
      );
    }
  }
  return {
    api: { host: values.YW_API_HOST, port: values.YW_API_PORT, trustProxy: values.YW_TRUST_PROXY },
    auth: { secret: values.YW_AUTH_SECRET, tokenTtlSeconds: values.YW_AUTH_TOKEN_TTL_SECONDS },
    database: { path: values.YW_DB_PATH },
  };
}
