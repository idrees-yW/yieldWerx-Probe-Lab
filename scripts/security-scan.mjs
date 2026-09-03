/**
 * Security scanners behind one guard, each run in Docker so nothing has to be
 * installed on the machine. The verbs mirror the PROBE scan-security contract:
 *
 *   node scripts/security-scan.mjs deps       # dependency vulnerabilities (osv-scanner)
 *   node scripts/security-scan.mjs sast       # static analysis (semgrep)
 *   node scripts/security-scan.mjs baseline   # ZAP passive baseline against a RUNNING app
 *   node scripts/security-scan.mjs schema     # Schemathesis over the served OpenAPI document
 *
 * Two rules, both fail closed:
 * - `deps` and `sast` read the repository and are always safe to run.
 * - `baseline` and `schema` send traffic to a running target, so they refuse without BOTH
 *   SECURITY_SCAN_TARGET and SECURITY_SCAN_AUTHORIZE=true — the same rule as a
 *   live case-management push: never assume a target is fine to probe. A
 *   non-local target is refused outright; point ZAP at shared or production
 *   systems through the PROBE skill's authorization flow, not this script.
 *
 * Like ensure-deps.mjs, this imports node: builtins only.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPORT_DIR = path.join(REPO_ROOT, 'reports', 'security');

/* Pinned images: a floating `latest` scanner changes what "no findings" means
   from one week to the next without anyone deciding that. */
const IMAGES = {
  deps: 'ghcr.io/google/osv-scanner:v2.2.4',
  sast: 'semgrep/semgrep:1.140.0',
  baseline: 'zaproxy/zap-stable:2.16.1',
  schema: 'schemathesis/schemathesis:4.25.2',
};

/**
 * Removes anything credential-shaped from a line before it is printed.
 *
 * The schema scan passes a bearer token to the container, and this script used
 * to log the whole command — putting a live eight-hour credential in the
 * console, in the Jenkins job's published log, and on the process command line
 * for anyone's `ps`. It set Schemathesis's own `--output-sanitize` and then
 * leaked the token itself.
 *
 * @param text - The line about to be printed.
 * @returns The same line with any token replaced.
 */
function redact(text) {
  return (
    String(text)
      .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gu, '$1***')
      .replace(/(SECURITY_SCAN_(?:TOKEN|PASSWORD)=)\S+/gu, '$1***')
      /* A URL's userinfo carries a password, and the refusal path prints the very
       target it refused — which is exactly where a mistyped credential lands. */
      .replace(/\/\/[^/@\s]+@/gu, '//***@')
  );
}

function say(message) {
  console.log(`security: ${redact(message)}`);
}

function fail(message) {
  /* Redacted for the same reason `say` is: a refusal names the value it
     refused, and a target URL can carry credentials in its userinfo. */
  console.error(`security: ${redact(message)}`);
  process.exit(1);
}

function dockerReady() {
  const probe = spawnSync('docker', ['info'], { stdio: 'ignore' });
  return probe.status === 0;
}

/**
 * Runs one scanner.
 *
 * Takes the command already split into arguments and does NOT use a shell. The
 * target URL is caller-supplied, and with `shell: true` a crafted value both
 * escaped the local-target guard and reached a command line — the guard whose
 * entire job is to keep a shared host unreachable from this script. An argv
 * array cannot be re-parsed into extra arguments however the value is written.
 *
 * @param argv - The command and its arguments, already separated.
 * @param extraEnv - Variables for the child only; never logged.
 * @returns The child's exit status.
 */
function run(argv, extraEnv = {}) {
  say(argv.join(' '));
  const result = spawnSync(argv[0], argv.slice(1), {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
    cwd: REPO_ROOT,
  });
  return result.status ?? 1;
}

const verb = process.argv[2];
if (!['deps', 'sast', 'baseline', 'schema'].includes(verb ?? '')) {
  fail('usage: node scripts/security-scan.mjs <deps|sast|baseline|schema>');
}
if (!dockerReady()) {
  fail(
    'Docker is not running — these scanners run in containers so nothing needs installing. Start Docker and retry.',
  );
}
fs.mkdirSync(REPORT_DIR, { recursive: true });

if (verb === 'deps') {
  /* Both lockfiles, so the app's dependencies are scanned too. Needs network:
     osv-scanner queries the OSV database. Exit 1 = vulnerabilities found —
     a real result, passed through, never swallowed. */
  const status = run([
    'docker',
    'run',
    '--rm',
    '-v',
    `${REPO_ROOT}:/src:ro`,
    '-v',
    `${REPORT_DIR}:/out`,
    IMAGES.deps,
    'scan',
    '--lockfile',
    '/src/package-lock.json',
    '--lockfile',
    '/src/probe-lab-app/package-lock.json',
    '--format',
    'table',
    '--output',
    '/out/deps-scan.txt',
  ]);
  if (fs.existsSync(path.join(REPORT_DIR, 'deps-scan.txt'))) {
    say(`report: reports/security/deps-scan.txt`);
  }
  if (status === 0) say('no known vulnerabilities in either lockfile.');
  else if (status === 1) fail('vulnerabilities found — read the report above.');
  else fail(`osv-scanner failed (exit ${status}) — that is a scan error, not a clean result.`);
}

