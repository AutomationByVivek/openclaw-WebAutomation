import { Framework } from '../../../src/index';
import { PlaywrightManager } from '../../../src/modules/browser/playwright-engine';
import { ScraperEngine } from '../../../src/modules/scraper/scraper-engine';
import { AgentEngine, ILLMClient, ScrapePlan } from '../../../src/modules/agent/agent-engine';
import { Result, ErrorCode } from '../../../src/core/types/common.types';
import { createSuccess, sleep } from '../../../src/utils/index';

// ─── LLM ADAPTER ─────────────────────────────────────────────────────────────
// In production, replace this with a real fetch() to OpenAI, Gemini, or a Local LLM (Ollama/LMStudio)
class MyLocalLLM implements ILLMClient {
  async generateScrapePlan(prompt: string): Promise<Result<ScrapePlan>> {
    // Simulate AI thinking time
    await sleep(1500); 

    // Simulate the AI parsing the prompt "Get me the prices of laptops from example.com"
    // The AI autonomously generates this exact JSON structure:
    const aiGeneratedJSON: ScrapePlan = {
      url: 'https://webscraper.io/test-sites/e-commerce/allinone/computers/laptops',
      schema: {
        items: { selector: '.thumbnail', type: 'list' },
        firstPrice: { selector: '.price', type: 'text' },
        firstTitle: { selector: '.title', type: 'attribute', attribute: 'title' }
      }
    };

    return createSuccess(aiGeneratedJSON);
  }
}

// ─── MAIN DEMO ───────────────────────────────────────────────────────────────

async function main() {
  console.log('🚀 Booting OpenClaw Autonomous Agent...');
  
  const framework = new Framework();
  await framework.initialize();

  const browserManager = new PlaywrightManager({ headless: true });
  await browserManager.initialize();

  const scraper = new ScraperEngine(browserManager);
  await scraper.initialize({});

  // Connect the AI Model to the Agent Engine
  const myLLM = new MyLocalLLM();
  const agent = new AgentEngine(scraper, myLLM);
  await agent.initialize({});

  console.log('\n======================================================');
  
  // 🎯 THE MAGIC: Natural Language Command!
  const userCommand = "I want to see the titles and prices of laptops on webscraper.io's test site.";
  const result = await agent.ask(userCommand);

  if (result.success && result.data) {
    console.log('\n✅ Mission Accomplished!');
    console.log(`💰 First Price Found: ${result.data.extractedData.firstPrice}`);
    console.log(`💻 First Title Found: ${result.data.extractedData.firstTitle}`);
    console.log(`📦 Total Items on Page: ${result.data.extractedData.items.length}`);
  } else {
    console.error('❌ Agent Failed:', result.error?.message);
  }

  console.log('======================================================\n');

  // Teardown
  await agent.destroy();
  await scraper.destroy();
  await browserManager.shutdown();
  await framework.destroy();
}

main();