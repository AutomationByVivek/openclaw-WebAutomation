import { v4 as uuidv4 } from 'uuid';
import { createLogger, transports, format, Logger } from 'winston';
export * from './core';

import {
  UUID,
  Result,
  ErrorCode,
} from './core/types/common.types';

import {
  FrameworkConfig,
  FrameworkState,
  FrameworkHealthSnapshot,
  generateId,
} from './core/types/framework.types';

import type { WorkflowDefinition, WorkflowRun } from './core/types/workflow.types';
import type { IBrowserManager } from './core/interfaces/browser.interface';
import type { IScraperEngine }  from './core/interfaces/scraper.interface';
import type { IPluginRegistry } from './core/interfaces/plugin.interface';

import {
  BaseModule,
  ModuleStatus,
  createSuccess,
  createFailure,
  buildMeta,
} from './modules/base';

import { ConfigManager, createDefaultConfig } from './config';

// ─── Constants ────────────────────────────────────────────────────────────────

export const FRAMEWORK_NAME    = 'OpenClaw Framework';
export const FRAMEWORK_VERSION = '1.0.0';

// ─── Framework ────────────────────────────────────────────────────────────────
//
// Architecture notes:
//  - Extends BaseModule<FrameworkConfig> for lifecycle + event bus.
//  - Exposes a public `get config()` accessor (no clash — BaseModule uses
//    `_moduleConfig` internally).
//  - `initialize()` is overridden with no-arg version that reads config from
//    the constructor — matches IFramework contract.
//  - `healthCheck()` matches BaseModule's exact signature: { healthy, issues[] }.

export class Framework extends BaseModule<FrameworkConfig> {

  // FIX TS2610: use getter, not `readonly name = ...` (which would be a property
  // override of an accessor — forbidden by TypeScript).
  get name(): string { return FRAMEWORK_NAME; }

  readonly id: UUID = generateId();

  private _state:    FrameworkState = FrameworkState.IDLE;
  private _logger:   Logger;
  private _startMs?: number;

  // Sub-system references (wired up in onInitialize)
  private _browserManager?: IBrowserManager;
  private _scraperEngine?:  IScraperEngine;
  private _pluginRegistry?: IPluginRegistry;

  // Stored so the no-arg initialize() can pass it to super.initialize()
  private readonly _frameworkConfig: FrameworkConfig;

  constructor(overrides?: Partial<FrameworkConfig>) {
    super();
    this._frameworkConfig = overrides
      ? ConfigManager.getInstance().loadFromObject(overrides)
      : createDefaultConfig();
    this._logger = this._buildLogger(this._frameworkConfig.logLevel);
  }

  // ─── Public config accessor ─────────────────────────────────────────────────
  // (BaseModule uses `_moduleConfig`; this accessor doesn't conflict.)

  get config(): FrameworkConfig {
    return this._frameworkConfig;
  }

  get state(): FrameworkState {
    return this._state;
  }

  // ─── IFramework: initialize() override ─────────────────────────────
  // Calls super.initialize(config) so BaseModule lifecycle still runs correctly.
  // Accepts an optional FrameworkConfig to merge with constructor overrides.

  async initialize(config?: FrameworkConfig): Promise<Result<void>> {
    // If config is passed at initialization, merge it with the existing config
    const finalConfig = config 
      ? { ...this._frameworkConfig, ...config }
      : this._frameworkConfig;

    return super.initialize(finalConfig);
  }

  // ─── BaseModule hooks ───────────────────────────────────────────────────────

  protected async onInitialize(_config: FrameworkConfig): Promise<void> {
    this._state  = FrameworkState.INITIALIZING;
    this._startMs = Date.now();
    this._logger.info(`${FRAMEWORK_NAME} v${FRAMEWORK_VERSION} initialising…`);

    // TODO: boot BrowserManager, ScraperEngine, PluginRegistry here
    // this._browserManager = new BrowserManagerImpl(_config.browser);
    // await this._browserManager.initialize();
    // this._scraperEngine  = new ScraperEngineImpl(_config.scraper);
    // this._pluginRegistry = new PluginRegistryImpl(_config.plugin);

    this._state = FrameworkState.RUNNING;
    this._logger.info('Framework is running');
  }

  protected async onDestroy(): Promise<void> {
    this._state = FrameworkState.SHUTTING_DOWN;
    this._logger.info('Framework shutting down…');

    if (this._browserManager) await this._browserManager.shutdown();

    this._state = FrameworkState.IDLE;
    this._logger.info('Framework stopped');
  }

  // ─── Workflow execution ─────────────────────────────────────────────────────

