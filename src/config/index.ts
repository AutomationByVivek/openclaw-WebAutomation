import { z } from 'zod';
import { readFileSync } from 'fs';
import { parse as parseYaml } from 'yaml';
import { config as loadDotenv } from 'dotenv';

import type {
  FrameworkConfig,
  BrowserConfigWrapper,
  ScraperConfigWrapper,
  WorkflowConfigWrapper,
  SchedulerConfigWrapper,
  QueueConfigWrapper,
  PluginConfigWrapper,
  DatabaseConfigWrapper,
  CacheConfigWrapper,
  StorageConfigWrapper,
} from '../core/types/framework.types';
import { ConfigError } from '../core/errors';

// ─── Zod schema ───────────────────────────────────────────────────────────────

const BrowserSchema = z.object({
  headless:       z.boolean().default(true),
  executablePath: z.string().optional(),
  args:           z.array(z.string()).default([]),
  timeout:        z.number().positive().default(30_000),
  viewport:       z.object({ width: z.number(), height: z.number() }).optional(),
  userAgent:      z.string().optional(),
  stealth:        z.boolean().default(true),
  poolSize:       z.number().int().positive().default(5),
  idleTimeout:    z.number().positive().default(60_000),
});

const ScraperSchema = z.object({
  concurrency:      z.number().int().positive().default(3),
  requestDelay:     z.number().nonnegative().default(1_000),
  retryAttempts:    z.number().int().nonnegative().default(3),
  retryDelay:       z.number().positive().default(2_000),
  timeout:          z.number().positive().default(30_000),
  followRedirects:  z.boolean().default(true),
  maxDepth:         z.number().int().positive().default(5),
  respectRobotsTxt: z.boolean().default(true),
});

const WorkflowSchema = z.object({
  directory:         z.string().default('./workflows'),
  hotReload:         z.boolean().default(false),
  maxConcurrentRuns: z.number().int().positive().default(10),
  defaultTimeout:    z.number().positive().default(300_000),
});

const SchedulerSchema = z.object({
  enabled:           z.boolean().default(true),
  timezone:          z.string().default('UTC'),
  maxConcurrentJobs: z.number().int().positive().default(5),
});

const QueueSchema = z.object({
  redisUrl:           z.string().default('redis://localhost:6379'),
  maxJobsPerWorker:   z.number().int().positive().default(10),
  defaultJobTimeout:  z.number().positive().default(60_000),
  retainCompletedFor: z.number().positive().default(86_400_000),
});

const PluginSchema = z.object({
  directory: z.string().default('./plugins'),
  autoLoad:  z.boolean().default(true),
  allowlist: z.array(z.string()).optional(),
});

const DatabaseSchema = z.object({
  url:     z.string().default('postgresql://localhost:5432/openclaw'),
  poolMin: z.number().int().nonnegative().default(2),
  poolMax: z.number().int().positive().default(10),
  ssl:     z.boolean().default(false),
});

const CacheSchema = z.object({
  redisUrl:   z.string().default('redis://localhost:6379'),
  ttlDefault: z.number().positive().default(3_600_000),
  maxKeys:    z.number().int().positive().default(10_000),
});

const StorageSchema = z.object({
  provider:   z.enum(['local', 's3', 'gcs']).default('local'),
  basePath:   z.string().default('./data'),
  bucketName: z.string().optional(),
  region:     z.string().optional(),
});

const FrameworkConfigSchema = z.object({
  name:       z.string().default('openclaw-framework'),
  version:    z.string().default('1.0.0'),
  env:        z.enum(['development', 'staging', 'production']).default('development'),
  debug:      z.boolean().default(false),
  logLevel:   z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  browser:    BrowserSchema.optional().default({}),
  scraper:    ScraperSchema.optional().default({}),
  workflow:   WorkflowSchema.optional().default({}),
  scheduler:  SchedulerSchema.optional().default({}),
  queue:      QueueSchema.optional().default({}),
  plugin:     PluginSchema.optional().default({}),
  database:   DatabaseSchema.optional().default({}),
  cache:      CacheSchema.optional().default({}),
  storage:    StorageSchema.optional().default({}),
  extensions: z.record(z.unknown()).optional(),
});

