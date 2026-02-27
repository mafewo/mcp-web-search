# MCP Web Search (Puppeteer Stealth)

A Model Context Protocol (MCP) server that provides a web search tool (`web_search_google`) using Puppeteer with stealth plugins to bypass bot detection.

## Features
- **Stealth Browsing:** Uses `puppeteer-extra-plugin-stealth` to mimic a real user and avoid CAPTCHAs from Google.
- **MCP Standard:** Fully compatible with any MCP client (like OpenClaw or Claude Desktop).
- **Google Search:** Scrapes titles, URLs, and snippets from Google search results.

## Installation

1.  Clone this repository.
2.  Install dependencies:
    ```bash
    npm install
    ```

## Usage

### In OpenClaw
Add to your `openclaw.json`:

```json
"mcpServers": {
  "web-search-local": {
    "command": "node",
    "args": ["/path/to/mcp-web-search/index.js"]
  }
}
```

### Manual Run
```bash
node index.js
```
(Note: It speaks JSON-RPC over stdio, so it will hang waiting for input if run manually).
