// Headless scraper for the live Vibe UI — extracts the real design tokens so we
// can match the build 1:1 (colors, fonts, radii, CSS animations/keyframes).
//   node scripts/scrape-vibe.mjs <url> [width] [height]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app';
const width = Number(process.argv[3] || 1920);
const height = Number(process.argv[4] || 1080);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-scrape-')),
  args: ['--no-sandbox', `--window-size=${width},${height}`],
});
const page = await browser.newPage();
await page.setViewport({ width, height, deviceScaleFactor: 1 });
console.log(`→ loading ${url} @ ${width}×${height}`);
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch((e) => console.log('nav warn:', e.message));

// Wait for the chart to actually render: poll for a canvas or an SVG/DOM node
// with many candle-like children. Up to 25s, then settle.
const chartInfo = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const looksLikeChart = () => {
    const canvases = [...document.querySelectorAll('canvas')].filter((c) => c.width > 300 && c.height > 150);
    if (canvases.length) return { type: 'canvas', n: canvases.length, box: canvases[0].getBoundingClientRect() };
    // big SVG with many rect/path children = candles
    for (const svg of document.querySelectorAll('svg')) {
      const r = svg.getBoundingClientRect();
      const kids = svg.querySelectorAll('rect,path,line').length;
      if (r.width > 400 && r.height > 200 && kids > 30) return { type: 'svg', n: kids, box: r };
    }
    return null;
  };
  for (let i = 0; i < 50; i++) { // ~25s
    const hit = looksLikeChart();
    if (hit) { await sleep(1500); return { ...hit, waitedMs: i * 500 }; }
    await sleep(500);
  }
  return { type: 'none', waitedMs: 25000 };
});
console.log('chart:', JSON.stringify(chartInfo));
await new Promise((r) => setTimeout(r, 1500));

const data = await page.evaluate(() => {
  const out = {};

  // 1. :root CSS custom properties
  const rootStyle = getComputedStyle(document.documentElement);
  out.cssVars = {};
  for (let i = 0; i < rootStyle.length; i++) {
    const p = rootStyle[i];
    if (p.startsWith('--')) out.cssVars[p] = rootStyle.getPropertyValue(p).trim();
  }

  // 2. Loaded fonts
  out.fonts = [...new Set([...document.fonts].map((f) => `${f.family} ${f.weight} ${f.style}`))];

  // 3. Keyframes + animation/transition rules from same-origin stylesheets
  out.keyframes = [];
  out.animatedRules = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    if (!rules) continue;
    for (const rule of rules) {
      if (rule.type === CSSRule.KEYFRAMES_RULE) {
        out.keyframes.push(rule.cssText.slice(0, 600));
      } else if (rule.style && (rule.style.animation || rule.style.transition || rule.style.animationName)) {
        const a = rule.style.animation || rule.style.animationName;
        const t = rule.style.transition;
        out.animatedRules.push({ sel: rule.selectorText, animation: a, transition: t });
      }
    }
  }
  out.keyframes = out.keyframes.slice(0, 40);
  out.animatedRules = out.animatedRules.slice(0, 60);

  // 4. Design-token frequency: colors / bg / radius / font over visible elements
  const colors = {}, bgs = {}, radii = {}, fams = {}, sizes = {};
  const bump = (o, k) => { if (k && k !== 'rgba(0, 0, 0, 0)' && k !== 'none' && k !== '0px') o[k] = (o[k] || 0) + 1; };
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    bump(colors, cs.color);
    bump(bgs, cs.backgroundColor);
    bump(radii, cs.borderRadius);
    bump(fams, cs.fontFamily);
    bump(sizes, cs.fontSize);
  }
  const top = (o, n = 15) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  out.topColors = top(colors);
  out.topBackgrounds = top(bgs);
  out.topRadii = top(radii);
  out.topFontFamilies = top(fams, 6);
  out.topFontSizes = top(sizes);

  out.title = document.title;
  out.bodyBg = getComputedStyle(document.body).backgroundColor;
  return out;
});

data.chartInfo = chartInfo;
const outDir = path.join(root, 'scrape');
fs.mkdirSync(outDir, { recursive: true });
const slug = (process.argv[5] || `${width}x${height}`).replace(/[^a-z0-9]/gi, '_');
const stamp = slug;
fs.writeFileSync(path.join(outDir, `vibe-tokens-${stamp}.json`), JSON.stringify(data, null, 2));
await page.screenshot({ path: path.join(outDir, `vibe-shot-${stamp}.png`), fullPage: false });
console.log(`✅ wrote scrape/vibe-tokens-${stamp}.json + screenshot`);
console.log('title:', data.title, '| bodyBg:', data.bodyBg);
console.log('fonts:', data.fonts.slice(0, 8));
console.log('cssVars keys:', Object.keys(data.cssVars).length, '| keyframes:', data.keyframes.length, '| animatedRules:', data.animatedRules.length);

await browser.close();
