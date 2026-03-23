import { BaseModule } from '../base';
import { ScraperEngine, ScrapeSchema } from '../scraper/scraper-engine';
import { Result, ErrorCode } from '../../core/types/common.types';
import { createSuccess, createFailure } from '../../utils/index';

// ─── INTERFACES ──────────────────────────────────────────────────────────────

export interface ScrapePlan {
  url: string;
  schema: ScrapeSchema;
}

export interface ILLMClient {
  /** Should return a parsed JSON object containing the URL and Schema */
  generateScrapePlan(prompt: string): Promise<Result<ScrapePlan>>;
}

// ─── AGENT ENGINE ────────────────────────────────────────────────────────────

export class AgentEngine extends BaseModule<any> {
  get name(): string {
    return 'AgentEngine';
  }

  constructor(
    private readonly scraper: ScraperEngine,
    private readonly llm: ILLMClient
  ) {
    super();
  }

  protected async onInitialize(): Promise<void> {
    if (!this.scraper) throw new Error('ScraperEngine is required for AgentEngine');
    if (!this.llm) throw new Error('LLM Client is required for AgentEngine');
    console.log('[AgentEngine] Initialized - Ready for Autonomous Tasks');
  }

  protected async onDestroy(): Promise<void> {
    console.log('[AgentEngine] Destroyed');
  }

  /**
   * Translates a natural language prompt into an autonomous scraping job
   */
  async ask<T = any>(prompt: string): Promise<Result<{ plan: ScrapePlan, extractedData: T }>> {
    console.log(`🤖 [Agent] Thinking about: "${prompt}"...`);

    // 1. AI decides the URL and writes the Schema
    const planResult = await this.llm.generateScrapePlan(prompt);
    if (!planResult.success) {
      return createFailure({
        code: ErrorCode.OPERATION_FAILED,
        message: `Agent failed to generate plan: ${planResult.error?.message}`
      });
    }

    const plan = planResult.data!;
    console.log(`🤖 [Agent] Plan formulated! Target: ${plan.url}`);
    console.log(`🤖 [Agent] Schema:`, JSON.stringify(plan.schema, null, 2));

    // 2. The Agent commands the Scraper Engine to execute the AI's plan
    console.log(`🤖 [Agent] Executing scrape...`);
    const scrapeResult = await this.scraper.scrape<T>(plan.url, plan.schema);
    
    if (!scrapeResult.success) {
      return createFailure({
        code: ErrorCode.OPERATION_FAILED,
        message: `Agent scrape execution failed: ${scrapeResult.error?.message}`
      });
    }

    return createSuccess({
      plan: plan,
      extractedData: scrapeResult.data as T
    });
  }
}