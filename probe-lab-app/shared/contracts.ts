/*
 * Shared DTO contracts for the lightweight yieldWerx PROBE Lab practice app.
 * A slimmed-down mirror of packages/contracts in the real app — same field
 * names and error codes so PROBE scenarios transfer.
 */

/**
 * The largest page number a paged route accepts.
 *
 * The bound is load-bearing, not cosmetic. `page` carried a minimum and no
 * maximum, so a value beyond the safe-integer range passed schema validation,
 * reached SQLite as an OFFSET, and came back `SQLITE_MISMATCH` — a 500 that any
 * authenticated caller could produce with a query string. Found by the schema
 * fuzzer (`npm run security:schema`), which generates exactly the large
 * integers a hand-written case does not think to try.
 *
 * A million pages is far beyond any dataset this application will hold, and
 * keeps `(page - 1) * pageSize` comfortably inside the safe-integer range.
 */
export const MAX_PAGE = 1_000_000;

export const userRoles = ['viewer', 'dev', 'qa', 'admin'] as const;
export type UserRole = (typeof userRoles)[number];

export const uploadStatuses = [
  'Queued',
  'Parsing',
  'Succeeded',
  'Completed with errors',
  'Rejected',
] as const;
export type UploadStatus = (typeof uploadStatuses)[number];
export const uploadHistoryStatuses = [
  'Succeeded',
  'Completed with errors',
  'Rejected',
] as const satisfies readonly UploadStatus[];

export const serviceStatuses = ['ok', 'degraded'] as const;
export type ServiceStatus = (typeof serviceStatuses)[number];

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: UserRole;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  user: AuthenticatedUser;
}

/*
 * Self-service registration.
 *
 * `selfServiceRoles` is the entire allow-list, and it is deliberately NOT
 * derived from `userRoles`: `admin` and `viewer` must stay unreachable from an
 * unauthenticated endpoint, and a role added to `userRoles` later must not
 * silently become self-grantable. The route schema's enum, the route handler's
 * check, and the screen's choices all read this one constant, so widening it is
 * one visible edit instead of three that can drift apart.
 */
export const selfServiceRoles = ['dev', 'qa'] as const satisfies readonly UserRole[];
export type SelfServiceRole = (typeof selfServiceRoles)[number];

/**
 * firstname.lastname, lowercase, hyphens allowed inside either name.
 * Held as a string because it is also the JSON-schema `pattern` that generates
 * the served API document — one definition, so validation and the document
 * cannot disagree about what the route accepts.
 */
export const USERNAME_PATTERN = '^[a-z]+(-[a-z]+)*\\.[a-z]+(-[a-z]+)*$';
export const USERNAME_MAX_LENGTH = 128;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 256;

const usernamePattern = new RegExp(USERNAME_PATTERN, 'u');

/*
 * Refusal messages are constants, not literals inside handlers: the service and
 * the screen must not spell the same refusal two ways, and a message's exact
 * wording and punctuation are part of the contract a test asserts on.
 */
export const registrationMessages = {
  usernameShape:
    'The username must be firstname.lastname in lowercase letters — hyphens are allowed inside a name, for example mary-jane.chen.',
  usernameLength: `The username must be ${USERNAME_MAX_LENGTH} characters or fewer.`,
  passwordLength: `The password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`,
  roleChoice: `The role must be ${selfServiceRoles.join(' or ')}.`,
  usernameTaken: 'That username is already taken. Choose another, or sign in instead.',
  selfServiceScope:
    'Signing up grants the dev or qa role. The admin account is set up by the lab owner, never self-served.',
} as const;

export interface RegisterRequest {
  username: string;
  password: string;
  role: SelfServiceRole;
}

/** Registering signs the new account in, so it answers exactly like login. */
export type RegisterResponse = LoginResponse;

/**
 * Every violation in one pass, so a caller fixes the whole form in one round
 * trip instead of meeting the next problem after each submit.
 *
 * Accepts `unknown` fields because it validates the raw request body on the
 * service side and typed form state on the client side, from one definition.
 *
 * @param input - Candidate registration fields, from any source.
 * @returns Each violated rule's message; empty when the input is acceptable.
 */
