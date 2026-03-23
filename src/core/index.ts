// ─── Core barrel ─────────────────────────────────────────────────────────────
//
// Import rule for consumers:
//   import { Result, ErrorCode, IPlugin, FrameworkError } from '@core';
//
// Architecture rule:
//   - All *types* live in ./types and are exported first.
//   - ./interfaces only adds symbols NOT already in ./types.
//   - ./errors only adds error *classes* (not the ErrorCode enum — that's in types).
//   - Never wildcard-re-export two sources that share member names.

// 1. All shared types (common, framework, plugin, workflow)
export * from './types';

// 2. Interface-exclusive exports only (types that reference the interface shapes)
//    These are all `export type` so they carry zero runtime weight.
export type {
  IPage,
  IBrowserManager,
  IBrowserPool,
  NavigateOptions,
  ActionOptions,
  WaitOptions,
  ScreenshotOptions,
  BrowserPoolStats,
  IScraperEngine,
  IOutputHandler,
  IRateLimiter,
  ScrapeRequest,
  ScrapeOptions,
  ExtractionConfig,
  ExtractionResult,
  ExtractionMetadata,
  OutputOptions,
  OutputFormat,
  RateLimiterOptions,
  IPlugin,
  IPluginRegistry,
  IFramework,
} from './interfaces';

// 3. Error classes (runtime values — not re-exported from types)
export {
  FrameworkError,
  BrowserError,
  NavigationError,
  PoolError,
  WorkflowError,
  PluginError,
  ConfigError,
  TimeoutError,
  isFrameworkError,
} from './errors';
