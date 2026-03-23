import { UUID, JsonObject } from './common.types';

// ─── Framework lifecycle state ────────────────────────────────────────────────

export enum FrameworkState {
  IDLE         = 'IDLE',
  INITIALIZING = 'INITIALIZING',
  RUNNING      = 'RUNNING',
  PAUSED       = 'PAUSED',
  SHUTTING_DOWN = 'SHUTTING_DOWN',
  ERROR        = 'ERROR',
}

// ─── Sub-config wrapper types ─────────────────────────────────────────────────
// Each section of FrameworkConfig is also exported standalone so modules
// can accept only the slice they need (loose coupling).

export interface BrowserConfigWrapper {
  headless:          boolean;
  executablePath?:   string;
  args?:             string[];
  timeout:           number;      // ms, default 30_000
  viewport?:         { width: number; height: number };
  userAgent?:        string;
  stealth:           boolean;
  poolSize:          number;
  idleTimeout:       number;      // ms before idle page is recycled
}

export interface ScraperConfigWrapper {
  concurrency:       number;
  requestDelay:      number;      // ms between requests
  retryAttempts:     number;
  retryDelay:        number;      // ms base delay (exponential backoff applied)
  timeout:           number;
  followRedirects:   boolean;
  maxDepth:          number;
  respectRobotsTxt:  boolean;
}

export interface WorkflowConfigWrapper {
  directory:         string;      // path to .yaml workflow files
  hotReload:         boolean;
  maxConcurrentRuns: number;
  defaultTimeout:    number;
}

export interface SchedulerConfigWrapper {
  enabled:           boolean;
  timezone:          string;      // IANA tz, e.g. 'Asia/Kolkata'
  maxConcurrentJobs: number;
}

export interface QueueConfigWrapper {
  redisUrl:          string;
  maxJobsPerWorker:  number;
  defaultJobTimeout: number;
  retainCompletedFor: number;     // ms
}

export interface PluginConfigWrapper {
  directory:         string;
  autoLoad:          boolean;
  allowlist?:        string[];    // if set, only named plugins are loaded
}

export interface DatabaseConfigWrapper {
  url:               string;
  poolMin:           number;
  poolMax:           number;
  ssl:               boolean;
}

export interface CacheConfigWrapper {
  redisUrl:          string;
  ttlDefault:        number;      // ms
  maxKeys:           number;
}

export interface StorageConfigWrapper {
  provider:          'local' | 's3' | 'gcs';
  basePath:          string;
  bucketName?:       string;
  region?:           string;
}

// ─── Top-level framework config ───────────────────────────────────────────────

export interface FrameworkConfig {
  name:       string;
  version:    string;
  env:        'development' | 'staging' | 'production';
  debug:      boolean;
  logLevel:   'debug' | 'info' | 'warn' | 'error';

  browser:    BrowserConfigWrapper;
  scraper:    ScraperConfigWrapper;
  workflow:   WorkflowConfigWrapper;
  scheduler:  SchedulerConfigWrapper;
  queue:      QueueConfigWrapper;
  plugin:     PluginConfigWrapper;
  database:   DatabaseConfigWrapper;
  cache:      CacheConfigWrapper;
  storage:    StorageConfigWrapper;

  // Freeform extension point — validated by Zod schema at runtime
  extensions?: JsonObject;
}

// ─── Framework health snapshot ────────────────────────────────────────────────

export interface FrameworkHealthSnapshot {
  healthy:    boolean;
  issues:     string[];           // human-readable issue descriptions
  state:      FrameworkState;
  timestamp:  number;
  uptime:     number;             // ms since initialization
  modules:    Record<UUID, { name: string; healthy: boolean; issues: string[] }>;
}

// ─── Helper: generate a short UUID (v4-like, no external dep) ─────────────────

export function generateId(): UUID {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
