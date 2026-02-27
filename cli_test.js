import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

async function searchGoogle(query) {
  const browser = await puppeteer.launch({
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

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    // Stealth headers
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    });

    await page.goto(`https://www.google.com/search?q=${encodeURIComponent(query)}`, { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });

    console.log("Page Title:", await page.title());

    const results = await page.evaluate(() => {
      const items = [];
      document.querySelectorAll('div.g').forEach(result => {
        const title = result.querySelector('h3')?.textContent.trim();
        const url = result.querySelector('a')?.href;
        const snippet = result.querySelector('.VwiC3b')?.textContent.trim();
        if (title && url) items.push({ title, url, snippet });
      });
      return items;
    });

    console.log(JSON.stringify(results, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    await browser.close();
  }
}

const query = process.argv[2];
if (query) searchGoogle(query);
