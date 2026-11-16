// Renders the LinkedIn company page banner from banner.html, light and dark, at:
//   1128x191 (the layout size), 2256x382 (2x), 1512x256 (LinkedIn's current
//   recommended size, same shape), and 3024x512 (2x of that).
// Then renders review mock-ups (desktop page, cropped phone, safe-zone guides) into
// .cache/review/linkedin/, and checks that the text and laptop stay in the safe zone.
// Usage: node marketing/linkedin/render.mjs [light|dark]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const REVIEW = join(ROOT, '.cache/review/linkedin');
const W = 1128, H = 191;
const SIZES = [[1128, 191], [2256, 382], [1512, 256], [3024, 512]];
const only = process.argv.slice(2).filter((a) => a === 'light' || a === 'dark');
const THEMES = only.length ? only : ['light', 'dark'];
// Where the text and laptop must stay (see banner.html).
const SAFE = { left: 380, right: 900, bottom: 160 };

await mkdir(REVIEW, { recursive: true });

// Serve the repo, falling back to public/ the way Vite does, so /fonts/ resolves.
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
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

for (const theme of THEMES) {
  for (const [w, h] of SIZES) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: w / W });
    await page.goto(`http://localhost:${port}/marketing/linkedin/banner.html?theme=${theme}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
    await page.waitForTimeout(150);
    if (w === W) {
      // The text and the laptop must sit inside the safe zone.
      const boxes = await page.evaluate(() => {
        const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
        return { text: r(document.querySelector('.copy h1')), small: r(document.querySelector('.copy .small')), laptop: r(document.querySelector('svg.art > g')) };
      });
      for (const [name, b] of Object.entries(boxes)) {
        const ok = b.left >= SAFE.left && b.right <= SAFE.right && b.bottom <= SAFE.bottom;
        if (!ok) problems++;
        console.log(`${theme} ${name}: x ${Math.round(b.left)} to ${Math.round(b.right)}, y ${Math.round(b.top)} to ${Math.round(b.bottom)} ${ok ? 'ok' : 'OUTSIDE THE SAFE ZONE'}`);
      }
    }
    const png = await page.screenshot({ type: 'png' });
    const out = join(HERE, `banner-${theme}-${w}x${h}.png`);
    // A fractional scale can land a pixel off; make each file exactly its size.
    const meta = await sharp(png).metadata();
    await (meta.width === w && meta.height === h ? sharp(png) : sharp(png).resize(w, h, { fit: 'fill' })).png({ compressionLevel: 9 }).toFile(out);
    await page.close();
  }

  for (const view of ['desktop', 'phone', 'guides']) {
    const page = await browser.newPage({ viewport: { width: view === 'phone' ? 430 : 1200, height: 200 }, deviceScaleFactor: 2 });
    await page.goto(`http://localhost:${port}/marketing/linkedin/preview.html?theme=${theme}&view=${view}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
    await page.screenshot({ path: join(REVIEW, `preview-${theme}-${view}.png`), fullPage: true });
    await page.close();
  }
  console.log(`${theme}: banners and previews written`);
}

await browser.close();
server.close();
console.log(`safe zone problems: ${problems}`);
