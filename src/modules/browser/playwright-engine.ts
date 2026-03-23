// 1. IMPORT EXTRA AND STEALTH
import { chromium } from 'playwright-extra';
import stealthPlugin from 'puppeteer-extra-plugin-stealth';
import { Browser, BrowserContext, Page as PWPage } from 'playwright';
import { Buffer } from 'buffer';
import { 
  IPage, IBrowserPool, IBrowserManager, BrowserPoolStats,
  NavigateOptions, ActionOptions, WaitOptions, ScreenshotOptions 
} from '../../core/interfaces/browser.interface';
import { UUID, Result, ErrorCode } from '../../core/types/common.types';
import { generateId, createSuccess, createFailure, sleep } from '../../utils/index';

// 2. ACTIVATE STEALTH GLOBALLY
chromium.use(stealthPlugin());

// ─── BROWSER MANAGER OPTIONS ─────────────────────────────────────────────────

export interface BrowserManagerOptions {
  headless?:  boolean;
  timeout?:   number;
  viewport?:  { width: number; height: number };
  poolSize?:  number;
}

// ─── PAGE IMPLEMENTATION (WITH RESILIENCY) ────────────────────────────────────

export class PlaywrightPage implements IPage {
  public readonly id: UUID = generateId();
  private readonly maxRetries = 3;
  private readonly retryDelayMs = 1000;

  constructor(private readonly pwPage: PWPage) {}

  async url(): Promise<string> {
    return this.pwPage.url();
  }

  // 3. THE RESILIENCY ENGINE: Wraps actions to auto-retry on failure
  private async executeWithRetry<T>(
    actionName: string, 
    errorCode: ErrorCode,
    actionFn: () => Promise<T>
  ): Promise<Result<T>> {
    let attempt = 1;
    let lastError: any;

    while (attempt <= this.maxRetries) {
      try {
        const result = await actionFn();
        return createSuccess(result);
      } catch (error: any) {
        lastError = error;
        if (attempt < this.maxRetries) {
          console.warn(`⚠️ [Resiliency] ${actionName} failed. Retrying (${attempt}/${this.maxRetries})...`);
          await sleep(this.retryDelayMs);
        }
        attempt++;
      }
    }
    return createFailure({ 
      code: errorCode, 
      message: `${actionName} failed after ${this.maxRetries} attempts: ${lastError?.message}` 
    });
  }

  async navigate(url: string, options?: NavigateOptions): Promise<Result<void>> {
    return this.executeWithRetry(`Maps to ${url}`, ErrorCode.PAGE_NAVIGATION_FAILED, async () => {
      await this.pwPage.goto(url, {
        timeout: options?.timeout || 30000,
        waitUntil: options?.waitUntil || 'load'
      });
    });
  }

  async click(selector: string, options?: ActionOptions): Promise<Result<void>> {
    return this.executeWithRetry(`Click ${selector}`, ErrorCode.PAGE_ACTION_FAILED, async () => {
      // Smart waiting ensures element is attached and visible before clicking
      await this.pwPage.waitForSelector(selector, { state: 'visible', timeout: 5000 });
      await this.pwPage.click(selector, {
        timeout: options?.timeout,
        delay: options?.delay || 50, // Human-like delay
        force: options?.force
      });
    });
  }

  async type(selector: string, text: string, options?: ActionOptions): Promise<Result<void>> {
    return this.executeWithRetry(`Type in ${selector}`, ErrorCode.PAGE_ACTION_FAILED, async () => {
      await this.pwPage.waitForSelector(selector, { state: 'visible', timeout: 5000 });
      await this.pwPage.fill(selector, text, {
        timeout: options?.timeout,
        force: options?.force
      });
    });
  }

  async select(selector: string, value: string): Promise<Result<void>> {
    return this.executeWithRetry(`Select ${selector}`, ErrorCode.PAGE_ACTION_FAILED, async () => {
      await this.pwPage.selectOption(selector, value);
    });
  }

  async waitFor(selector: string, options?: WaitOptions): Promise<Result<void>> {
    try {
      await this.pwPage.waitForSelector(selector, {
        timeout: options?.timeout || 10000,
        state: options?.state || 'visible'
      });
      return createSuccess(undefined);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.TIMEOUT, message: `Timeout waiting for ${selector}: ${error.message}` });
    }
  }

  async evaluate<T>(fn: string | ((...args: unknown[]) => T), ...args: unknown[]): Promise<Result<T>> {
    try {
      const result = await this.pwPage.evaluate(fn as any, ...args);
      return createSuccess(result as T);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.PAGE_ACTION_FAILED, message: `Evaluate failed: ${error.message}` });
    }
  }

  async screenshot(options?: ScreenshotOptions): Promise<Result<Buffer>> {
    try {
      const buffer = await this.pwPage.screenshot({
        fullPage: options?.fullPage,
        type: options?.type || 'png',
        quality: options?.quality,
        path: options?.path
      });
      return createSuccess(buffer);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.SCREENSHOT_FAILED, message: `Screenshot failed: ${error.message}` });
    }
  }

  async content(): Promise<Result<string>> {
    try {
      const html = await this.pwPage.content();
      return createSuccess(html);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.OPERATION_FAILED, message: `Failed to get content: ${error.message}` });
    }
  }

  

  async close(): Promise<Result<void>> {
    try {
      await this.pwPage.close();
      return createSuccess(undefined);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.OPERATION_FAILED, message: `Failed to close page: ${error.message}` });
    }
  }
}



