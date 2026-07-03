// Capture a high-res baseplate of the LIVE Vibe desktop app (chart loaded) +
// the exact bounding boxes we need to position live overlays on top.
//   node scripts/capture-baseplate.mjs <url> <width> <height>
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';
const W = Number(process.argv[3] || 2048);
const H = Number(process.argv[4] || 1073);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-base-')),
  args: ['--no-sandbox', `--window-size=${W},${H}`, '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 }); // retina-crisp
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
// wait for chart canvas
await page.evaluate(async () => {
  const s = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 50; i++) {
    if ([...document.querySelectorAll('canvas')].some((c) => c.width > 300 && c.height > 150)) break;
    await s(500);
  }
  await s(2000);
});

const boxes = await page.evaluate(() => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const out = {};
  // chart: largest canvas
  const canv = [...document.querySelectorAll('canvas')].filter((c) => c.getBoundingClientRect().width > 300)
    .sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
  if (canv) out.chartCanvas = rect(canv);
  // header price: smallest element whose text matches a $price
  let best = null;
  for (const el of document.querySelectorAll('span,div,p,h1,h2')) {
    const t = (el.textContent || '').trim();
    if (/^\$[\d.,]+$/.test(t) && el.children.length === 0) {
      const r = el.getBoundingClientRect();
      if (r.top < 160 && r.width > 40 && (!best || r.width < best.w)) best = { ...rect(el), text: t };
    }
  }
  if (best) out.headerPrice = best;
  // positions area: element containing the empty-state text
  for (const el of document.querySelectorAll('div,section')) {
    const t = (el.textContent || '').toLowerCase();
    if ((t.includes('no open positions') || t.includes('connect wallet to view')) && el.getBoundingClientRect().width > 600) {
      out.positionsArea = rect(el); break;
    }
  }
  return out;
});
console.log('boxes:', JSON.stringify(boxes, null, 2));

const outDir = path.join(root, 'public', 'vibe-desktop');
fs.mkdirSync(outDir, { recursive: true });
// screenshot at dsf2 then it's 2x; save as-is (crisp). Note: clip in CSS px.
await page.screenshot({ path: path.join(outDir, 'live-baseplate@2x.png'), clip: { x: 0, y: 0, width: W, height: H } });
fs.writeFileSync(path.join(root, 'scrape', 'live-boxes.json'), JSON.stringify(boxes, null, 2));
console.log('✅ saved public/vibe-desktop/live-baseplate@2x.png + scrape/live-boxes.json');
await browser.close();
