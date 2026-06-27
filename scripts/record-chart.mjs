// Record the live Vibe chart over time to study its animation: N screenshots
// of the chart canvas region, every INTERVAL ms.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';
const N = Number(process.argv[3] || 14);
const INTERVAL = Number(process.argv[4] || 600);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: fs.mkdtempSync(path.join(os.tmpdir(),'vr-')), args:['--no-sandbox', '--window-size=2048,1073'] });
const page = await browser.newPage();
await page.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(()=>{});
const box = await page.evaluate(async () => {
  const s=(ms)=>new Promise(r=>setTimeout(r,ms));
  for (let i=0;i<50;i++){ const c=[...document.querySelectorAll('canvas')].find(c=>c.getBoundingClientRect().width>300); if(c){await s(1500); const r=c.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};} await s(500);} return null;
});
console.log('chart box:', JSON.stringify(box));
const outDir = path.join(root, 'scrape', 'chart-frames');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (let i = 0; i < N; i++) {
  await page.screenshot({ path: path.join(outDir, `f${String(i).padStart(2,'0')}.png`), clip: box });
  await new Promise(r => setTimeout(r, INTERVAL));
}
console.log(`✅ ${N} frames → scrape/chart-frames/`);
await browser.close();
