import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

async function searchDDG(query) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    await page.goto(`https://duckduckgo.com/?q=${encodeURIComponent(query)}&t=h_`, { 
      waitUntil: 'networkidle2',
    });

    // Wait for results
    try {
      await page.waitForSelector('.react-results--main', { timeout: 5000 });
    } catch (e) {
      console.log("Timeout waiting for results container. Title:", await page.title());
    }

    const results = await page.evaluate(() => {
      const items = [];
      document.querySelectorAll('article').forEach(result => {
        const title = result.querySelector('h2 a')?.textContent.trim();
        const url = result.querySelector('h2 a')?.href;
        const snippet = result.querySelector('.result__snippet')?.textContent.trim();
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
if (query) searchDDG(query);
