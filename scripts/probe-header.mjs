// Probe the live app for the main token-price element box + style.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: fs.mkdtempSync(path.join(os.tmpdir(),'vp-')), args:['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(()=>{});
await new Promise(r=>setTimeout(r,4000));
const res = await page.evaluate(() => {
  const cands = [];
  for (const el of document.querySelectorAll('span,div,p,h1,h2,b,strong')) {
    const t = (el.textContent||'').trim();
    if (!/^\$\s?[\d][\d.,]*/.test(t)) continue;
    if (el.children.length > 1) continue;
    const r = el.getBoundingClientRect();
    if (r.top > 220 || r.left > 900 || r.width < 30) continue;
    const cs = getComputedStyle(el);
    cands.push({ text: t.slice(0,20), x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height), fs: cs.fontSize, fw: cs.fontWeight, color: cs.color });
  }
  cands.sort((a,b)=>parseFloat(b.fs)-parseFloat(a.fs));
  return cands.slice(0,8);
});
console.log(JSON.stringify(res,null,2));
await browser.close();
