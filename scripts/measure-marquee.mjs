// Measure the JS-driven marquee speed by forcing the page "visible" so its
// requestAnimationFrame loop runs, then sampling the track's translateX.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, userDataDir: fs.mkdtempSync(path.join(os.tmpdir(),'mm-')), args:['--no-sandbox','--window-size=2048,1100'] });
const page = await browser.newPage();
await page.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 1 });
// Force visible BEFORE app scripts attach visibility handlers.
await page.evaluateOnNewDocument(() => {
  Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
  Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
});
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(()=>{});
await page.bringToFront();
await new Promise(r=>setTimeout(r,4000));
const out = await page.evaluate(async () => {
  const s = (ms)=>new Promise(r=>setTimeout(r,ms));
  const pick = () => {
    let best=null;
    for (const el of document.querySelectorAll('div,ul,section')) {
      const r = el.getBoundingClientRect();
      if (r.top < 58 || r.top > 110) continue;
      const cs = getComputedStyle(el);
      if ((cs.transform && cs.transform !== 'none') || el.scrollWidth > el.clientWidth + 50) {
        if (!best || el.scrollWidth > best.scrollWidth) best = el;
      }
    }
    return best;
  };
  const el = pick();
  if (!el) return { err: 'no track' };
  const read = () => { const m = new DOMMatrixReadOnly(getComputedStyle(el).transform); return { tx: m.m41, sl: el.scrollLeft }; };
  const samples = [];
  for (let i=0;i<6;i++){ samples.push({ t: performance.now(), ...read() }); await s(500); }
  const first=samples[0], last=samples[samples.length-1];
  const dt=(last.t-first.t)/1000;
  return {
    scrollW: el.scrollWidth, clientW: Math.round(el.getBoundingClientRect().width),
    samples: samples.map(x=>({tx:Math.round(x.tx), sl:Math.round(x.sl)})),
    dtSec: +dt.toFixed(2),
    pxPerSec_tx: +(((last.tx-first.tx)/dt)).toFixed(1),
    pxPerSec_scroll: +(((last.sl-first.sl)/dt)).toFixed(1),
  };
});
console.log(JSON.stringify(out, null, 2));
await browser.close();
