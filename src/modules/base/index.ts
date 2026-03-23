import { v4 as uuidv4 } from 'uuid';
import {
  UUID,
  Result,
  ResultMetadata,
  ResultError,
  ErrorCode,
  EventHandler,
} from '../../core/types/common.types';

// ─── Result factory helpers ───────────────────────────────────────────────────

export function buildMeta(
  operationId: string,
  startTime: number,
  retryCount = 0,
): ResultMetadata {
  const endTime = Date.now();
  return { operationId, startTime, endTime, duration: endTime - startTime, retryCount };
}

export function createSuccess<T>(data: T, meta?: ResultMetadata): Result<T> {
  const opId = uuidv4();
  const now  = Date.now();
  return {
    success:  true,
    data,
    error:    undefined,
    metadata: meta ?? buildMeta(opId, now),
  };
}

export function createFailure<T>(error: ResultError, meta?: ResultMetadata): Result<T> {
  const opId = uuidv4();
  const now  = Date.now();
  return {
    success:  false,
    data:     undefined,
    error,
    metadata: meta ?? buildMeta(opId, now),
  };
}

export function failFromError<T>(
  err: unknown,
  code: ErrorCode,
  meta?: ResultMetadata,
): Result<T> {
  const e = err instanceof Error ? err : new Error(String(err));
  return createFailure<T>({ code, message: e.message, stack: e.stack }, meta);
}

// ─── Module status ────────────────────────────────────────────────────────────

export enum ModuleStatus {
  UNINITIALIZED = 'UNINITIALIZED',
  INITIALIZING  = 'INITIALIZING',
  READY         = 'READY',
  ERROR         = 'ERROR',
  DESTROYED     = 'DESTROYED',
}

// ─── BaseModule ───────────────────────────────────────────────────────────────

export abstract class BaseModule<TConfig = Record<string, unknown>> {
  readonly id: UUID = uuidv4();

  protected _status: ModuleStatus = ModuleStatus.UNINITIALIZED;

  // Named _moduleConfig (not `config`) so subclasses can expose their own
  // `get config()` accessor without TypeScript TS2611 accessor-vs-property clash.
  protected _moduleConfig!: TConfig;

  private readonly _listeners = new Map<string, Set<EventHandler>>();

  // ─── Abstract contract ──────────────────────────────────────────────────────

  abstract get name(): string;
  protected abstract onInitialize(config: TConfig): Promise<void>;
  protected abstract onDestroy(): Promise<void>;

  // ─── Lifecycle ──────────────────────────────────────────────────────────────

  async initialize(config: TConfig): Promise<Result<void>> {
    const opId  = uuidv4();
    const start = Date.now();

    if (this._status === ModuleStatus.READY) {
      return createSuccess<void>(undefined, buildMeta(opId, start));
    }

    this._status = ModuleStatus.INITIALIZING;
    try {
      this._moduleConfig = config;
      await this.onInitialize(config);
      this._status = ModuleStatus.READY;
      return createSuccess<void>(undefined, buildMeta(opId, start));
    } catch (err) {
      this._status = ModuleStatus.ERROR;
      return failFromError<void>(err, ErrorCode.INITIALIZATION_FAILED, buildMeta(opId, start));
    }
  }

  async destroy(): Promise<Result<void>> {
    const opId  = uuidv4();
    const start = Date.now();
    try {
      await this.onDestroy();
      this._status = ModuleStatus.DESTROYED;
      this._listeners.clear();
      return createSuccess<void>(undefined, buildMeta(opId, start));
    } catch (err) {
      return failFromError<void>(err, ErrorCode.OPERATION_FAILED, buildMeta(opId, start));
    }
  }

  // ─── Health check — canonical shape ──────────────────────────────────────────
  // Returns { healthy: boolean; issues: string[] }.
  // Framework.healthCheck() MUST match this exact return type.

  async healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>> {
    const opId  = uuidv4();
    const start = Date.now();
    const issues: string[] = [];

    if (this._status !== ModuleStatus.READY) {
      issues.push(`Module "${this.name}" is not ready (status: ${this._status})`);
    }

    return createSuccess(
      { healthy: issues.length === 0, issues },
      buildMeta(opId, start),
    );
  }

  // ─── Event bus ───────────────────────────────────────────────────────────────

  on(event: string, handler: EventHandler): void {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set());
    this._listeners.get(event)!.add(handler);
  }

  off(event: string, handler: EventHandler): void {
    this._listeners.get(event)?.delete(handler);
  }

  protected emit(event: string, payload?: unknown): void {
    this._listeners.get(event)?.forEach((h) => void h(payload));
  }

  // ─── Guards ──────────────────────────────────────────────────────────────────

  protected assertReady(): void {
    if (this._status !== ModuleStatus.READY) {
      throw new Error(`Module "${this.name}" is not ready (status: ${this._status})`);
    }
  }

  getStatus(): ModuleStatus {
    return this._status;
  }
}
