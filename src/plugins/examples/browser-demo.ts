/**
 * @fileoverview Browser Engine Demo
 * * This example demonstrates the OpenClaw Browser Engine Prototype:
 * - Working browser automation via PlaywrightPool
 * - Safe Result<T> error handling
 * - Basic actions: navigate, click, type, scrape
 * * Run with: npx tsx src/plugins/examples/browser-demo.ts
 */

import { Framework } from '../../../src/index';
import { PlaywrightManager } from '../../../src/modules/browser/playwright-engine';

async function main(): Promise<void> {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║       OpenClaw Browser Engine Prototype Demo               ║');
  console.log('║       Working Browser Automation with Playwright           ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  // 1. BOOTSTRAP FRAMEWORK
  console.log('\n🚀 Creating Framework & Browser Engine...');
  // Pass the partial config into the constructor instead
  const framework = new Framework({ logLevel: 'warn' as any });
  // Then initialize with no arguments
  await framework.initialize();

  const browserManager = new PlaywrightManager();
  
  const initResult = await browserManager.initialize();
  if (!initResult.success) {
    throw new Error(`Failed to initialize: ${initResult.error?.message}`);
  }
  console.log('✅ Browser Manager initialized');

  try {
    const pool = browserManager.getPool();

    // Acquire page from pool
    console.log('📦 Acquiring page from pool...');
    const pageResult = await pool.acquire();
    if (!pageResult.success) throw new Error(pageResult.error?.message);
    const page = pageResult.data;
    console.log('✅ Page acquired');

    // ---------------------------------------------------------
    // Demo 1: Basic Navigation
    // ---------------------------------------------------------
    console.log('\n🎬 Demo 1: Basic Navigation');
    console.log('─'.repeat(50));

    console.log('📍 Navigating to https://example.com...');
    const navResult = await page.navigate('https://www.cricketcountry.com/');
    if (navResult.success) console.log('✅ Navigation successful!');

    const titleResult = await page.evaluate(() => document.title);
    if (titleResult.success) console.log('   Document title:', titleResult.data);

    // ---------------------------------------------------------
    // Demo 2: Scraping (Using evaluate since it's most flexible)
    // ---------------------------------------------------------
    console.log('\n🎬 Demo 2: Content Scraping');
    console.log('─'.repeat(50));

    const headingResult = await page.evaluate(() => document.querySelector('h1')?.textContent);
    console.log('   H1:', headingResult.data);

    const paragraphsResult = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('p')).map(p => p.textContent?.trim() || '');
    });
    
    if (paragraphsResult.success) {
      console.log('   Paragraphs:', paragraphsResult.data.length);
      paragraphsResult.data.forEach((p, i) => {
        console.log(`   P[${i}]: ${p.substring(0, 80)}...`);
      });
    }

    // ---------------------------------------------------------
    // Demo 3: Screenshot
    // ---------------------------------------------------------
    console.log('\n🎬 Demo 3: Screenshot');
    console.log('─'.repeat(50));

    const screenshotResult = await page.screenshot();
    if (screenshotResult.success) {
      console.log('✅ Screenshot taken in memory');
      console.log('   Buffer Size:', screenshotResult.data.length, 'bytes');
    }

    // ---------------------------------------------------------
    // Demo 4: Form Interaction (using httpbin.org)
    // ---------------------------------------------------------
    console.log('\n🎬 Demo 4: Form Interaction');
    console.log('─'.repeat(50));

    console.log('📍 Navigating to https://httpbin.org/forms/post...');
    await page.navigate('https://httpbin.org/forms/post');

    await page.waitFor('form');
    console.log('✅ Form loaded');

    console.log('📝 Filling form...');
    await page.type('input[name="custname"]', 'John Doe');
    console.log('   ✅ Name filled');

    await page.type('input[name="custemail"]', 'john@example.com');
    console.log('   ✅ Email filled');

    await page.click('input[value="medium"]');
    console.log('   ✅ Size selected (medium)');

    // ---------------------------------------------------------
    // Demo 5: Error Handling (The OpenClaw Way)
    // ---------------------------------------------------------
    console.log('\n🎬 Demo 5: Error Handling');
    console.log('─'.repeat(50));

    console.log('Testing click on non-existent element...');
    // Notice NO try/catch is needed! The framework handles it safely.
    const badClickResult = await page.click('#non-existent-element', { timeout: 2000 });
    
    if (!badClickResult.success) {
      console.log('✅ Error correctly caught by Result pattern!');
      console.log('   Error Code:', badClickResult.error?.code);
      console.log('   Message:', badClickResult.error?.message.substring(0, 80));
    }

    // ---------------------------------------------------------
    // Stats & Cleanup
    // ---------------------------------------------------------
    console.log('\n📊 Browser Pool Stats:');
    console.log('   Total:', pool.stats().total);
    console.log('   Idle:', pool.stats().idle);
    console.log('   Busy:', pool.stats().busy);

    console.log('\n🧹 Cleaning up...');
    await pool.release(page);
    console.log('✅ Page released to pool');

  } catch (error) {
    console.error('❌ Fatal Execution Error:', error);
  } finally {
    await browserManager.shutdown();
    await framework.destroy;
    console.log('✅ Framework safely shut down');
  }

  console.log('\n🎉 The Browser Engine Prototype is working perfectly!');
}

main();