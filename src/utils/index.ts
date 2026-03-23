import { v4 as uuidv4 } from 'uuid';
import {
  UUID,
  Result,
  ResultMetadata,
  ResultError,
  ErrorCode,
} from '../core/types/common.types';

// ─── ID generation ────────────────────────────────────────────────────────────

export function generateId(): UUID {
  return uuidv4();
}

export function timestamp(): number {
  return Date.now();
}

// ─── Result metadata builder ──────────────────────────────────────────────────

export function buildResultMeta(
  operationId: string,
  startTime: number,
  retryCount = 0,
): ResultMetadata {
  const endTime = Date.now();
  return { operationId, startTime, endTime, duration: endTime - startTime, retryCount };
}

// ─── Result constructors ──────────────────────────────────────────────────────
// FIX TS2322: both branches include ALL required fields.
// SuccessResult requires `error: undefined`; FailureResult requires `data: undefined`.

export function createSuccess<T>(data: T, meta?: Partial<ResultMetadata>): Result<T> {
  const opId = uuidv4();
  const now  = Date.now();
  return {
    success:  true,
    data,
    error:    undefined,
    metadata: {
      operationId: meta?.operationId ?? opId,
      startTime:   meta?.startTime   ?? now,
      endTime:     meta?.endTime     ?? now,
      duration:    meta?.duration    ?? 0,
      retryCount:  meta?.retryCount  ?? 0,
    },
  };
}

export function createFailure<T>(error: ResultError, meta?: Partial<ResultMetadata>): Result<T> {
  const opId = uuidv4();
  const now  = Date.now();
  return {
    success:  false,
    data:     undefined,
    error,
    metadata: {
      operationId: meta?.operationId ?? opId,
      startTime:   meta?.startTime   ?? now,
      endTime:     meta?.endTime     ?? now,
      duration:    meta?.duration    ?? 0,
      retryCount:  meta?.retryCount  ?? 0,
    },
  };
}

/** Convenience: wrap a caught exception into a FailureResult. */
export function failFromCatch<T>(err: unknown, code: ErrorCode): Result<T> {
  const e = err instanceof Error ? err : new Error(String(err));
  return createFailure<T>({ code, message: e.message, stack: e.stack });
}

// ─── withResult — safe async wrapper ─────────────────────────────────────────

export async function withResult<T>(
  fn: () => Promise<T>,
  errorCode: ErrorCode = ErrorCode.OPERATION_FAILED,
): Promise<Result<T>> {
  const opId  = uuidv4();
  const start = Date.now();
  try {
    const data = await fn();
    return {
      success:  true,
      data,
      error:    undefined,
      metadata: buildResultMeta(opId, start),
    };
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    return {
      success:  false,
      data:     undefined,
      error:    { code: errorCode, message: e.message, stack: e.stack },
      metadata: buildResultMeta(opId, start),
    };
  }
}

// ─── withRetry ────────────────────────────────────────────────────────────────

export interface RetryOptions {
  attempts:    number;
  baseDelayMs: number;
  backoff?:    'linear' | 'exponential';
  onRetry?:    (attempt: number, error: ResultError) => void;
}

export async function withRetry<T>(
  fn: () => Promise<Result<T>>,
  opts: RetryOptions,
): Promise<Result<T>> {
  const opId  = uuidv4();
  const start = Date.now();
  let   last: Result<T> = createFailure({ code: ErrorCode.OPERATION_FAILED, message: 'No attempts made' });

  for (let i = 0; i < opts.attempts; i++) {
    last = await fn();
    if (last.success) return last;

    if (!last.success) opts.onRetry?.(i + 1, last.error);

    if (i < opts.attempts - 1) {
      const delay = opts.backoff === 'exponential'
        ? opts.baseDelayMs * 2 ** i
        : opts.baseDelayMs;
      await sleep(delay);
    }
  }

  if (!last.success) {
    return {
      ...last,
      metadata: {
        ...last.metadata,
        operationId: opId,
        startTime:   start,
        retryCount:  opts.attempts - 1,
      },
    };
  }

  return last;
}

// ─── Timing ───────────────────────────────────────────────────────────────────

// setTimeout is available via DOM lib (added to tsconfig)
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Object utilities ─────────────────────────────────────────────────────────

export function deepMerge<T extends Record<string, unknown>>(
  base: T,
  overrides: Partial<T>,
): T {
  const result = { ...base };
  for (const key of Object.keys(overrides) as (keyof T)[]) {
    const ov = overrides[key];
    if (ov !== undefined && ov !== null && typeof ov === 'object' && !Array.isArray(ov)) {
      result[key] = deepMerge(
        (result[key] ?? {}) as Record<string, unknown>,
        ov as Record<string, unknown>,
      ) as T[keyof T];
    } else if (ov !== undefined) {
      result[key] = ov as T[keyof T];
    }
  }
  return result;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}

// ─── URL utilities ────────────────────────────────────────────────────────────

// URL is available via DOM lib (added to tsconfig)
export function isValidUrl(raw: string): boolean {
  try {
    new URL(raw);
    return true;
  } catch {
    return false;
  }
}

export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch {
    return raw;
  }
}

// ─── Array utilities ──────────────────────────────────────────────────────────

export function chunk<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) result.push(arr.slice(i, i + size));
  return result;
}

export function dedupe<T>(arr: T[], key?: (item: T) => unknown): T[] {
  if (!key) return [...new Set(arr)];
  const seen = new Set<unknown>();
  return arr.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
