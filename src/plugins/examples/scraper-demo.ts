import { Framework } from '../../../src/index';
import { PlaywrightManager } from '../../../src/modules/browser/playwright-engine';
import { ScraperEngine } from '../../../src/modules/scraper/scraper-engine';

// 1. DEFINE THE EXPECTED DATA SHAPE
interface HackerNewsData {
  topArticleTitle: string;
  topArticleLink: string;
  allArticleTitles: string[];
}

async function main() {
  console.log('🚀 Booting OpenClaw AI Scraper...');
  
  const framework = new Framework();
  await framework.initialize();

  const browserManager = new PlaywrightManager();
  await browserManager.initialize();

  const scraper = new ScraperEngine(browserManager);
  await scraper.initialize({});

  console.log('\n📡 Scraping Hacker News via JSON Schema...');
  
  // 2. PASS THE INTERFACE INTO THE GENERIC <HackerNewsData>
  const result = await scraper.scrape<HackerNewsData>('https://news.ycombinator.com/', {
    topArticleTitle: { selector: '.titleline > a', type: 'text' },
    topArticleLink:  { selector: '.titleline > a', type: 'attribute', attribute: 'href' },
    allArticleTitles: { selector: '.titleline > a', type: 'list' }
  });

  if (result.success && result.data) {
    console.log('\n✅ Data Extracted Successfully:');
    // TypeScript now knows exactly what properties exist!
    console.log(`📌 Top Article: ${result.data.topArticleTitle}`);
    console.log(`🔗 Link: ${result.data.topArticleLink}`);
    console.log(`📊 Total Articles Found: ${result.data.allArticleTitles.length}`);
  } else {
    console.error('❌ Scrape Failed:', result.error?.message);
  }

  // Teardown
 // Teardown
  await scraper.destroy();
  await browserManager.shutdown();
  await framework.destroy();
}

main();