// ─── POOL IMPLEMENTATION ──────────────────────────────────────────────────────

export class PlaywrightPool implements IBrowserPool {
  private idlePages: PlaywrightPage[] = [];
  private busyPages: Set<PlaywrightPage> = new Set();
  
  constructor(
    private readonly context: BrowserContext,
    private readonly maxPages: number = 10
  ) {}

  async acquire(_timeout: number = 300000): Promise<Result<IPage>> {
    if (this.idlePages.length > 0) {
      const page = this.idlePages.pop()!;
      this.busyPages.add(page);
      return createSuccess(page);
    }

    const total = this.idlePages.length + this.busyPages.size;
    if (total < this.maxPages) {
      try {
        const pwPage = await this.context.newPage();
        const page = new PlaywrightPage(pwPage);
        this.busyPages.add(page);
        return createSuccess(page);
      } catch (error: any) {
        return createFailure({ code: ErrorCode.BROWSER_CONTEXT_FAILED, message: `Failed to create page for pool: ${error.message}` });
      }
    }

    return createFailure({ code: ErrorCode.POOL_EXHAUSTED, message: `Pool saturated (Max: ${this.maxPages}).` });
  }

  async release(page: IPage): Promise<Result<void>> {
    const pwPage = page as PlaywrightPage;
    if (this.busyPages.has(pwPage)) {
      this.busyPages.delete(pwPage);
      
      // 4. PREVENT DATA BLEED BETWEEN SCRAPING TASKS
      try {
        await pwPage.evaluate(() => {
          localStorage.clear();
          sessionStorage.clear();
        });
      } catch (e) {
        // Ignore errors if context was destroyed
      }
      
      this.idlePages.push(pwPage);
    }
    return createSuccess(undefined);
  }

  stats(): BrowserPoolStats {
    return {
      total: this.idlePages.length + this.busyPages.size,
      idle: this.idlePages.length,
      busy: this.busyPages.size,
      waiting: 0
    };
  }

  async drain(): Promise<Result<void>> {
    const allPages = [...this.idlePages, ...Array.from(this.busyPages)];
    await Promise.allSettled(allPages.map(p => p.close()));
    
    this.idlePages = [];
    this.busyPages.clear();
    return createSuccess(undefined);
  }
}

// ─── MANAGER IMPLEMENTATION ───────────────────────────────────────────────────

export class PlaywrightManager implements IBrowserManager {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private pool: PlaywrightPool | null = null;
  private options: BrowserManagerOptions;

  constructor(options: BrowserManagerOptions = {}) {
    this.options = {
      headless: options.headless ?? true,
      timeout: options.timeout ?? 30000,
      viewport: options.viewport ?? { width: 1280, height: 720 },
      poolSize: options.poolSize ?? 10,
    };
  }

  async initialize(): Promise<Result<void>> {
    try {
      // 5. INJECT STEALTH ARGUMENTS AND USER AGENT
      this.browser = await chromium.launch({ 
        headless: this.options.headless,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-blink-features=AutomationControlled'
        ]
      });
      
      this.context = await this.browser.newContext({
        viewport: this.options.viewport,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      });
      
      this.pool = new PlaywrightPool(this.context, this.options.poolSize);
      return createSuccess(undefined);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.BROWSER_LAUNCH_FAILED, message: `Browser init failed: ${error.message}` });
    }
  }

  getPool(): IBrowserPool {
    if (!this.pool) throw new Error("BrowserManager not initialized");
    return this.pool;
  }

  async createPage(): Promise<Result<IPage>> {
    if (!this.context) {
      return createFailure({ code: ErrorCode.NOT_INITIALIZED, message: "BrowserManager not initialized" });
    }
    try {
      const pwPage = await this.context.newPage();
      return createSuccess(new PlaywrightPage(pwPage));
    } catch (error: any) {
      return createFailure({ code: ErrorCode.BROWSER_CONTEXT_FAILED, message: `Failed to create standalone page: ${error.message}` });
    }
  }

  async shutdown(): Promise<Result<void>> {
    try {
      if (this.pool) await this.pool.drain();
      if (this.context) await this.context.close();
      if (this.browser) await this.browser.close();
      
      this.pool = null;
      this.context = null;
      this.browser = null;
      return createSuccess(undefined);
    } catch (error: any) {
      return createFailure({ code: ErrorCode.OPERATION_FAILED, message: `Shutdown failed: ${error.message}` });
    }
  }

  async healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>> {
    const issues: string[] = [];
    if (!this.browser?.isConnected()) issues.push("Browser process disconnected");
    if (!this.context) issues.push("Browser context missing");
    
    return createSuccess({
      healthy: issues.length === 0,
      issues
    });
  }
  /**
   * Spawns a fresh, isolated browser page
   */
  async getPage() {
    if (!this.browser) {
      throw new Error("Browser is not initialized. Call initialize() first.");
    }
    // Creating a new context ensures cookies/cache are completely isolated per scrape!
    const context = await this.browser.newContext();
    return await context.newPage();
  }
}