import type { FastifyInstance } from 'fastify';

import {
  normalizeUsername,
  registrationMessages,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  selfServiceRoles,
  USERNAME_MAX_LENGTH,
  USERNAME_PATTERN,
  userRoles,
  validateRegistration,
  type LoginResponse,
  type RegisterRequest,
  type RegisterResponse,
  type UserRole,
} from '../../../shared/contracts.js';
import { ABSENT_ACCOUNT_HASH, hashPassword, verifyPassword } from '../password.js';
import { apiError } from '../security.js';
import type { ApplicationStore } from '../store.js';
import { errorResponseSchema } from './schemas.js';

/*
 * RATE LIMITING IS NOT DONE HERE, AND THAT IS DELIBERATE.
 *
 * An in-process throttle lived on these two routes for several revisions and
 * was removed. It was never a stated requirement — the clarified requirement
 * recorded it as an open question — and over six review passes it produced a
 * username-enumeration oracle twice (once through the status code, once through
 * the clock), a lockout aimed at named accounts, a global denial of
 * registration once its key table saturated, and three tests that could not
 * fail. Every fix reintroduced the previous defect through a different channel.
 *
 * The threat it was added for is volumetric: verifying a password costs about
 * 30 ms of a four-thread pool, so a flood starves sign-in for everybody. That
 * is bounded where an address-based limit belongs —
 * `deploy/nginx/probe-lab.conf` limits /api/auth/ per client address and sheds
 * before Node spends a thread at all.
 *
 * What is therefore NOT protected here, stated plainly rather than left to be
 * discovered: there is no per-account brute-force lockout. On an internal host
 * behind that proxy, with per-person accounts, that is an accepted gap. If it
 * stops being acceptable it returns as its own change with its own requirement
 * and its own review — not bolted onto this one.
 */

interface LoginBody {
  username: string;
  password: string;
}

export interface AuthRouteOptions {
  store: ApplicationStore;
  tokenTtlSeconds: number;
}

/**
 * One definition for both authenticated answers, differing only in the roles
 * that answer can carry.
 *
 * Registering signs the new account in, so it returns exactly what login
 * returns — one shape, which cannot drift. But login can return any role a
 * stored account holds, while registration can only ever return a self-service
 * one, and the served document is generated from these schemas: declaring the
 * wide enum for both would document `admin` as a possible registration result,
 * so a test deriving its expected option set from the document would disagree
 * with the route.
 *
 * @param roles - Every role this particular answer can carry.
 * @returns The response schema, for the route definition and the document.
 */
