import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';

import { buildApplication } from '../api/src/app.js';
import { hashPassword } from '../api/src/password.js';

const appRoot = path.resolve(import.meta.dirname, '..');
const SECRET = 'api-contract-test-secret-long-enough';

/*
 * Contract conformance, driven by the served OpenAPI document.
 *
 * These are the checks a schema fuzzer runs, implemented against the real
 * application in-process so they run on every `npm run test:app` rather than
 * only where Docker exists. `npm run security:schema` drives Schemathesis over
 * the same document with generated payloads and finds what property-based
 * input finds; this file pins the properties that hold for EVERY documented
 * operation, which is the half worth having in the everyday suite:
 *
 *   - an operation that declares bearer auth actually enforces it
 *     (Schemathesis calls this `ignored_auth`);
 *   - no operation answers with a status its document does not declare
 *     (`status_code_conformance`);
 *   - no operation answers 500 (`not_a_server_error`).
 *
 * The document is the input, so a route added without documenting it, or
 * documented without being enforced, fails here without anyone writing a case
 * for it.
 */

interface OpenApiOperation {
  operationId?: string;
  security?: Array<Record<string, unknown>>;
  responses: Record<string, unknown>;
  requestBody?: { content?: Record<string, unknown> };
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
type Method = (typeof METHODS)[number];

/** One documented operation, flattened into what a caller needs to invoke it. */
interface DocumentedOperation {
  method: Method;
  /** The documented path, e.g. `/api/wafers/{waferSequence}`. */
  template: string;
  /** The same path with placeholder values substituted. */
  url: string;
  operationId: string;
  declaresAuth: boolean;
  statuses: number[];
}

/*
 * Values for path parameters. A fuzzer generates these; here they only have to
 * be well-formed enough that the route reaches its own logic instead of
 * bouncing off parameter parsing — a 404 for a wafer that does not exist is a
 * documented answer and exactly what should be exercised.
 */
function substitute(template: string): string {
  return template
    .replace(/\{waferSequence\}/gu, '1')
    .replace(/\{assessmentId\}/gu, 'dev-01')
    .replace(/\{id\}/gu, '11111111-1111-4111-8111-111111111111');
}

function createTestDatabase(): { directory: string; databasePath: string } {
  const directory = mkdtempSync(path.join(tmpdir(), 'yw-contract-'));
  const databasePath = path.join(directory, 'contract.db');
  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  database.exec(readFileSync(path.join(appRoot, 'database', 'schema.sql'), 'utf8'));
  database.close();
  return { directory, databasePath };
}

/*
 * One real wafer at sequence 1, which is what `substitute` puts into every
 * `{waferSequence}` template.
 *
 * Without it the fixture held a user and nothing else, so every wafer route
 * answered 404 — and a 404 is JSON. The media-type sweep below therefore never
 * saw a single non-JSON response, which made it structurally incapable of
 * catching the one regression it was written for: the CSV report declaring
 * application/json while sending text/csv. Written as SQL rather than as an
 * upload so the sequence is pinned at 1 and nothing depends on the parser.
 */
function seedOneWafer(databasePath: string): void {
  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  database.exec(`
    INSERT INTO facility (facility_id, code, name) VALUES ('fac-1', 'F1', 'Fab One');
    INSERT INTO work_center (work_center_id, facility_id, code, name, stage)
      VALUES ('wc-1', 'fac-1', 'WC1', 'Sort One', 'wafer-sort');
    INSERT INTO device (device_id, work_center_id, code, name)
      VALUES ('dev-1', 'wc-1', 'DEV1', 'Device One');
    INSERT INTO test_program (test_program_id, device_id, code, name)
      VALUES ('tp-1', 'dev-1', 'TP1', 'Program One');
    INSERT INTO lot (lot_id, device_id, lot_code) VALUES ('lot-1', 'dev-1', 'LOT-CONTRACT');
    INSERT INTO upload (upload_id, source_type, file_name, content_type, source_data,
                        source_byte_count, source_sha256, device_id, test_program_id,
                        submitted_by_user_id, lot_code, wafer_number, status,
                        rows_read, rows_accepted, rows_rejected)
      VALUES ('up-1', 'paste', 'contract.csv', 'text/csv', x'00', 1, 'sha', 'dev-1', 'tp-1',
              'contract-viewer', 'LOT-CONTRACT', 1, 'Succeeded', 4, 4, 0);
    INSERT INTO wafer (wafer_sequence, lot_id, wafer_number, test_program_id, upload_id,
                       part_count, pass_count, yield, finish_time, positive_x, positive_y)
      VALUES (1, 'lot-1', 1, 'tp-1', 'up-1', 4, 2, 50.0, '2026-01-01T00:00:00Z', 'right', 'up');
    INSERT INTO die (wafer_sequence, x, y, hard_bin, hard_bin_name, soft_bin, soft_bin_name, pass_fail_flag)
      VALUES (1, 0, 0, 1, 'Pass', 1, 'Pass', 'P'),
             (1, 1, 0, 1, 'Pass', 1, 'Pass', 'P'),
             (1, 0, 1, 4, 'Open', 41, 'Open', 'F'),
             (1, 1, 1, 5, 'Short', 52, 'Short', 'F');
  `);
  database.close();
}

async function buildApp(context: { after: (fn: () => Promise<void> | void) => void }) {
  const fixture = createTestDatabase();
  const database = new Database(fixture.databasePath);
  database
    .prepare('INSERT INTO app_user (user_id, username, password_hash, role) VALUES (?, ?, ?, ?)')
    .run('contract-viewer', 'viewer', await hashPassword('viewer'), 'viewer');
  database.close();
  seedOneWafer(fixture.databasePath);

  const app = await buildApplication({
    authSecret: SECRET,
    tokenTtlSeconds: 60,
    databasePath: fixture.databasePath,
  });
  context.after(async () => {
    await app.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  });
  await app.ready();
  return app;
}

/** Every operation the served document declares. */
async function documentedOperations(
  app: Awaited<ReturnType<typeof buildApp>>,
): Promise<DocumentedOperation[]> {
  const document = (await app.inject({ method: 'GET', url: '/openapi.json' })).json();
  const operations: DocumentedOperation[] = [];

  for (const [template, item] of Object.entries(document.paths as Record<string, unknown>)) {
    for (const method of METHODS) {
      const operation = (item as Record<string, OpenApiOperation | undefined>)[method];
      if (!operation) continue;
      operations.push({
        method,
        template,
        url: substitute(template),
        operationId: operation.operationId ?? `${method} ${template}`,
        declaresAuth: Array.isArray(operation.security) && operation.security.length > 0,
        statuses: Object.keys(operation.responses).map(Number).filter(Number.isFinite),
      });
    }
  }

  assert.ok(operations.length > 0, 'the served document must declare operations');
  return operations;
}

test('the served document declares operations, and every one is reachable', async (context) => {
  const app = await buildApp(context);
  const operations = await documentedOperations(app);

  /* A floor, not an exact count: this fails if the document empties out — which
     is what a broken swagger transform looks like — without needing an edit
     every time a route is added. */
  assert.ok(
    operations.length >= 15,
    `only ${operations.length} operations documented; the document looks truncated`,
  );

  for (const operation of operations) {
    assert.ok(
      operation.statuses.length > 0,
      `${operation.operationId} declares no responses at all`,
    );
  }
});

test('every operation that declares bearer auth actually enforces it', async (context) => {
  const app = await buildApp(context);
  const operations = await documentedOperations(app);

  const secured = operations.filter((operation) => operation.declaresAuth);
  assert.ok(secured.length > 0, 'some operations must declare authentication');

  for (const operation of secured) {
    const response = await app.inject({
      method: operation.method.toUpperCase() as 'GET',
      url: operation.url,
      payload: operation.method === 'get' || operation.method === 'delete' ? undefined : {},
    });

    /*
     * The check a schema fuzzer calls `ignored_auth`: a document that promises
     * authentication while the route serves anonymous callers is worse than an
     * undocumented route, because every reader — and every generated test —
     * believes the promise.
     */
    assert.equal(
      response.statusCode,
      401,
      `${operation.operationId} declares bearerAuth but answered ${response.statusCode} ` +
        `to an anonymous caller`,
    );
    assert.ok(
      operation.statuses.includes(401),
      `${operation.operationId} enforces authentication but does not document 401`,
    );
  }
});

test('no operation answers with a status its document does not declare', async (context) => {
  const app = await buildApp(context);
  const operations = await documentedOperations(app);

  const token = app.jwt.sign({ sub: 'contract-viewer', username: 'viewer', role: 'viewer' });
  const undeclared: string[] = [];

  for (const operation of operations) {
    for (const [label, headers] of [
      ['anonymous', {}],
      ['viewer', { authorization: `Bearer ${token}` }],
    ] as const) {
      const response = await app.inject({
        method: operation.method.toUpperCase() as 'GET',
        url: operation.url,
        headers,
        payload: operation.method === 'get' || operation.method === 'delete' ? undefined : {},
      });

      if (!operation.statuses.includes(response.statusCode)) {
        undeclared.push(
          `${operation.operationId} (${label}) answered ${response.statusCode}; ` +
            `documented: ${operation.statuses.join(', ')}`,
        );
      }
    }
  }

  assert.deepEqual(
    undeclared,
    [],
    `a caller that trusts the document meets an answer it does not describe:\n  ${undeclared.join('\n  ')}`,
  );
});

test('no documented operation answers 500', async (context) => {
  const app = await buildApp(context);
  const operations = await documentedOperations(app);
  const token = app.jwt.sign({ sub: 'contract-viewer', username: 'viewer', role: 'viewer' });

  const faults: string[] = [];
  for (const operation of operations) {
    for (const payload of [undefined, {}, { unexpected: 'value' }]) {
      if (payload !== undefined && (operation.method === 'get' || operation.method === 'delete')) {
        continue;
      }
      const response = await app.inject({
        method: operation.method.toUpperCase() as 'GET',
        url: operation.url,
        headers: { authorization: `Bearer ${token}` },
        payload,
      });
      /* A refusal is a contract; a fault is a defect. Anything the caller can
         send should produce the former. */
      if (response.statusCode >= 500) {
        faults.push(
          `${operation.operationId} answered ${response.statusCode} to ${JSON.stringify(payload)}`,
        );
      }
    }
  }

  assert.deepEqual(
    faults,
    [],
    `server faults reachable from a well-formed caller:\n  ${faults.join('\n  ')}`,
  );
});

/*
 * Every numeric form that has ever defeated a bound in this application, tried
 * against every integer parameter the document declares.
 *
 * The first version of this test used the single finite value a scan reported.
 * It passed, and `1e400` still produced a 500 on the same route — because the
 * schema compiler guards `minimum`/`maximum` behind `isFinite` and reads
 * "1e400" as Infinity, so the bound was skipped rather than enforced. Testing
 * the reported input proved only that the reported input was handled.
 */
const HOSTILE_NUMBERS = [
  '1e400', // Infinity: skips every bound, because ajv checks isFinite first
  '-1e400', // -Infinity, the same door
  'Infinity',
  '-Infinity',
  'NaN',
  '9007199254740993', // finite, one past the safe-integer range
  '45621914927956488187671997560389632', // the value the schema scan reported
  '1e308', // finite and enormous: the bound should catch this one
];

/** Every integer parameter the document declares, per operation. */
async function integerParameters(
  app: Awaited<ReturnType<typeof buildApp>>,
): Promise<
  Array<{ operationId: string; method: Method; template: string; name: string; in: string }>
> {
  const document = (await app.inject({ method: 'GET', url: '/openapi.json' })).json();
  const found: Array<{
    operationId: string;
    method: Method;
    template: string;
    name: string;
    in: string;
  }> = [];

  for (const [template, item] of Object.entries(document.paths as Record<string, unknown>)) {
    for (const method of METHODS) {
      const operation = (
        item as Record<string, { operationId?: string; parameters?: unknown[] } | undefined>
      )[method];
      if (!operation?.parameters) continue;
      for (const parameter of operation.parameters as Array<{
        name: string;
        in: string;
        schema?: { type?: string };
      }>) {
        if (parameter.schema?.type !== 'integer') continue;
        found.push({
          operationId: operation.operationId ?? `${method} ${template}`,
          method,
          template,
          name: parameter.name,
          in: parameter.in,
        });
      }
    }
  }
  return found;
}

test('no numeric parameter can fault the server, whatever form the number takes', async (context) => {
  const app = await buildApp(context);
  const token = app.jwt.sign({ sub: 'contract-viewer', username: 'viewer', role: 'viewer' });
  const parameters = await integerParameters(app);

  /* The served document declares 14. A floor of 5 would let the sweep lose
     nearly two thirds of its surface and still pass. */
  assert.ok(
    parameters.length >= 14,
    `only ${parameters.length} integer parameters found; the sweep has lost surface`,
  );

  const faults: string[] = [];
  for (const parameter of parameters) {
    for (const hostile of HOSTILE_NUMBERS) {
      const url =
        parameter.in === 'path'
          ? substitute(parameter.template.replace(`{${parameter.name}}`, hostile))
          : `${substitute(parameter.template)}?${parameter.name}=${hostile}`;

      const response = await app.inject({
        method: parameter.method.toUpperCase() as 'GET',
        url,
        headers: { authorization: `Bearer ${token}` },
        payload: parameter.method === 'get' || parameter.method === 'delete' ? undefined : {},
      });

      if (response.statusCode >= 500) {
        faults.push(
          `${parameter.operationId} ${parameter.in} parameter ${parameter.name}=${hostile} -> ` +
            `${response.statusCode} ${response.body}`,
        );
      }
    }
  }

  assert.deepEqual(
    faults,
    [],
    `a number written in an unusual form must be refused, never faulted:\n  ${faults.join('\n  ')}`,
  );
});

test('an ordinary page still works, so the bound is not simply refusing everything', async (context) => {
  const app = await buildApp(context);
  const token = app.jwt.sign({ sub: 'contract-viewer', username: 'viewer', role: 'viewer' });

  for (const url of ['/api/uploads?page=1&pageSize=25', '/api/wafers?page=2&pageSize=10']) {
    const response = await app.inject({
      method: 'GET',
      url,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(response.statusCode, 200, `${url}: ${response.body}`);
  }
});

/*
 * The two gate checks this file did not implement.
 *
 * CLAUDE.md names four checks as gating: no server error, declared auth
 * enforced, response schema conformance, content type conformance. This file
 * covered the first two plus status codes; the other two were left to
 * `npm run security:schema`, which needs Docker. Content-type conformance is
 * precisely the check that was red on this branch until the CSV report declared
 * the media type it actually sends — so leaving it Docker-only meant the one
 * regression it had already caught could return unnoticed.
 */

/** The parts of a served response object these checks read. */
interface DocumentedResponse {
  content?: Record<string, { schema?: Record<string, unknown> }>;
  headers?: Record<string, unknown>;
}

/** The parts of a served operation these checks read. */
interface DocumentedOperationShape {
  responses: Record<string, DocumentedResponse>;
}

type PathsObject = Record<string, Record<string, DocumentedOperationShape | undefined>>;

/** The media types a document declares for one operation's status. */
function declaredContentTypes(operation: DocumentedOperationShape, status: number): string[] {
  const response = operation.responses[String(status)];
  return response?.content ? Object.keys(response.content) : [];
}

test('every answer carries a media type its document declares', async (context) => {
  const app = await buildApp(context);
  const document = (await app.inject({ method: 'GET', url: '/openapi.json' })).json();
  const token = app.jwt.sign({ sub: 'contract-viewer', username: 'viewer', role: 'viewer' });
  const mismatches: string[] = [];
  const observed = new Set<string>();

  for (const [template, item] of Object.entries(document.paths as PathsObject)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;

      const response = await app.inject({
        method: method.toUpperCase() as 'GET',
        url: substitute(template),
        headers: { authorization: `Bearer ${token}` },
        payload: method === 'get' || method === 'delete' ? undefined : {},
      });

      const declared = declaredContentTypes(operation, response.statusCode);
      if (declared.length === 0) continue;
      const actual = (String(response.headers['content-type'] ?? '').split(';')[0] ?? '').trim();
      if (actual === '') continue;
      observed.add(actual);
      if (!declared.includes(actual)) {
        mismatches.push(
          `${method.toUpperCase()} ${template} answered ${response.statusCode} as ${actual}; ` +
            `declared: ${declared.join(', ')}`,
        );
      }
    }
  }

  assert.deepEqual(mismatches, [], `media type drift:\n  ${mismatches.join('\n  ')}`);

  /*
   * The sweep must be shown to have DONE something before its silence means
   * anything. Instrumented against the previous fixture — one user, no wafers —
   * it observed exactly one media type, application/json, because every wafer
   * route answered 404: the CSV declaration was never compared with anything,
   * and deleting the fix in `reports.ts` left this test green. A comparison that
   * only ever sees one value cannot detect a second one going wrong.
   */
  assert.ok(
    observed.has('text/csv'),
    `the sweep must actually reach the non-JSON route it exists for; observed: ${[...observed].join(', ')}`,
  );
});

test('a response body carries the fields its schema requires', async (context) => {
  const app = await buildApp(context);
  const document = (await app.inject({ method: 'GET', url: '/openapi.json' })).json();
  const token = app.jwt.sign({ sub: 'contract-viewer', username: 'viewer', role: 'viewer' });
  const violations: string[] = [];

  /*
   * A shallow conformance check, and described as such rather than claimed as
   * equivalent: it asserts the declared required properties are present, and
   * that nothing undeclared appears where the schema says additionalProperties
   * is false. Full JSON-schema validation of generated responses is what
   * `security:schema` is for; this catches the shape drift a hand edit causes,
   * without Docker.
   */
  for (const [template, item] of Object.entries(document.paths as PathsObject)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;

      const response = await app.inject({
        method: method.toUpperCase() as 'GET',
        url: substitute(template),
        headers: { authorization: `Bearer ${token}` },
        payload: method === 'get' || method === 'delete' ? undefined : {},
      });

      const schema = operation.responses[String(response.statusCode)]?.content?.['application/json']
        ?.schema as
        | {
            type?: string;
            required?: string[];
            additionalProperties?: boolean;
            properties?: object;
          }
        | undefined;
      if (!schema || schema.type !== 'object') continue;
      if (!String(response.headers['content-type'] ?? '').includes('application/json')) continue;

      const body = response.json() as Record<string, unknown>;
      for (const required of schema.required ?? []) {
        if (!(required in body)) {
          violations.push(
            `${method.toUpperCase()} ${template} ${response.statusCode}: missing "${required}"`,
          );
        }
      }
      if (schema.additionalProperties === false && schema.properties) {
        for (const name of Object.keys(body)) {
          if (!(name in (schema.properties as object))) {
            violations.push(
              `${method.toUpperCase()} ${template} ${response.statusCode}: undeclared "${name}"`,
            );
          }
        }
      }
    }
  }

  assert.deepEqual(violations, [], `response shape drift:\n  ${violations.join('\n  ')}`);
});