export function validateRegistration(input: {
  username?: unknown;
  password?: unknown;
  role?: unknown;
}): string[] {
  const violations: string[] = [];
  const username = typeof input.username === 'string' ? input.username.trim() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  // Length first, and the pattern only within a bounded string: an over-long
  // value is reported as over-long rather than as the wrong shape, and the
  // regular expression never runs over an unbounded input.
  /* Code points, for the same reason the password check counts them: ajv's
     maxLength counts code points and String.length counts UTF-16 code units,
     and a refusal message that states a false length is still a false
     statement, even where the pattern would reject the value anyway. */
  if ([...username].length > USERNAME_MAX_LENGTH) {
    violations.push(registrationMessages.usernameLength);
  } else if (!usernamePattern.test(username)) {
    violations.push(registrationMessages.usernameShape);
  }

  /*
   * Code points, not UTF-16 code units, because that is what the route schema's
   * minLength and maxLength count. `password.length` disagrees for any astral
   * character: a three-emoji password is 6 code units and passed here while the
   * schema saw 3 and refused it — which surfaced the schema compiler's own
   * message ("body/password must NOT have fewer than 6 characters") to the
   * person filling the form, and dropped this violation from the list when
   * another rule had already failed.
   */
  const passwordLength = [...password].length;
  if (passwordLength < PASSWORD_MIN_LENGTH || passwordLength > PASSWORD_MAX_LENGTH) {
    violations.push(registrationMessages.passwordLength);
  }

  if (!(selfServiceRoles as readonly unknown[]).includes(input.role)) {
    violations.push(registrationMessages.roleChoice);
  }

  return violations;
}

/** The trimmed username a successful registration stores. */
export function normalizeUsername(username: string): string {
  return username.trim();
}

export interface ReferenceValue {
  id: string;
  code: string;
  name: string;
}

export interface HealthResponse {
  service: string;
  status: ServiceStatus;
  timestamp: string;
  version: string;
}

export interface ReadinessResponse extends HealthResponse {
  dependencies: {
    database: 'available' | 'unavailable';
  };
}

export interface UploadSummary {
  id: string;
  fileName: string;
  device: string;
  testProgram: string;
  lot: string | null;
  wafer: number | null;
  waferSequence: number | null;
  status: UploadStatus;
  rowsRead: number;
  rowsAccepted: number;
  rowsRejected: number;
  submittedBy: string;
  submittedAt: string;
  terminalMessage: string | null;
}

export interface UploadSubmissionResponse {
  uploadId: string;
  status: 'Queued';
}

export interface UploadErrorRecord {
  id: number;
  rowNumber: number;
  column: string;
  code: string;
  message: string;
  rawText: string;
}

export interface UploadErrorPage {
  items: UploadErrorRecord[];
  page: number;
  pageSize: number;
  total: number;
}

export interface UploadHistoryPage {
  items: UploadSummary[];
  page: number;
  pageSize: number;
  total: number;
}

export interface DieRecord {
  dieId: number;
  x: number;
  y: number;
  hardBin: number;
  hardBinName?: string | null;
  softBin: number;
  softBinName?: string | null;
  passFailFlag: 'P' | 'F';
}

/*
 * Which way the source file says its die coordinates grow.
 *
 * ATDF states it in the WCR record (POS_X = L or R, POS_Y = U or D); a CSV has
 * no way to state it at all. `null` therefore means undeclared, which is not
 * the same as a declared `right`/`down` — a wafer map draws an undeclared frame
 * the way it always has, and says that it assumed it.
 */
export const positiveXDirections = ['left', 'right'] as const;
export type PositiveXDirection = (typeof positiveXDirections)[number];
export const positiveYDirections = ['up', 'down'] as const;
export type PositiveYDirection = (typeof positiveYDirections)[number];

export interface DieCoordinateFrame {
  positiveX: PositiveXDirection | null;
  positiveY: PositiveYDirection | null;
}

export interface WaferSummary {
  waferSequence: number;
  lot: string;
  waferNumber: number;
  device: string;
  testProgram: string;
  partCount: number;
  passCount: number;
  yield: number;
  finishTime: string;
}

export interface WaferDetail extends WaferSummary, DieCoordinateFrame {
  uploadId: string;
  dies: DieRecord[];
}

