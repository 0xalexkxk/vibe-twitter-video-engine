// Record a fixed region of the live page over time to study an animation.
//   node scripts/record-region.mjs <url> <x> <y> <w> <h> <frames> <intervalMs>
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const [url, x, y, w, h, frames, interval] = [
  process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154',
  Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 0),
  Number(process.argv[5] ?? 430), Number(process.argv[6] ?? 72),
  Number(process.argv[7] ?? 20), Number(process.argv[8] ?? 150),
];
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: fs.mkdtempSync(path.join(os.tmpdir(),'rr-')), args:['--no-sandbox','--window-size=2048,1073'] });
const page = await browser.newPage();
await page.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 2 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(()=>{});
await new Promise(r => setTimeout(r, 3500));
const outDir = path.join(root, 'scrape', 'region-frames');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const clip = { x, y, width: w, height: h };
for (let i = 0; i < frames; i++) {
  await page.screenshot({ path: path.join(outDir, `r${String(i).padStart(2,'0')}.png`), clip });
  await new Promise(r => setTimeout(r, interval));
}
// Also dump any CSS animation on elements inside the region
const anims = await page.evaluate((box) => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.left < box.x - 5 || r.top < box.y - 5 || r.right > box.x + box.w + 5 || r.bottom > box.y + box.h + 5) continue;
    if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(el);
    if (cs.animationName && cs.animationName !== 'none') {
      out.push({ tag: el.tagName, cls: (el.className||'').toString().slice(0,40), animationName: cs.animationName, dur: cs.animationDuration, timing: cs.animationTimingFunction, iter: cs.animationIterationCount });
    }
    if (cs.transitionDuration && cs.transitionDuration !== '0s') {
      out.push({ tag: el.tagName, cls: (el.className||'').toString().slice(0,40), transition: cs.transitionProperty, dur: cs.transitionDuration, timing: cs.transitionTimingFunction });
    }
  }
  return out.slice(0, 30);
}, { x, y, w, h });
fs.writeFileSync(path.join(outDir, 'anims.json'), JSON.stringify(anims, null, 2));
console.log(`✅ ${frames} frames + anims.json → scrape/region-frames/`);
console.log('animated elements in region:', anims.length);
console.log(JSON.stringify(anims.slice(0, 10), null, 2));
await browser.close();
