// Renders the LinkedIn company page logo: the flask on the site's light and dark backgrounds,
// logo-<theme>-1200x1200.png (upload this one) and -400x400.png (LinkedIn's recommended size).
// Colors come from src/styles/tokens.css. The flask also fits inside a circle crop.
// Usage: node marketing/linkedin/render-logo.mjs [light|dark]
import sharp from 'sharp';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const REVIEW = join(ROOT, '.cache/review/linkedin');
const css = await readFile(join(ROOT, 'src/styles/tokens.css'), 'utf8');
const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))[1];
const THEMES = {
  light: { bg: token('paper'), mark: token('accent') },
  dark: { bg: token('night'), mark: token('accent-bright') },
};
const only = process.argv.slice(2).filter((a) => THEMES[a]);

// The same flask as the site header: 106 x 109 units, drawn at 64% of the square's height.
const SIZE = 1200;
const SCALE = (SIZE * 0.64) / 109;
const svg = ({ bg, mark }) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
<rect width="100%" height="100%" fill="${bg}"/>
<g transform="translate(${SIZE / 2} ${SIZE / 2}) scale(${SCALE}) translate(-340 -97)" fill="none">
<path d="M 308,112 C 320,121 358,104 373,112 L 386,138 Q 389,145 377,145 L 303,145 Q 291,145 295,138 Z" fill="${mark}" opacity="0.4"/>
<path d="M 323,45 L 323,80 L 295,138 Q 291,145 303,145 L 377,145 Q 389,145 386,138 L 357,80 L 357,45" stroke="${mark}" stroke-width="8" stroke-linejoin="round"/>
</g></svg>`;

await mkdir(REVIEW, { recursive: true });
const out = {};
for (const theme of only.length ? only : Object.keys(THEMES)) {
  const png = await sharp(Buffer.from(svg(THEMES[theme]))).flatten({ background: THEMES[theme].bg }).png({ compressionLevel: 9 }).toBuffer();
  await sharp(png).toFile(join(HERE, `logo-${theme}-1200x1200.png`));
  await sharp(png).resize(400, 400, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(join(HERE, `logo-${theme}-400x400.png`));
  out[theme] = png;
  console.log(theme, THEMES[theme].bg, THEMES[theme].mark);
}

// Preview: each logo at 400, 128, 48, and 32px, and as a circle, on LinkedIn-like light and dark pages.
if (out.light && out.dark) {
  const circle = Buffer.from('<svg width="128" height="128"><circle cx="64" cy="64" r="64"/></svg>');
  const layers = [];
  for (const [row, page] of ['#ffffff', '#1b1f23'].entries()) {
    layers.push({ input: { create: { width: 1300, height: 460, channels: 3, background: page } }, left: 0, top: row * 460 });
    for (const [col, theme] of ['light', 'dark'].entries()) {
      const x = 30 + col * 640;
      const y = 30 + row * 460;
      const at = (s) => sharp(out[theme]).resize(s, s).png().toBuffer();
      layers.push({ input: await at(400), left: x, top: y }, { input: await at(128), left: x + 420, top: y }, { input: await at(48), left: x + 420, top: y + 148 }, { input: await at(32), left: x + 488, top: y + 156 },
        { input: await sharp(await at(128)).composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer(), left: x + 420, top: y + 230 });
    }
  }
  await sharp({ create: { width: 1300, height: 920, channels: 3, background: '#ffffff' } }).composite(layers).png().toFile(join(REVIEW, 'logo-preview.png'));
}
