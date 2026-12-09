// Renders the email signature images, all with transparent backgrounds:
//   logo.png            the flask with "Manco Labs" under it, dark text (for normal, white emails)
//   logo-on-dark.png    the same with light text, for dark backgrounds
//   icon-<name>.png     phone, mail, and globe icons from Lucide (icons/, ISC license), in the
//                       site's deep green (#4A7550), plus icon-<name>-light.png in the flask's
//                       lighter green (#7AAD80), which reads better on dark backgrounds.
// Email apps insert an image at its own size, so these files are already the size they should
// show at: the logo 120px wide and the icons 14px. The @2x copies are twice that, for apps
// where you can set the size yourself, so they stay sharp on phones.
// Usage: node marketing/email/render.mjs
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2' };
const LOGO_W = 120;
const ICON = 14;
const GREENS = { '': '#4A7550', '-light': '#7AAD80' }; // --accent-deep and --accent in src/styles/tokens.css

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

// 1. The logo: captured at 4x, then shrunk to 1x and 2x.
for (const [on, out] of [['light', 'logo.png'], ['dark', 'logo-on-dark.png']]) {
  const page = await browser.newPage({ viewport: { width: 600, height: 400 }, deviceScaleFactor: 4 });
  await page.goto(`http://localhost:${port}/marketing/email/logo.html?on=${on}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => [...document.fonts].some((f) => f.family === 'Inter' && f.status === 'loaded'));
  if (!fonts) throw new Error('Inter did not load');
  const png = await page.locator('body').screenshot({ omitBackground: true });
  for (const [w, file] of [[LOGO_W, out], [LOGO_W * 2, out.replace('.png', '@2x.png')]]) {
    const info = await sharp(png).resize({ width: w, kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(join(HERE, file));
    console.log(`${file}: ${info.width}x${info.height}`);
  }
  await page.close();
}

// 2. The icons: Lucide's own SVGs, recolored and rasterized.
for (const name of ['phone', 'mail', 'globe']) {
  const svg = await readFile(join(HERE, 'icons', `${name}.svg`), 'utf8');
  for (const [suffix, color] of Object.entries(GREENS)) {
    const colored = svg.replace(/<!--.*?-->/s, '').replace('stroke="currentColor"', `stroke="${color}"`);
    // Rasterize big, then shrink, for clean edges at small sizes.
    const big = await sharp(Buffer.from(colored), { density: 72 * 16 }).png().toBuffer();
    for (const [px, file] of [[ICON, `icon-${name}${suffix}.png`], [ICON * 2, `icon-${name}${suffix}@2x.png`]]) {
      const info = await sharp(big).resize(px, px, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(join(HERE, file));
      console.log(`${file}: ${info.width}x${info.height}`);
    }
  }
}
await browser.close();
server.close();
