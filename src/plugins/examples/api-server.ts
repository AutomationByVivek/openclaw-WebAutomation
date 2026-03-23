import express from 'express';
import { Framework } from '../../../src/index';
import { PlaywrightManager } from '../../../src/modules/browser/playwright-engine';
import { ScraperEngine } from '../../../src/modules/scraper/scraper-engine';

// --- NEW IMPORTS FOR THE NETWORK ENGINE ---
import { NetworkEngine } from '../../../src/modules/network/network-engine';
// Note: Make sure to tell TypeScript it's okay to import JSON in your tsconfig.json 
// ("resolveJsonModule": true) if it throws a warning here!
import networkRules from '../../../src/config/network-rules.json'; 

async function startServer() {
  console.log('🚀 Booting OpenClaw Scraper & Sniffer Bridge...');
  
  // 1. Setup the Engines
  const framework = new Framework();
  const browserManager = new PlaywrightManager({ headless: true });
  const scraper = new ScraperEngine(browserManager);
  const networkEngine = new NetworkEngine(browserManager); // Boot the new engine!

  await framework.initialize();
  await browserManager.initialize();
  await scraper.initialize({});
  await networkEngine.initialize({}); // Initialize the new engine!

  const app = express();
  app.use(express.json());

  // =====================================================================
  // 🟢 ENDPOINT 1: THE DOM SCRAPER (What you already built)
  // =====================================================================
  app.post('/api/scrape', async (req, res) => {
    const { url, schema } = req.body;
    
    if (!url || !schema) {
      return res.status(400).json({ success: false, error: 'URL and Schema are required' });
    }

    console.log(`\n🕵️‍♂️ [Scrape Request] Target: ${url}`);
    
    const result = await scraper.scrape(url, schema);
    
    if (result.success) {
      res.json({ success: true, data: result.data });
    } else {
      res.status(500).json({ success: false, error: result.error?.message });
    }
  });

  // =====================================================================
  // 📡 ENDPOINT 2: THE NETWORK SNIFFER (The new addition)
  // =====================================================================
  app.post('/api/sniff', async (req, res) => {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, error: 'URL is required' });
    }

    console.log(`\n📡 [Sniff Request] Target: ${url}`);
    
    try {
      // Execute the sniff using the JSON rules we imported at the top
      const result = await networkEngine.sniff(url, networkRules);
      // 👉 ADD THIS EXACT LINE:
      console.log(`\n📦 [Raw Data Captured]:\n`, JSON.stringify(result, null, 2));
      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // 4. Start Listening
  app.listen(3000, () => {
    console.log('\n======================================================');
    console.log('✅ OpenClaw API Bridge is LIVE on port 3000');
    console.log('   -> POST /api/scrape (For HTML elements & data)');
    console.log('   -> POST /api/sniff  (For Ads, Trackers & Network)');
    console.log('======================================================\n');
  });
}

startServer();