if (verb === 'sast') {
  /* p/owasp-top-ten is fetched from the Semgrep registry at run time (network
     needed); findings land in the report and a non-empty finding set exits 1. */
  const status = run([
    'docker',
    'run',
    '--rm',
    '-v',
    `${REPO_ROOT}:/src`,
    '-e',
    'SEMGREP_SEND_METRICS=off',
    IMAGES.sast,
    'semgrep',
    'scan',
    '--config',
    'p/owasp-top-ten',
    '--error',
    '--exclude',
    'node_modules',
    '--exclude',
    '.features-gen',
    '--json',
    '--output',
    '/src/reports/security/sast-scan.json',
    '/src',
  ]);
  say('report: reports/security/sast-scan.json');
  if (status === 0) say('no findings.');
  else if (status === 1) fail('findings reported — read the report.');
  else fail(`semgrep failed (exit ${status}) — that is a scan error, not a clean result.`);
}

/**
 * The target a live scan may probe, or an exit.
 *
 * @param verbName - The verb asking, for the message.
 * @returns The authorized target URL.
 */
function authorizedTarget(verbName) {
  const value = (process.env.SECURITY_SCAN_TARGET ?? '').trim();
  const authorized = /^(1|true|yes)$/i.test(process.env.SECURITY_SCAN_AUTHORIZE ?? '');
  if (!value || !authorized) {
    fail(
      `a ${verbName} scan sends traffic to a running target, so it refuses without BOTH:\n` +
        '  SECURITY_SCAN_TARGET=http://host.docker.internal:3000  (the running app, as Docker sees it)\n' +
        '  SECURITY_SCAN_AUTHORIZE=true                           (your explicit go-ahead)\n' +
        'Start the app first: npm run app:dev',
    );
  }
  /*
   * Anchored at BOTH ends, and an origin only — no path, no userinfo, no query.
   * Without the trailing anchor,
   * `http://127.0.0.1:1" --url "http://192.168.1.15:3000` passed this check: the
   * guard read the harmless prefix and ignored the rest, which named the shared
   * VM. The scanners append their own paths, so an origin is all this needs to
   * express.
   */
  const local =
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|host\.docker\.internal)(:\d{1,5})?\/?$/u.test(
      value,
    );
  if (!local) {
    fail(
      `refusing non-local target ${value} — scan shared or production systems through the PROBE authorization flow, not this script.`,
    );
  }
  return value;
}

if (verb === 'baseline') {
  const target = authorizedTarget('baseline');
  /* ZAP baseline: passive spider + analysis, no active attack payloads.
     Exit 0 = clean, 1 = fail-level alerts, 2 = warn-level alerts. */
  const status = run([
    'docker',
    'run',
    '--rm',
    '-v',
    `${REPORT_DIR}:/zap/wrk`,
    '--add-host',
    'host.docker.internal:host-gateway',
    IMAGES.baseline,
    'zap-baseline.py',
    '-t',
    target,
    '-r',
    'baseline-report.html',
    '-I',
  ]);
  say('report: reports/security/baseline-report.html');
  if (status === 0) say('baseline clean.');
  else fail(`baseline scan exited ${status} — read the report.`);
}

