import { UUID, Result } from '../types/common.types';

// ─── Page abstraction ─────────────────────────────────────────────────────────

export interface IPage {
  id:    UUID;
  url(): Promise<string>;
  navigate(url: string, options?: NavigateOptions): Promise<Result<void>>;
  click(selector: string, options?: ActionOptions): Promise<Result<void>>;
  type(selector: string, text: string, options?: ActionOptions): Promise<Result<void>>;
  select(selector: string, value: string): Promise<Result<void>>;
  waitFor(selector: string, options?: WaitOptions): Promise<Result<void>>;
  evaluate<T>(fn: string | ((...args: unknown[]) => T), ...args: unknown[]): Promise<Result<T>>;
  screenshot(options?: ScreenshotOptions): Promise<Result<Buffer>>;
  content(): Promise<Result<string>>;
  close(): Promise<Result<void>>;
}

// ─── Option types ─────────────────────────────────────────────────────────────

export interface NavigateOptions {
  timeout?:   number;
  waitUntil?: 'load' | 'domcontentloaded' | 'networkidle';
}

export interface ActionOptions {
  timeout?:  number;
  delay?:    number;
  force?:    boolean;
}

export interface WaitOptions {
  timeout?: number;
  state?:   'visible' | 'hidden' | 'attached' | 'detached';
}

export interface ScreenshotOptions {
  fullPage?: boolean;
  type?:     'png' | 'jpeg';
  quality?:  number;
  path?:     string;
}

// ─── Pool + manager ───────────────────────────────────────────────────────────

export interface BrowserPoolStats {
  total:    number;
  idle:     number;
  busy:     number;
  waiting:  number;
}

export interface IBrowserPool {
  acquire(timeout?: number): Promise<Result<IPage>>;
  release(page: IPage): Promise<Result<void>>;
  stats(): BrowserPoolStats;
  drain(): Promise<Result<void>>;
}

export interface IBrowserManager {
  initialize(): Promise<Result<void>>;
  getPool(): IBrowserPool;
  createPage(): Promise<Result<IPage>>;
  shutdown(): Promise<Result<void>>;
  healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>>;
}
