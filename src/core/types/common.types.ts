// ─── Primitives ───────────────────────────────────────────────────────────────

export type UUID       = string;
export type Timestamp  = number;
export type JsonValue  = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };
export type JsonObject = Record<string, JsonValue>;

// ─── Error codes ──────────────────────────────────────────────────────────────

export enum ErrorCode {
  // General
  UNKNOWN                  = 'UNKNOWN',
  INVALID_CONFIG           = 'INVALID_CONFIG',
  INITIALIZATION_FAILED    = 'INITIALIZATION_FAILED',
  NOT_INITIALIZED          = 'NOT_INITIALIZED',
  OPERATION_FAILED         = 'OPERATION_FAILED',
  TIMEOUT                  = 'TIMEOUT',
  CANCELLED                = 'CANCELLED',
  VALIDATION_FAILED        = 'VALIDATION_FAILED',

  // Framework lifecycle
  FRAMEWORK_ALREADY_RUNNING = 'FRAMEWORK_ALREADY_RUNNING',
  FRAMEWORK_SHUTDOWN_FAILED = 'FRAMEWORK_SHUTDOWN_FAILED',

  // Browser
  BROWSER_LAUNCH_FAILED    = 'BROWSER_LAUNCH_FAILED',
  BROWSER_CONTEXT_FAILED   = 'BROWSER_CONTEXT_FAILED',
  PAGE_NAVIGATION_FAILED   = 'PAGE_NAVIGATION_FAILED',
  PAGE_ACTION_FAILED       = 'PAGE_ACTION_FAILED',
  SCREENSHOT_FAILED        = 'SCREENSHOT_FAILED',
  POOL_EXHAUSTED           = 'POOL_EXHAUSTED',
  POOL_ACQUIRE_TIMEOUT     = 'POOL_ACQUIRE_TIMEOUT',

  // Scraper / extraction
  EXTRACTION_FAILED        = 'EXTRACTION_FAILED',
  SELECTOR_NOT_FOUND       = 'SELECTOR_NOT_FOUND',
  PARSE_ERROR              = 'PARSE_ERROR',
  RATE_LIMITED             = 'RATE_LIMITED',
  BLOCKED                  = 'BLOCKED',
  CAPTCHA_DETECTED         = 'CAPTCHA_DETECTED',

  // Workflow
  WORKFLOW_PARSE_ERROR     = 'WORKFLOW_PARSE_ERROR',
  WORKFLOW_STEP_FAILED     = 'WORKFLOW_STEP_FAILED',
  WORKFLOW_NOT_FOUND       = 'WORKFLOW_NOT_FOUND',
  CIRCULAR_DEPENDENCY      = 'CIRCULAR_DEPENDENCY',

  // Plugin
  PLUGIN_LOAD_FAILED       = 'PLUGIN_LOAD_FAILED',
  PLUGIN_INIT_FAILED       = 'PLUGIN_INIT_FAILED',
  PLUGIN_NOT_FOUND         = 'PLUGIN_NOT_FOUND',
  PLUGIN_ERROR             = 'PLUGIN_ERROR',
  CAPABILITY_NOT_FOUND     = 'CAPABILITY_NOT_FOUND',

  // Queue / scheduler
  QUEUE_FULL               = 'QUEUE_FULL',
  QUEUE_ERROR              = 'QUEUE_ERROR',
  SCHEDULE_PARSE_ERROR     = 'SCHEDULE_PARSE_ERROR',

  // Output / storage
  OUTPUT_WRITE_FAILED      = 'OUTPUT_WRITE_FAILED',
  STORAGE_ERROR            = 'STORAGE_ERROR',
  SERIALIZATION_FAILED     = 'SERIALIZATION_FAILED',
}

// ─── Result metadata ──────────────────────────────────────────────────────────

export interface ResultMetadata {
  operationId: string;
  startTime:   Timestamp;
  endTime:     Timestamp;
  duration:    number;    // ms
  retryCount:  number;
}

// ─── Result error payload ─────────────────────────────────────────────────────

export interface ResultError {
  code:     ErrorCode;
  message:  string;
  details?: string;
  stack?:   string;
  cause?:   unknown;
}

// ─── Discriminated Result union ───────────────────────────────────────────────
// IMPORTANT: Both branches include BOTH data and error fields (one undefined).
// This makes narrowing clean and prevents the TS2322 "missing field" errors.

export interface SuccessResult<T> {
  success:  true;
  data:     T;
  error:    undefined;
  metadata: ResultMetadata;
}

// _T is intentionally kept for the Result<T> discriminated union to work correctly.
// The underscore prefix suppresses TS6133 "unused type parameter" under noUnusedLocals.
export interface FailureResult<_T> {
  success:  false;
  data:     undefined;
  error:    ResultError;
  metadata: ResultMetadata;
}

export type Result<T = void> = SuccessResult<T> | FailureResult<T>;

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PaginationOptions {
  page:     number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items:    T[];
  total:    number;
  page:     number;
  pageSize: number;
  hasNext:  boolean;
}

// ─── Validation primitives ────────────────────────────────────────────────────

export type ValidationRule<T = unknown> = (value: T) => string | null;

export interface ValidationResult {
  valid:  boolean;
  errors: string[];
}

// ─── Event primitives ─────────────────────────────────────────────────────────

export type EventHandler<T = unknown> = (payload: T) => void | Promise<void>;

export interface EventEmitterLike {
  on(event: string, handler: EventHandler): void;
  off(event: string, handler: EventHandler): void;
  emit(event: string, payload?: unknown): void;
}

// ─── Transform helpers ────────────────────────────────────────────────────────

export type TransformCondition<T = unknown> = (value: T) => boolean;
export type Transformer<TIn = unknown, TOut = unknown> = (value: TIn) => TOut | Promise<TOut>;

// ─── Shared named error classes ───────────────────────────────────────────────
// Defined here so interfaces/errors can import without circular deps.

export class ExtractionError extends Error {
  constructor(
    message: string,
    public readonly code: ErrorCode = ErrorCode.EXTRACTION_FAILED,
    public readonly details?: string,
  ) {
    super(message);
    this.name = 'ExtractionError';
  }
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly violations: string[],
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}
