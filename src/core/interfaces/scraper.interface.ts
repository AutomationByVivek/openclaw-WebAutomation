import { UUID, Result, JsonObject } from '../types/common.types';

// ─── Extraction types ─────────────────────────────────────────────────────────

export interface ExtractionConfig {
  selector:      string;
  attribute?:    string;
  transform?:    string;
  multiple?:     boolean;
  required?:     boolean;
}

export interface ExtractionResult<T = JsonObject> {
  data:      T;
  url:       string;
  timestamp: number;
  duration:  number;
}

export interface ExtractionMetadata {
  extractorId: UUID;
  url:         string;
  fields:      string[];
  duration:    number;
  retries:     number;
}

// ─── Scraper engine ───────────────────────────────────────────────────────────

export interface ScrapeRequest {
  url:      string;
  config:   Record<string, ExtractionConfig>;
  options?: ScrapeOptions;
}

export interface ScrapeOptions {
  timeout?:   number;
  retries?:   number;
  delay?:     number;
  waitFor?:   string;
  userAgent?: string;
}

export interface IScraperEngine {
  scrape<T = JsonObject>(request: ScrapeRequest): Promise<Result<ExtractionResult<T>>>;
  scrapeMany<T = JsonObject>(requests: ScrapeRequest[]): Promise<Result<ExtractionResult<T>[]>>;
  healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>>;
}

// ─── Output handler ───────────────────────────────────────────────────────────

export type OutputFormat = 'json' | 'csv' | 'xlsx' | 'ndjson' | 'parquet';

export interface OutputOptions {
  format:      OutputFormat;
  destination: string;
  append?:     boolean;
  compress?:   boolean;
}

export interface IOutputHandler {
  write<T>(data: T[], options: OutputOptions): Promise<Result<void>>;
  flush(): Promise<Result<void>>;
}

// ─── Rate limiter ─────────────────────────────────────────────────────────────

export interface RateLimiterOptions {
  requestsPerSecond: number;
  burstSize?:        number;
  perDomain?:        boolean;
}

export interface IRateLimiter {
  acquire(key?: string): Promise<Result<void>>;
  release(key?: string): void;
  stats(): { waiting: number; tokens: number };
}