// ─── ConfigManager ────────────────────────────────────────────────────────────

export class ConfigManager {
  private static _instance: ConfigManager | undefined;
  private _config: FrameworkConfig | undefined;

  private constructor() {}

  static getInstance(): ConfigManager {
    if (!ConfigManager._instance) {
      ConfigManager._instance = new ConfigManager();
    }
    return ConfigManager._instance;
  }

  /** Load from YAML file path, then overlay environment variables. */
  loadFromFile(filePath: string): FrameworkConfig {
    loadDotenv();
    let raw: unknown = {};
    try {
      const content = readFileSync(filePath, 'utf8');
      const ext = filePath.split('.').pop()?.toLowerCase();
      raw = ext === 'yaml' || ext === 'yml' ? parseYaml(content) : JSON.parse(content);
    } catch (err) {
      throw new ConfigError(`Cannot read config file: ${filePath}`, String(err));
    }
    return this._parseAndStore(raw);
  }

  /** Load defaults plus environment variable overrides only. */
  loadFromEnv(): FrameworkConfig {
    loadDotenv();
    return this._parseAndStore(this._overlayEnv({}));
  }

  /** Load from a plain object — useful in tests. */
  loadFromObject(partial: Partial<FrameworkConfig>): FrameworkConfig {
    return this._parseAndStore(partial);
  }

  get(): FrameworkConfig {
    if (!this._config) throw new ConfigError('Config not loaded — call load* before get()');
    return this._config;
  }

  private _parseAndStore(raw: unknown): FrameworkConfig {
    const result = FrameworkConfigSchema.safeParse(this._overlayEnv(raw as Record<string, unknown>));
    if (!result.success) {
      const messages = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
      throw new ConfigError(`Invalid configuration: ${messages}`);
    }
    this._config = result.data as FrameworkConfig;
    return this._config;
  }

  private _overlayEnv(base: Record<string, unknown>): Record<string, unknown> {
    // Map well-known env vars onto config paths
    const overlays: [string, string[]][] = [
      ['LOG_LEVEL',    ['logLevel']],
      ['NODE_ENV',     ['env']],
      ['DATABASE_URL', ['database', 'url']],
      ['REDIS_URL',    ['queue', 'redisUrl']],
      ['DEBUG',        ['debug']],
    ];
    const result = { ...base };
    for (const [envVar, path] of overlays) {
      const val = process.env[envVar];
      if (val === undefined) continue;
      let obj = result as Record<string, unknown>;
      for (let i = 0; i < path.length - 1; i++) {
        if (!obj[path[i]] || typeof obj[path[i]] !== 'object') obj[path[i]] = {};
        obj = obj[path[i]] as Record<string, unknown>;
      }
      const last = path[path.length - 1];
      obj[last] = val === 'true' ? true : val === 'false' ? false : val;
    }
    return result;
  }
}

// ─── Default config factory (test / quick-start friendly) ────────────────────

export function createDefaultConfig(overrides: Partial<FrameworkConfig> = {}): FrameworkConfig {
  return ConfigManager.getInstance().loadFromObject(overrides);
}

// ─── Re-export wrapper types so consumers can import from @config ─────────────
// NO re-export of types already in @core — only config-layer additions.
export type {
  FrameworkConfig,
  BrowserConfigWrapper,
  ScraperConfigWrapper,
  WorkflowConfigWrapper,
  SchedulerConfigWrapper,
  QueueConfigWrapper,
  PluginConfigWrapper,
  DatabaseConfigWrapper,
  CacheConfigWrapper,
  StorageConfigWrapper,
};