  async execute(
    _workflowPathOrDef: string | WorkflowDefinition,
  ): Promise<Result<WorkflowRun>> {
    const opId  = uuidv4();
    const start = Date.now();

    if (this._state !== FrameworkState.RUNNING) {
      return createFailure<WorkflowRun>(
        { code: ErrorCode.NOT_INITIALIZED, message: 'Framework is not running' },
        buildMeta(opId, start),
      );
    }

    // TODO: delegate to WorkflowEngine
    return createFailure<WorkflowRun>(
      { code: ErrorCode.OPERATION_FAILED, message: 'WorkflowEngine not yet implemented' },
      buildMeta(opId, start),
    );
  }

  // ─── Sub-system accessors ───────────────────────────────────────────────────

  getBrowserManager(): IBrowserManager {
    if (!this._browserManager) throw new Error('BrowserManager not initialised — call initialize() first');
    return this._browserManager;
  }

  getScraperEngine(): IScraperEngine {
    if (!this._scraperEngine) throw new Error('ScraperEngine not initialised — call initialize() first');
    return this._scraperEngine;
  }

  getPluginRegistry(): IPluginRegistry {
    if (!this._pluginRegistry) throw new Error('PluginRegistry not initialised — call initialize() first');
    return this._pluginRegistry;
  }

  // ─── healthCheck — MUST match BaseModule signature exactly ──────────────────
  // FIX TS2416: returns { healthy: boolean; issues: string[] } — NOT { state, timestamp }

  async healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>> {
    const opId  = uuidv4();
    const start = Date.now();
    const issues: string[] = [];

    if (this._status !== ModuleStatus.READY) {
      issues.push(`Framework module status is "${this._status}"`);
    }
    if (this._state !== FrameworkState.RUNNING) {
      issues.push(`Framework state is "${this._state}" — expected RUNNING`);
    }

    // Aggregate sub-system health
    const subChecks: Array<Promise<Result<{ healthy: boolean; issues: string[] }>>> = [];
    if (this._browserManager) subChecks.push(this._browserManager.healthCheck());
    if (this._scraperEngine)  subChecks.push(this._scraperEngine.healthCheck());

    const settled = await Promise.allSettled(subChecks);
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value.success) {
        issues.push(...r.value.data.issues);
      } else if (r.status === 'rejected') {
        issues.push(`Sub-system health check threw: ${String(r.reason)}`);
      }
    }

    return createSuccess(
      { healthy: issues.length === 0, issues },
      buildMeta(opId, start),
    );
  }

  // ─── Full health snapshot ───────────────────────────────────────────────────

  async getHealthSnapshot(): Promise<Result<FrameworkHealthSnapshot>> {
    const opId   = uuidv4();
    const start  = Date.now();
    const check  = await this.healthCheck();

    const snapshot: FrameworkHealthSnapshot = {
      healthy:   check.success ? check.data.healthy : false,
      issues:    check.success ? check.data.issues  : [check.error.message],
      state:     this._state,
      timestamp: Date.now(),
      uptime:    this._startMs ? Date.now() - this._startMs : 0,
      modules:   {},
    };

    return createSuccess(snapshot, buildMeta(opId, start));
  }

  // ─── Private ────────────────────────────────────────────────────────────────

  private _buildLogger(level: string): Logger {
    return createLogger({
      level,
      format: format.combine(
        format.timestamp(),
        format.errors({ stack: true }),
        format.printf((info) => {
          const { timestamp, level: lvl, message, ...meta } = info as {
            timestamp: string;
            level:     string;
            message:   string;
            [k: string]: unknown;
          };
          const metaStr = Object.keys(meta).length ? ' ' + JSON.stringify(meta) : '';
          return `${timestamp} [${lvl.toUpperCase()}] ${message}${metaStr}`;
        }),
      ),
      transports: [new transports.Console()],
    });
  }
}

// ─── Public API barrel ────────────────────────────────────────────────────────
// Single import point for consumers.
// Rule: never wildcard-re-export two sources that share member names.

// All shared types + interfaces
export * from './core';

// Config layer additions (config manager + wrapper types)
export { ConfigManager, createDefaultConfig } from './config';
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
} from './config';

// Module layer (utilities used by all sub-modules)
export {
  BaseModule,
  ModuleStatus,
  createSuccess,
  createFailure,
  buildMeta,
  failFromError,
} from './modules/base';

// General utilities
export {
  generateId,
  sleep,
  withResult,
  withRetry,
  timestamp,
  deepMerge,
  stripUndefined,
  isValidUrl,
  normalizeUrl,
  chunk,
} from './utils';

// Plugin examples
// export { createCaptchaSolverPlugin } from './plugins/examples/captcha-solver.plugin';
