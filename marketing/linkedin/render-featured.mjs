// Renders the LinkedIn Featured thumbnails from featured.html, in light and dark:
// featured/<slug>-<scheme>-2400x1254.png (upload this one) and -1200x627.png, plus a
// 360px preview in .cache/review/linkedin-featured/ to check the text at the size LinkedIn shows it.
// Usage: node marketing/linkedin/render-featured.mjs [slug ...] [light|dark]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'featured');
const PREVIEW = join(ROOT, '.cache/review/linkedin-featured');
const ALL = ['chen', 'tiger-grain-woodworks', 'launch', 'government', 'werla', 'analemma', 'minicine', 'graffiti-grimoire'];
const ARGS = process.argv.slice(2);
const SCHEMES = ARGS.filter((a) => a === 'light' || a === 'dark');
if (!SCHEMES.length) SCHEMES.push('light', 'dark');
const SLUGS = ARGS.filter((a) => !SCHEMES.includes(a));
if (!SLUGS.length) SLUGS.push(...ALL);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' };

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

await mkdir(OUT, { recursive: true });
await mkdir(PREVIEW, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
let problems = 0;
for (const slug of SLUGS) {
  for (const scheme of SCHEMES) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 627 }, deviceScaleFactor: 2, colorScheme: scheme });
    await page.goto(`http://localhost:${port}/marketing/linkedin/featured.html?slug=${slug}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
    await page.waitForTimeout(300);
    // Nothing may run off the canvas or overlap the text block.
    const issues = await page.evaluate(() => {
      const out = [];
      const box = (el) => el.getBoundingClientRect();
      const text = box(document.querySelector('.text'));
      for (const el of document.querySelectorAll('.text > *')) {
        const r = box(el);
        if (r.left < 40 || r.top < 30 || r.bottom > 597) out.push(`${el.className || el.tagName} outside the margins`);
      }
      for (const el of document.querySelectorAll('.browser, .phone, .art, .check')) {
        const r = box(el);
        if (r.right > 1200 || r.bottom > 627 || r.top < 0) out.push(`${el.className} runs off the canvas`);
        if (r.left < text.right + 16 && r.top < text.bottom && r.bottom > text.top && !el.closest('.check .browser')) {
          const words = [...document.querySelectorAll('.text > *')].some((t) => { const q = box(t); return q.right > r.left - 16 && q.bottom > r.top && q.top < r.bottom; });
          if (words) out.push(`${el.className} overlaps the text`);
        }
      }
      return out;
    });
    const png = await page.screenshot({ type: 'png' });
    const base = join(OUT, `${slug}-${scheme}`);
    const big = await sharp(png).png({ compressionLevel: 9 }).toFile(`${base}-2400x1254.png`);
    await sharp(png).resize({ width: 1200, kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(`${base}-1200x627.png`);
    await sharp(png).resize({ width: 360, kernel: 'lanczos3' }).png().toFile(join(PREVIEW, `${slug}-${scheme}-360.png`));
    problems += issues.length;
    console.log(`${slug} ${scheme}: ${Math.round(big.size / 1024)} KB${issues.length ? ` | ${issues.join('; ')}` : ''}`);
    await page.close();
  }
}
await browser.close();
server.close();
if (problems) process.exitCode = 1;
