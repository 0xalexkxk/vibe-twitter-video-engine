// Measure the token ticker marquee: its scroll speed (px/sec) + token list.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: fs.mkdtempSync(path.join(os.tmpdir(),'pm-')), args:['--no-sandbox','--window-size=2048,1073'] });
const page = await browser.newPage();
await page.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(()=>{});
await new Promise(r=>setTimeout(r,4000));

// Identify the marquee track: a wide element in the top strip (y 60-105) whose
// scrollWidth exceeds the viewport, or that carries a translate transform.
const found = await page.evaluate(() => {
  const cands = [];
  for (const el of document.querySelectorAll('div,ul,section')) {
    const r = el.getBoundingClientRect();
    if (r.top < 58 || r.top > 110) continue;
    const cs = getComputedStyle(el);
    const overflowing = el.scrollWidth > el.clientWidth + 50;
    const hasTx = cs.transform && cs.transform !== 'none';
    if (overflowing || hasTx) cands.push({ overflowing, hasTx, scrollW: el.scrollWidth, clientW: Math.round(r.width), top: Math.round(r.top), transform: cs.transform.slice(0, 60) });
  }
  return cands.slice(0, 8);
});
console.log('marquee candidates:', JSON.stringify(found, null, 2));

// Sample the first transform-bearing track's translateX over 1s.
const sample = await page.evaluate(async () => {
  const s = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = () => {
    for (const el of document.querySelectorAll('div,ul,section')) {
      const r = el.getBoundingClientRect();
      if (r.top < 58 || r.top > 110) continue;
      const cs = getComputedStyle(el);
      if ((cs.transform && cs.transform !== 'none') || el.scrollWidth > el.clientWidth + 50) return el;
    }
    return null;
  };
  const el = pick();
  if (!el) return null;
  const tx = (e) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(e).transform);
    return { tx: m.m41, scrollLeft: e.scrollLeft };
  };
  const a = tx(el); const aS = performance.now();
  await s(1000);
  const b = tx(el); const bS = performance.now();
  const dt = (bS - aS) / 1000;
  return { dtSec: dt, dTranslateX: b.tx - a.tx, dScrollLeft: b.scrollLeft - a.scrollLeft, pxPerSecTranslate: (b.tx - a.tx) / dt, pxPerSecScroll: (b.scrollLeft - a.scrollLeft) / dt };
});
console.log('speed sample:', JSON.stringify(sample, null, 2));

// Token list text from the strip.
const tokens = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('button,a,div')) {
    const r = el.getBoundingClientRect();
    if (r.top < 60 || r.top > 100 || r.width < 50 || r.width > 260) continue;
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (/#?\d+.*[A-Z]{2,}/.test(t) || /\d+[dh]/.test(t)) out.push(t.slice(0, 40));
  }
  return [...new Set(out)].slice(0, 20);
});
console.log('tokens:', JSON.stringify(tokens, null, 2));

// Web Animations API — real timing even if visually paused in headless.
const waapi = await page.evaluate(() => {
  const out = [];
  const anims = document.getAnimations ? document.getAnimations() : [];
  for (const a of anims) {
    try {
      const t = a.effect.getTiming();
      const kf = a.effect.getKeyframes().map((k) => k.transform || '').filter(Boolean);
      const tgt = a.effect.target; const r = tgt.getBoundingClientRect();
      out.push({ dur: t.duration, iter: t.iterations, easing: t.easing, playbackRate: a.playbackRate, kf, targetTop: Math.round(r.top), scrollW: tgt.scrollWidth });
    } catch (e) { /* */ }
  }
  return { count: anims.length, anims: out.slice(0, 12) };
});
console.log('waapi:', JSON.stringify(waapi, null, 2));
await browser.close();
