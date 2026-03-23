import { Framework } from '../../index';
import { PlaywrightManager } from '../../modules/browser';

async function runDemo() {
  console.log('🚀 Starting OpenClaw Framework Demo...');

  // 1. Initialize Framework
  const framework = new Framework({
    env: 'development',
    logLevel: 'debug'
  });
  await framework.initialize();

  // 2. Initialize the New Playwright Manager
  const browserManager = new PlaywrightManager();
  
  // FIX 1: Zero arguments here! 
  const initResult = await browserManager.initialize();
  
  if (!initResult.success) {
    throw new Error(`Failed to initialize browser: ${initResult.error?.message}`);
  }

  // FIX 2: We removed the 'framework.registerService' line entirely. 
  // We will just use the browserManager directly below.

  // 3. Execute Core Actions via the Pool
  try {
    const pool = browserManager.getPool();
    
    console.log('-> Acquiring Page from Pool');
    const pageResult = await pool.acquire();
    if (!pageResult.success) throw new Error(pageResult.error?.message);
    const page = pageResult.data;

    // Action 1: Navigate
    console.log('-> Navigating to Hacker News');
    await page.navigate('https://news.ycombinator.com/');

    // Action 2: Scrape Text (using evaluate)
    console.log('-> Scraping top article title');
    const titleResult = await page.evaluate(() => {
      const el = document.querySelector('.titleline > a');
      return el ? el.textContent : 'Not found';
    });
    console.log(`✅ Scraped Title: "${titleResult.data}"`);

    // Release back to pool
    console.log('-> Releasing page back to pool');
    await pool.release(page);

    console.log('🎉 Automation executed successfully!');

  } catch (error) {
    console.error('❌ Automation failed:', error);
  } finally {
    console.log('-> Shutting down');
    
    // 1. Shutdown the browser manager (Playwright cleanup)
    await browserManager.shutdown(); 
    
    // 2. Stop the framework (Framework cleanup)
    await framework.destroy(); // Fixed: BaseModule uses destroy()
  }
}

runDemo();