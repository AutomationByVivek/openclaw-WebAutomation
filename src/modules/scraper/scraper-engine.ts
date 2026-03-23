import { BaseModule } from '../base';
import { IBrowserManager } from '../../core/interfaces/browser.interface';
import { Result, ErrorCode } from '../../core/types/common.types';
import { createSuccess, createFailure } from '../../utils/index';

// ─── TYPES ───────────────────────────────────────────────────────────────────

export interface ScrapeField {
  selector: string;
  type: 'text' | 'attribute' | 'html' | 'list';
  attribute?: string; // e.g., 'href' if type is 'attribute'
}

export interface ScrapeSchema {
  [key: string]: ScrapeField;
}

export interface ScraperOptions {
  waitForSelector?: string;
  timeout?: number;
}

// ─── SCRAPER ENGINE ──────────────────────────────────────────────────────────

export class ScraperEngine extends BaseModule<any> {
  
  // FIX 1: Provide the required abstract name getter
  get name(): string { 
    return 'ScraperEngine'; 
  }

  constructor(private readonly browserManager: IBrowserManager) {
    super(); // FIX 2: Zero arguments for super()
  }

  protected async onInitialize(): Promise<void> {
    if (!this.browserManager) {
      throw new Error('BrowserManager is required for ScraperEngine');
    }
    // FIX 3: Using standard console for the prototype instead of missing _logger
    console.log('[ScraperEngine] Initialized');
  }

  // FIX 1: Changed onDispose to onDestroy to match your BaseModule
  protected async onDestroy(): Promise<void> {
    console.log('[ScraperEngine] Destroyed');
  }

  /**
   * Executes a declarative JSON scraping schema against a target URL
   */
  async scrape<T>(url: string, schema: ScrapeSchema, options?: ScraperOptions): Promise<Result<T>> {
    const pool = this.browserManager.getPool();
    
    const pageResult = await pool.acquire();
    if (!pageResult.success) {
      return createFailure({
        code: ErrorCode.OPERATION_FAILED,
        message: `Scraper failed to acquire browser page: ${pageResult.error?.message}`
      });
    }

    const page = pageResult.data;

    try {
      const navResult = await page.navigate(url, { timeout: options?.timeout });
      if (!navResult.success) return createFailure(navResult.error!);

      if (options?.waitForSelector) {
        const waitResult = await page.waitFor(options.waitForSelector, { timeout: options?.timeout });
        if (!waitResult.success) return createFailure(waitResult.error!);
      }

      // FIX 4: Changed schemaObj type to 'any' to satisfy the strict IPage 'unknown[]' constraint
      const extractResult = await page.evaluate((schemaObj: any) => {
        const result: Record<string, any> = {};
        
        for (const [key, field] of Object.entries(schemaObj)) {
          // Because schemaObj is 'any' inside the browser context, we cast field for safety
          const f = field as ScrapeField; 

          if (f.type === 'list') {
            const elements = Array.from(document.querySelectorAll(f.selector));
            result[key] = elements.map(el => el.textContent?.trim() || '');
          } else if (f.type === 'attribute' && f.attribute) {
            const el = document.querySelector(f.selector);
            result[key] = el ? el.getAttribute(f.attribute) : null;
          } else if (f.type === 'html') {
            const el = document.querySelector(f.selector);
            result[key] = el ? el.innerHTML : null;
          } else {
            const el = document.querySelector(f.selector);
            result[key] = el ? el.textContent?.trim() : null;
          }
        }
        return result;
      }, schema);

      if (!extractResult.success) return createFailure(extractResult.error!);

      return createSuccess(extractResult.data as T);

    } catch (error: any) {
      return createFailure({
        code: ErrorCode.OPERATION_FAILED,
        message: `Fatal Scraper Error: ${error.message}`
      });
    } finally {
      await pool.release(page);
    }
  }
}