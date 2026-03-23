// Interfaces barrel.
// RULE: only export symbols defined in this folder.
// Never re-export from ../types — that's core/index.ts's job.

export type { IPage, IBrowserManager, IBrowserPool, NavigateOptions, ActionOptions, WaitOptions, ScreenshotOptions, BrowserPoolStats } from './browser.interface';
export type { IScraperEngine, IOutputHandler, IRateLimiter, ScrapeRequest, ScrapeOptions, ExtractionConfig, ExtractionResult, ExtractionMetadata, OutputOptions, OutputFormat, RateLimiterOptions } from './scraper.interface';
export type { IPlugin, IPluginRegistry } from './plugin.interface';
export type { IFramework } from './framework.interface';
