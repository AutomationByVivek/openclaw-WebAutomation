import { ErrorCode } from '../types/common.types';

// ─── Base framework error ─────────────────────────────────────────────────────

export class FrameworkError extends Error {
  constructor(
    message: string,
    public readonly code: ErrorCode,
    public readonly details?: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'FrameworkError';
    // Restore prototype chain in ES5 transpile environments
    Object.setPrototypeOf(this, new.target.prototype);
  }

  toJSON() {
    return {
      name:    this.name,
      code:    this.code,
      message: this.message,
      details: this.details,
      stack:   this.stack,
    };
  }
}

// ─── Domain-specific errors ───────────────────────────────────────────────────

export class BrowserError extends FrameworkError {
  constructor(message: string, code = ErrorCode.BROWSER_LAUNCH_FAILED, details?: string) {
    super(message, code, details);
    this.name = 'BrowserError';
  }
}

export class NavigationError extends FrameworkError {
  constructor(public readonly url: string, message: string, details?: string) {
    super(message, ErrorCode.PAGE_NAVIGATION_FAILED, details);
    this.name = 'NavigationError';
  }
}

export class PoolError extends FrameworkError {
  constructor(message: string, code = ErrorCode.POOL_EXHAUSTED, details?: string) {
    super(message, code, details);
    this.name = 'PoolError';
  }
}

export class WorkflowError extends FrameworkError {
  constructor(
    message: string,
    code = ErrorCode.WORKFLOW_STEP_FAILED,
    public readonly stepId?: string,
    details?: string,
  ) {
    super(message, code, details);
    this.name = 'WorkflowError';
  }
}

export class PluginError extends FrameworkError {
  constructor(
    message: string,
    code = ErrorCode.PLUGIN_ERROR,
    public readonly pluginId?: string,
    details?: string,
  ) {
    super(message, code, details);
    this.name = 'PluginError';
  }
}

export class ConfigError extends FrameworkError {
  constructor(message: string, details?: string) {
    super(message, ErrorCode.INVALID_CONFIG, details);
    this.name = 'ConfigError';
  }
}

export class TimeoutError extends FrameworkError {
  constructor(
    public readonly operation: string,
    public readonly limitMs: number,
    details?: string,
  ) {
    super(`Operation "${operation}" timed out after ${limitMs}ms`, ErrorCode.TIMEOUT, details);
    this.name = 'TimeoutError';
  }
}

// ─── Guard helper ─────────────────────────────────────────────────────────────

export function isFrameworkError(err: unknown): err is FrameworkError {
  return err instanceof FrameworkError;
}