function authenticatedResponseSchema(roles: readonly UserRole[]): Record<string, unknown> {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['accessToken', 'tokenType', 'user'],
    properties: {
      accessToken: { type: 'string' },
      tokenType: { type: 'string', enum: ['Bearer'] },
      user: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'username', 'role'],
        properties: {
          id: { type: 'string' },
          username: { type: 'string' },
          role: { type: 'string', enum: [...roles] },
        },
      },
    },
  };
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  options: AuthRouteOptions,
): Promise<void> {
  app.post<{ Body: LoginBody; Reply: LoginResponse }>(
    '/api/auth/login',
    {
      schema: {
        tags: ['Authentication'],
        summary: 'Exchange local credentials for a bearer token',
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['username', 'password'],
          properties: {
            username: { type: 'string', minLength: 1, maxLength: USERNAME_MAX_LENGTH },
            password: { type: 'string', minLength: 1, maxLength: PASSWORD_MAX_LENGTH },
          },
        },
        response: {
          200: authenticatedResponseSchema(userRoles),
          400: errorResponseSchema,
          401: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const user = await options.store.findUserByUsername(request.body.username);

      /*
       * BOTH branches verify a password, and the absent-account branch verifies
       * against a fixed hash whose result is discarded.
       *
       * Short-circuiting on `!user` is the obvious way to write this, and it
       * publishes account existence through the clock: measured on this code
       * at 30.08 ms median present against 0.52 ms absent, no overlap across
       * twenty samples each — one request per candidate, free, and certain.
       * The 401 status and body are identical either way, so timing was the
       * only channel left open, and spending the same scrypt on both closes it.
       *
       * The cost is that every unmatched username also spends ~30 ms of the
       * four-thread pool. That is the trade this file accepts, and the reverse
       * proxy is what bounds the volume of it.
       */
      const storedHash = user?.passwordHash ?? ABSENT_ACCOUNT_HASH;
      const passwordMatches = await verifyPassword(request.body.password, storedHash);

      if (!user || !passwordMatches) {
        throw apiError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
      }

      return {
        accessToken: app.jwt.sign(
          { sub: user.id, username: user.username, role: user.role },
          { expiresIn: options.tokenTtlSeconds },
        ),
        tokenType: 'Bearer',
        user: { id: user.id, username: user.username, role: user.role },
      };
    },
  );

  /*
   * Self-service registration.
   *
   * Two properties are load-bearing and deliberate:
   *
   * 1. `role` accepts only `selfServiceRoles`. `admin` is the one elevated role
   *    in this app — it deletes uploads and manages sample wafers — and it must
   *    stay unreachable from an unauthenticated endpoint. The enum below and the
   *    handler's own check both read that one constant, so neither can widen
   *    without the other.
   * 2. `attachValidation` hands the reply back to the handler instead of letting
   *    the schema compiler answer on the first violated keyword. The stated
   *    rules then come back TOGETHER, in the exact wording the requirement
   *    fixed, so a caller with a bad username and a short password learns both
   *    at once. The schema still declares every constraint, because it is what
   *    generates the served API document — so the document keeps describing what
   *    the route actually accepts.
   */
  app.post<{ Body: RegisterRequest; Reply: RegisterResponse }>(
    '/api/auth/register',
    {
      attachValidation: true,
      /* Trim BEFORE the schema runs, not in the handler: the schema pattern is
         applied to the value as received, so a pasted username carrying a
         trailing space would be refused by the schema even though the stated
         rule accepts it. preValidation is the one hook that runs after body
         parsing and before validation, so the schema and the stated rules both
         see the same value. */
      preValidation: async (request) => {
        const body = request.body as { username?: unknown } | null;
        if (body && typeof body.username === 'string') {
          body.username = body.username.trim();
        }
      },
      schema: {
        tags: ['Authentication'],
        summary: 'Create your own account and sign in',
        description:
          'Self-service sign-up for the shared practice lab, so assessment results are ' +
          'recorded against one person. Grants the dev or qa role only; admin is seeded, ' +
          'never self-granted.',
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['username', 'password', 'role'],
          properties: {
            username: {
              type: 'string',
              pattern: USERNAME_PATTERN,
              maxLength: USERNAME_MAX_LENGTH,
              description: 'firstname.lastname, lowercase; hyphens allowed inside either name.',
            },
            password: {
              type: 'string',
              minLength: PASSWORD_MIN_LENGTH,
              maxLength: PASSWORD_MAX_LENGTH,
            },
            role: { type: 'string', enum: [...selfServiceRoles] },
          },
        },
        response: {
          201: authenticatedResponseSchema(selfServiceRoles),
          400: errorResponseSchema,
          409: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const violations = validateRegistration(request.body ?? {});
      if (violations.length > 0) {
        throw apiError(400, 'INVALID_REGISTRATION', violations.join(' '));
      }
      /* A guard for anything the schema refuses that the stated rules above do
         not describe, so the route can never answer 201 on a body its own
         document rejects. Note that an unknown property does not arrive here:
         Fastify's schema compiler strips it before the handler runs, which is
         this application-wide behaviour on every route, not a rule of this one. */
      if (request.validationError) {
        /*
         * Reached only for a shape the stated rules do not describe — a
         * single-element array that ajv unwraps after preValidation has had its
         * chance to trim, most concretely. The schema compiler's own wording
         * ("body/username must match pattern …") names an internal field path
         * and a raw regular expression, and the register screen renders
         * whatever comes back verbatim, so answer in the vocabulary the rest of
         * this route uses.
         */
        request.log.warn(
          { detail: request.validationError.message },
          'registration refused by the schema rather than by the stated rules',
        );
        throw apiError(400, 'INVALID_REGISTRATION', registrationMessages.usernameShape);
      }

      const username = normalizeUsername(request.body.username);
      const user = await options.store.createUser(
        username,
        await hashPassword(request.body.password),
        request.body.role,
      );

      return reply.code(201).send({
        accessToken: app.jwt.sign(
          { sub: user.id, username: user.username, role: user.role },
          { expiresIn: options.tokenTtlSeconds },
        ),
        tokenType: 'Bearer',
        user: { id: user.id, username: user.username, role: user.role },
      });
    },
  );
}
