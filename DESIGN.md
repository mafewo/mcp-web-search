# Web Search MCP Server Design

## Overview
A Model Context Protocol (MCP) server providing web search capabilities via Puppeteer with stealth plugins to bypass bot detection on Google and DuckDuckGo.

## File Structure
```
/Users/mafewo/.openclaw/workspace/mcps/mcp-web-search/
├── index.js        # Main server entry point
├── package.json    # Dependencies and scripts
└── README.md       # Documentation
```

## Dependencies (`package.json`)
```json
{
  "name": "mcp-web-search",
  "version": "1.0.0",
  "description": "MCP server for web search using Puppeteer Stealth",
  "type": "module",
  "scripts": {
    "start": "node index.js"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.1",
    "puppeteer": "^23.6.0",
    "puppeteer-extra": "^3.3.6",
    "puppeteer-extra-plugin-stealth": "^2.11.2"
  }
}
```

## Implementation Logic (`index.js`)

The `index.js` file will implement the `WebSearchServer` class, handle the `search_web` tool, and manage the Puppeteer instance.

### Proposed Code (`index.js`)

```javascript
#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

// Add stealth plugin to puppeteer
puppeteer.use(StealthPlugin());

class WebSearchScraper {
  constructor() {
    this.browser = null;
  }

  async init() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
          '--disable-blink-features=AutomationControlled',
        ],
      });
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async search(query, engine = 'google') {
    await this.init();
    const page = await this.browser.newPage();
    
    try {
      // Set viewport and user agent
      await page.setViewport({ width: 1920, height: 1080 });
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      });

      let results = [];
      
      if (engine === 'google') {
        const searchURL = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        await page.goto(searchURL, { waitUntil: 'networkidle2', timeout: 30000 });
        
        // Wait for results
        await page.waitForSelector('.g', { timeout: 10000 });
        
        results = await page.evaluate(() => {
          const items = [];
          document.querySelectorAll('.g').forEach(el => {
            const titleEl = el.querySelector('h3');
            const linkEl = el.querySelector('a');
            const snippetEl = el.querySelector('.VwiC3b'); // Snippet class
            
            if (titleEl && linkEl) {
              items.push({
                title: titleEl.innerText,
                url: linkEl.href,
                snippet: snippetEl ? snippetEl.innerText : ''
              });
            }
          });
          return items;
        });
        
      } else if (engine === 'duckduckgo') {
        const searchURL = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
        await page.goto(searchURL, { waitUntil: 'networkidle2', timeout: 30000 });
        
        // Wait for results
        await page.waitForSelector('.react-results--main', { timeout: 10000 });
        
        results = await page.evaluate(() => {
          const items = [];
          document.querySelectorAll('.react-results--main li').forEach(el => {
             const titleEl = el.querySelector('h2');
             const linkEl = el.querySelector('a');
             const snippetEl = el.querySelector('.result__snippet');
             
             if (titleEl && linkEl) {
               items.push({
                 title: titleEl.innerText,
                 url: linkEl.href,
                 snippet: snippetEl ? snippetEl.innerText : ''
               });
             }
          });
          return items;
        });
      }

      return results;

    } catch (error) {
      console.error(`Search error: ${error.message}`);
      throw error;
    } finally {
      await page.close();
    }
  }
}

// Create MCP Server
const server = new Server(
  {
    name: 'mcp-web-search',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

const scraper = new WebSearchScraper();

// Graceful shutdown
process.on('SIGINT', async () => {
  await scraper.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await scraper.close();
  process.exit(0);
});

// List Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'search_web',
        description: 'Search the web using Google or DuckDuckGo',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Search query',
            },
            engine: {
              type: 'string',
              enum: ['google', 'duckduckgo'],
              description: 'Search engine to use (default: google)',
            },
          },
          required: ['query'],
        },
      },
    ],
  };
});

// Call Tool
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'search_web') {
    const { query, engine = 'google' } = request.params.arguments;
    
    try {
      const results = await scraper.search(query, engine);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(results, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `Error performing search: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
  
  throw new Error(`Unknown tool: ${request.params.name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Web Search MCP Server running on stdio');
}

main().catch(console.error);
```
