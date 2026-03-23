import { ILLMClient, ScrapePlan } from './agent-engine';
import { Result, ErrorCode } from '../../core/types/common.types';
import { createSuccess, createFailure } from '../../utils/index';

export interface LLMClientConfig {
  baseURL: string;
  apiKey: string;
  model: string;
}

export class OpenAILikeClient implements ILLMClient {
  constructor(private config: LLMClientConfig) {}

  async generateScrapePlan(prompt: string): Promise<Result<ScrapePlan>> {
    const systemPrompt = `You are an expert web scraping AI. 
The user will give you a natural language request. You must respond with ONLY a valid, minified JSON object matching this exact schema:
{
  "url": "string (the target URL)",
  "schema": {
    "keyName": { "selector": "CSS selector", "type": "text" | "attribute" | "list" | "html", "attribute": "optional string" }
  }
}
Do not include markdown blocks, explanations, or any other text. Output raw JSON only.`;

    try {
      const response = await fetch(`${this.config.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: 0.1, // Keep it low so the JSON doesn't hallucinate
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status} - ${await response.text()}`);
      }
      
      const data = await response.json();
      const content = data.choices[0].message.content.trim();
      
      // Clean up markdown if the AI accidentally adds it
      const cleanJson = content.replace(/^```json/i, '').replace(/```$/i, '').trim();
      
      const plan: ScrapePlan = JSON.parse(cleanJson);
      return createSuccess(plan);

    } catch (error: any) {
      return createFailure({ 
        code: ErrorCode.OPERATION_FAILED, 
        message: `LLM generation failed: ${error.message}` 
      });
    }
  }
}