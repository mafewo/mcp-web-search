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

  async searchGoogle(query) {
    await this.init();
    
    const page = await this.browser.newPage();
    
    // Set viewport and user agent
    await page.setViewport({ width: 1920, height: 1080 });
    
    // Set extra headers to look more like a real browser
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    });

    const searchURL = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    
    try {
      await page.goto(searchURL, { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      // Extract search results
      const results = await page.evaluate(() => {
        const items = [];
        const searchResults = document.querySelectorAll('div.g'); // Google search result container

        searchResults.forEach(result => {
          const titleElement = result.querySelector('h3');
          const linkElement = result.querySelector('a');
          const snippetElement = result.querySelector('.VwiC3b'); // Google snippet class

          const title = titleElement ? titleElement.textContent.trim() : null;
          const url = linkElement ? linkElement.href : null;
          const snippet = snippetElement ? snippetElement.textContent.trim() : null;

          if (title && url) {
            items.push({ title, url, snippet });
          }
        });
        return items;
      });

      return results;
      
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

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.error('Caught SIGINT. Closing browser...');
  await scraper.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.error('Caught SIGTERM. Closing browser...');
  await scraper.close();
  process.exit(0);
});

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'web_search_google',
        description: 'Search Google for a given query and return results.',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'The search query string.',
            },
          },
          required: ['query'],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'web_search_google') {
    const args = request.params.arguments;
    
    if (!args.query) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: query is required',
          },
        ],
        isError: true,
      };
    }

    try {
      const results = await scraper.searchGoogle(args.query);

      if (results.length === 0) {
        return {
          content: [
            {
              type: 'text',
              text: `No search results found for "${args.query}"`,
            },
          ],
        };
      }

      let responseText = `Search results for "${args.query}":\n`;
      results.forEach((item, index) => {
        responseText += `${index + 1}. Title: ${item.title}\n   URL: ${item.url}\n   Snippet: ${item.snippet}\n`;
      });

      return {
        content: [
          {
            type: 'text',
            text: responseText,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `Failed to perform web search: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }

  throw new Error(`Unknown tool: ${request.params.name}`);
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Web Search MCP Server running on stdio');
}

main().catch(console.error);
