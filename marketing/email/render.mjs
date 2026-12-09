// Renders the email reply footer from signature.html, in light and dark:
// signature-<scheme>@2x.png (for sharp screens; show it at half size) and signature-<scheme>.png (1x),
// each 120px tall at 1x and as wide as the text.
// Usage: node marketing/email/render.mjs [light|dark]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const SCHEMES = process.argv.slice(2).filter((a) => a === 'light' || a === 'dark');
if (!SCHEMES.length) SCHEMES.push('light', 'dark');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2' };

// Serve the repo, falling back to public/ the way Vite does, so /fonts/ resolves.
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  for (const base of [ROOT, join(ROOT, 'public')]) {
    try {
      const body = await readFile(join(base, path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
      return res.end(body);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({ channel: 'chrome' });
let problems = 0;
for (const scheme of SCHEMES) {
  const page = await browser.newPage({ viewport: { width: 600, height: 120 }, deviceScaleFactor: 2, colorScheme: scheme });
  await page.goto(`http://localhost:${port}/marketing/email/signature.html`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  // The text must stay inside the body, and the site's fonts must have loaded.
  const check = await page.evaluate(() => ({
    right: Math.max(...[...document.querySelectorAll('p')].map((p) => p.getBoundingClientRect().right)),
    width: Math.ceil(document.body.getBoundingClientRect().width),
    fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
  }));
  const ok = check.right <= check.width && check.width < 600 && check.fonts.some((f) => f.includes('Inter'));
  if (!ok) problems++;
  const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: check.width, height: 120 } });
  await sharp(png).png({ compressionLevel: 9 }).toFile(join(HERE, `signature-${scheme}@2x.png`));
  const small = await sharp(png).resize({ width: check.width, kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(join(HERE, `signature-${scheme}.png`));
  console.log(`${scheme}: ${check.width}x120 (2x ${check.width * 2}x240), fonts ${[...new Set(check.fonts)].join(', ')}, 1x ${Math.round(small.size / 1024)} KB${ok ? '' : ' | PROBLEM'}`);
  await page.close();
}
await browser.close();
server.close();
if (problems) process.exitCode = 1;