export interface WaferPage {
  items: WaferSummary[];
  page: number;
  pageSize: number;
  total: number;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

// ---- Bin Pareto report (single-wafer scope) ----
export const reportBinTypes = ['Hard Bin', 'Soft Bin'] as const;
export type ReportBinType = (typeof reportBinTypes)[number];
export const reportBinSpecifications = ['All Bins', 'Failed Bins Only', 'Custom'] as const;
export type ReportBinSpecification = (typeof reportBinSpecifications)[number];
export const reportSortValues = ['Bin Occurrence', 'Bin Number'] as const;
export type ReportSortBy = (typeof reportSortValues)[number];

export interface BinParetoOptions {
  binType: ReportBinType;
  specifyBins: ReportBinSpecification;
  customBins: number[];
  sortBy: ReportSortBy;
}

export interface BinParetoBin {
  binNumber: number;
  binName: string;
  dieCount: number;
  binPercentage: number;
  cumulativePercentage: number;
}

export interface BinParetoHeader {
  waferSequence: number;
  lot: string;
  waferNumber: number;
  device: string;
  testProgram: string;
  totalDies: number;
  passCount: number;
  yield: number;
}

export interface BinParetoResponse {
  header: BinParetoHeader;
  bins: BinParetoBin[];
  options: BinParetoOptions;
}

// ---- Cluster detection (contiguous fail-die components) ----
export const signatureAdjacencies = ['4-way', '8-way'] as const;
export type SignatureAdjacency = (typeof signatureAdjacencies)[number];

export interface ClusterDetectionOptions {
  adjacency: SignatureAdjacency;
  minimumConnectedDies: number;
}

export interface DetectedCluster {
  ordinal: number;
  dieCount: number;
  coordinates: Array<{ x: number; y: number }>;
}

export interface ClusterDetectionResult {
  waferSequence: number;
  adjacency: SignatureAdjacency;
  minimumConnectedDies: number;
  clustersFound: number;
  clusters: DetectedCluster[];
}

// ---- Cluster detection summary (aggregate over the latest wafers) ----
export interface ClusterDetectionWaferSummary {
  waferSequence: number;
  lot: string;
  waferNumber: number;
  yield: number;
  clustersFound: number;
  largestClusterDies: number;
}

export interface ClusterDetectionSummary {
  adjacency: SignatureAdjacency;
  minimumConnectedDies: number;
  wafersAnalyzed: number;
  wafersWithClusters: number;
  totalClusters: number;
  largestClusterDies: number;
  wafers: ClusterDetectionWaferSummary[];
}

// ---- Lightweight wafer-signature matching (fixed reference patterns) ----
export const signatureMatchStatuses = ['matched', 'no-close-match', 'insufficient-data'] as const;
export type SignatureMatchStatus = (typeof signatureMatchStatuses)[number];

export interface SignatureMatchCandidate {
  referenceKey: string;
  label: string;
  summary: string;
  matchScore: number;
}

export interface SignatureMatchAnalytics {
  failureRate: number;
  radialFailureRates: {
    center: number;
    middle: number;
    edge: number;
  };
  spatialLinearity: number;
  clusteredFailureShare: number;
  largestClusterShare: number;
  dominantFailBinShare: number;
}

export interface SignatureMatchResponse {
  waferSequence: number;
  status: SignatureMatchStatus;
  threshold: number;
  totalDies: number;
  failureDies: number;
  bestMatch: SignatureMatchCandidate | null;
  alternatives: SignatureMatchCandidate[];
  evidence: string[];
  analytics: SignatureMatchAnalytics;
  matcher: {
    algorithm: 'weighted-pattern-distance';
    version: '1.0';
    referenceCount: number;
  };
  disclaimer: string;
}

/** One wafer in the optional Sample wafers set, with whether it is loaded. */
export interface SampleWaferState {
  key: string;
  lot: string;
  waferNumber: number;
  title: string;
  summary: string;
  dieCount: number;
  rejectedRows: number;
  loaded: boolean;
  waferSequence: number | null;
}

export interface SampleDataStatus {
  wafers: SampleWaferState[];
  loadedCount: number;
}

export const productBrand = {
  company: 'yieldWerx',
  name: 'yieldWerx PROBE Lab',
  shortName: 'PROBE Lab',
  subtitle: 'Hands-on PROBE practice for Dev and QA',
  slug: 'yieldwerx-probe-lab',
} as const;

/** Independently visible build versions for the browser app and HTTP API. */
export const productVersions = {
  ui: '0.1.0',
  api: '0.1.0',
} as const;
