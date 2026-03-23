import { BaseModule } from '../base';
import { PlaywrightManager } from '../browser/playwright-engine';
import { Request } from 'playwright';

// ─── INTERFACES ──────────────────────────────────────────────────────────────

// The shape of the rules your OpenClaw agent will send
export interface NetworkRule {
  name: string;
  domainMatch: string;
  extractParams: string[];
}

// The shape of the clean data we return
export interface CapturedNetworkData {
  type: string;        // e.g., "Google Analytics 4"
  fullUrl: string;     // The raw, messy URL just in case you need it
  data: Record<string, string | null>; // The specific extracted parameters
}

export interface NetworkSummary {
  targetUrl: string;
  capturedRequests: CapturedNetworkData[];
}

// ─── NETWORK ENGINE ──────────────────────────────────────────────────────────

export class NetworkEngine extends BaseModule<any> {
  get name(): string {
    return 'NetworkEngine';
  }

  constructor(private readonly browserManager: PlaywrightManager) {
    super();
  }

  protected async onInitialize(): Promise<void> {
    console.log('[NetworkEngine] Initialized - Ready to intercept traffic.');
  }

  protected async onDestroy(): Promise<void> {
    console.log('[NetworkEngine] Destroyed');
  }

  /**
   * Navigates to a URL and sniffs the network traffic for matching rules.
   */
  async sniff(url: string, rules: NetworkRule[]): Promise<NetworkSummary> {
    // 1. Get a fresh browser page from your pool
    const page = await this.browserManager.getPage();
    const extractedNetworkData: CapturedNetworkData[] = [];

    // 2. Setup the Network Interceptor (The "Sniffer")
    await page.on('request', (request: Request) => {
      const rawUrl = request.url();

      // Loop through our dynamic rules
      for (const rule of rules) {
        
        // Check if this request matches the rule's target domain
        if (rawUrl.includes(rule.domainMatch)) {
          try {
            // Let JavaScript's native URL object parse the chaos!
            const parsedUrl = new URL(rawUrl);
            const capturedData: Record<string, string | null> = {};

            // Loop through the exact parameters we asked for in the JSON
            for (const param of rule.extractParams) {
              // .searchParams.get() safely pulls the value, or returns null if it's missing
              capturedData[param] = parsedUrl.searchParams.get(param);
            }

            // Save the clean data
            extractedNetworkData.push({
              type: rule.name,
              fullUrl: rawUrl,
              data: capturedData
            });
            
            // We found a match, break out of the rule loop for this specific request
            break; 
          } catch (error) {
            // Failsafe: If a URL is somehow completely broken, ignore it and keep sniffing
            console.warn(`[NetworkEngine] Failed to parse URL: ${rawUrl}`);
          }
        }
      }
    });

    console.log(`\n📡 [NetworkEngine] Sniffing traffic on: ${url}...`);

    // 3. Navigate & Wait for the network to settle
    try {
      // 'networkidle' waits until there are no more than 2 network connections for at least 500 ms.
      // We set a 30s timeout because heavy ad-sites sometimes never truly "settle".
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    } catch (error: any) {
      console.warn(`[NetworkEngine] Page load finished with warning (common on ad-heavy sites): ${error.message}`);
    }

    // 4. Cleanup: ALWAYS close the page when done to prevent memory leaks
    await page.close();

    return {
      targetUrl: url,
      capturedRequests: extractedNetworkData
    };
  }
}           