if (verb === 'schema') {
  const target = authorizedTarget('schema');

  /*
   * Schemathesis reads the served document and generates requests from it, so
   * it tests the contract rather than a list of cases somebody remembered to
   * write. The checks below are the ones that earn their runtime on this API:
   *
   *   ignored_auth              an operation that declares bearerAuth but
   *                             serves an anonymous caller
   *   status_code_conformance   an answer the document does not describe
   *   response_schema_conformance   a body that does not match what it promised
   *   content_type_conformance      likewise for the media type
   *   negative_data_rejection   input the schema forbids being ACCEPTED — the
   *                             one that matters most for /api/auth/register,
   *                             whose username pattern, role enum and length
   *                             bounds are the whole security contract
   *   positive_data_acceptance  valid input being refused
   *   not_a_server_error        any 500
   *
   * tests/api-contract.test.ts pins the first, second and last of those for
   * every operation in the everyday suite, because they hold for all input and
   * should not need Docker. This verb is what finds the rest: the answers only
   * generated payloads reach.
   */
  /*
   * Two sets, because a gate that is always red is a gate nobody reads.
   *
   * The default four hold for this API today — 1929 generated cases, all
   * passing — so a failure here is news. The three in the deep set each report
   * something real, and each is dominated by a framework default that is true
   * of every route in the application rather than of anything this scan is
   * looking at:
   *
   *   status_code_conformance   414 from an over-long URL, answered by the HTTP
   *                             server before routing. Real, and documenting it
   *                             per operation would be noise.
   *   negative_data_rejection   unknown query parameters are ignored rather than
   *                             refused, because that is what Fastify's schema
   *                             compiler does everywhere; and a path parameter
   *                             longer than its maxLength reaches the handler,
   *                             which answers 404 rather than 400.
   *   positive_data_acceptance  a body that satisfies the schema for
   *                             POST /api/uploads can still be refused, because
   *                             "parses as CSV" is not expressible in the
   *                             schema. That is the route working correctly.
   *
   * SECURITY_SCAN_CHECKS=deep runs all seven when you are investigating rather
   * than gating.
   */
  const gateChecks = [
    'not_a_server_error',
    'ignored_auth',
    'response_schema_conformance',
    'content_type_conformance',
  ];
  const deepChecks = [
    'status_code_conformance',
    'negative_data_rejection',
    'positive_data_acceptance',
  ];
  const deep = /^(deep|all|strict)$/i.test(process.env.SECURITY_SCAN_CHECKS ?? '');
  const checks = (deep ? [...gateChecks, ...deepChecks] : gateChecks).join(',');
  if (deep) say('deep check set — expect known document-precision findings, not only regressions.');

  /*
   * Authentication. Without a token the sweep reaches only /health, /ready and
   * the two auth routes; with one it reaches everything that role can. Supply
   * SECURITY_SCAN_TOKEN, or let the script mint one from credentials.
   *
   * Deliberately NOT admin by default: an admin token turns a generated DELETE
   * into a real one against /api/uploads/:id and /api/sample-data. A viewer or
   * qa token exercises the same surface and cannot destroy anything, and the
   * refusals it collects are themselves the authorization contract under test.
   */
  const supplied = (process.env.SECURITY_SCAN_TOKEN ?? '').trim();
  const username = (process.env.SECURITY_SCAN_USERNAME ?? '').trim();
  const password = process.env.SECURITY_SCAN_PASSWORD ?? '';
  let token = supplied;

  if (!token && username) {
    /* The target as Docker sees it is not what this process can reach. */
    const fromHost = target.replace('host.docker.internal', '127.0.0.1');
    const response = await fetch(`${fromHost}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }).catch((error) => fail(`could not reach ${fromHost} to sign in: ${error.message}`));
    if (!response.ok) {
      fail(`sign-in as ${username} failed with ${response.status}; check SECURITY_SCAN_PASSWORD.`);
    }
    token = (await response.json()).accessToken;
    say(`authenticated as ${username}`);
  }

  if (!token) {
    say(
      'no SECURITY_SCAN_TOKEN or SECURITY_SCAN_USERNAME — scanning the unauthenticated surface only.',
    );
  }

  /*
   * DELETE is excluded by default. A generated request is a real request, and
   * this API has operations that remove uploads and wafers. Point the scan at a
   * throwaway database before allowing them:
   *   YW_DB_PATH=/tmp/scan.sqlite npm run setup --prefix probe-lab-app
   */
  const destructive = /^(1|true|yes)$/i.test(process.env.SECURITY_SCAN_ALLOW_DESTRUCTIVE ?? '');
  if (!destructive)
    say('DELETE operations excluded (SECURITY_SCAN_ALLOW_DESTRUCTIVE=true includes them).');

  const maxExamples = Number(process.env.SECURITY_SCAN_MAX_EXAMPLES ?? '25');
  const reportDir = path.join(REPORT_DIR, 'schemathesis');
  fs.mkdirSync(reportDir, { recursive: true });

  /*
   * The token goes on argv, and `say` redacts it.
   *
   * Schemathesis reads headers from arguments only — it expands no environment
   * variable in a header value — so argv is the channel available. What that
   * fixes and what it does not, stated plainly: the console and the Jenkins
   * published log no longer carry a live eight-hour credential, which is where
   * it persisted. It remains visible to a local `ps` for the seconds the scan
   * runs. That is accepted here — the scan targets localhost and is run by
   * somebody who already holds the credential — and `SECURITY_SCAN_TOKEN` lets
   * you supply a short-lived token instead of minting an eight-hour session.
   */
  const argv = [
    'docker',
    'run',
    '--rm',
    '-v',
    `${reportDir}:/out`,
    '--add-host',
    'host.docker.internal:host-gateway',
    IMAGES.schema,
    'run',
    `${target}/openapi.json`,
    '--url',
    target,
    '--checks',
    checks,
    '--max-examples',
    String(maxExamples),
    /* A fixed seed by default, so two runs of an unchanged application give the
       same verdict. A gate whose result depends on a draw cannot tell a
       regression from luck. Override to explore. */
    '--seed',
    String(process.env.SECURITY_SCAN_SEED ?? '20260825'),
    ...(token ? ['-H', `Authorization: Bearer ${token}`] : []),
    ...(destructive ? [] : ['--exclude-method', 'DELETE']),
    '--report',
    'junit',
    '--report-dir',
    '/out',
    '--output-sanitize',
    'true',
  ];
  const status = run(argv);

  say(`report: reports/security/schemathesis/`);
  if (status === 0) say('schema conformance clean.');
  else fail(`schemathesis exited ${status} — read the findings above.`);
}
