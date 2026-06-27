// Find the exact font files the live Vibe app loads, and download them.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-fonts-')),
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 4000));

const fontUrls = await page.evaluate(() =>
  performance.getEntriesByType('resource')
    .map((e) => e.name)
    .filter((n) => /\.(woff2?|ttf|otf)(\?|$)/i.test(n)),
);
console.log('font files found:', fontUrls.length);
fontUrls.forEach((u) => console.log('  ', u));

const fontDir = path.join(root, 'public', 'fonts');
fs.mkdirSync(fontDir, { recursive: true });
const saved = [];
for (const u of fontUrls) {
  try {
    const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
    let name = decodeURIComponent(u.split('/').pop().split('?')[0]);
    name = name.replace(/[^a-z0-9._-]/gi, '_');
    fs.writeFileSync(path.join(fontDir, name), buf);
    saved.push(`${name} (${(buf.length / 1024).toFixed(0)}kb)`);
  } catch (e) {
    console.log('  download failed:', u, e.message);
  }
}
console.log('saved:', saved);
await browser.close();
