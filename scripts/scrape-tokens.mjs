// Scrape the FULL token ticker list (rank, name, age, icon URL) and download
// every unique token logo.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'https://vibe-ui-v2.vercel.app/vibecaps/154';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: fs.mkdtempSync(path.join(os.tmpdir(),'st-')), args:['--no-sandbox','--window-size=2048,1073'] });
const page = await browser.newPage();
await page.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(()=>{});
await new Promise(r=>setTimeout(r,4000));

const tokens = await page.evaluate(() => {
  // Find the marquee track: widest element in the top strip (y 58-110).
  let track = null;
  for (const el of document.querySelectorAll('div,ul,section')) {
    const r = el.getBoundingClientRect();
    if (r.top < 58 || r.top > 110) continue;
    if (el.scrollWidth > el.clientWidth + 50 || (getComputedStyle(el).transform || 'none') !== 'none') {
      if (!track || el.scrollWidth > track.scrollWidth) track = el;
    }
  }
  if (!track) return { err: 'no track' };
  const out = [];
  const isChain = (u) => /\/chains\/|solana\.png|bsc\.png|ethereum\.png|base\.png/i.test(u || '');
  // Each chip: a button/anchor/div with a rank (#N) + name + age + a token logo.
  for (const chip of track.querySelectorAll('a,button,div')) {
    const r = chip.getBoundingClientRect();
    if (r.width < 60 || r.width > 300) continue; // skip the track container itself
    const txt = (chip.textContent || '').replace(/\s+/g, ' ').trim();
    const m = txt.match(/^#?(\d+)\s*(.+?)\s*((?:\d+d)?\s?(?:\d+h)?)$/);
    if (!m) continue;
    // Collect candidate logo images: <img> not a chain badge, biggest area;
    // else a bg-image that isn't a chain badge.
    const imgs = [...chip.querySelectorAll('img')]
      .map((im) => ({ src: im.currentSrc || im.src, a: (im.naturalWidth || im.getBoundingClientRect().width) * (im.naturalHeight || im.getBoundingClientRect().height) }))
      .filter((x) => x.src && !isChain(x.src))
      .sort((a, b) => b.a - a.a);
    let icon = imgs[0]?.src || '';
    if (!icon) {
      for (const d of chip.querySelectorAll('*')) {
        const um = (getComputedStyle(d).backgroundImage || '').match(/url\("?(.+?)"?\)/);
        if (um && !isChain(um[1])) { icon = um[1]; break; }
      }
    }
    const rank = Number(m[1]);
    if (out.some((o) => o.rank === rank)) continue; // dedupe loop copies
    out.push({ rank, name: m[2].trim(), age: m[3].trim(), icon });
  }
  out.sort((a, b) => a.rank - b.rank);
  return { count: out.length, trackWidth: track.scrollWidth, tokens: out };
});
console.log('tokens found:', tokens.count, '| trackWidth', tokens.trackWidth);

const dir = path.join(root, 'public', 'vibe-desktop', 'tokens');
fs.mkdirSync(dir, { recursive: true });
const manifest = [];
for (const t of tokens.tokens) {
  let file = '';
  if (t.icon) {
    try {
      const buf = Buffer.from(await (await fetch(t.icon)).arrayBuffer());
      const ext = (t.icon.split('?')[0].match(/\.(png|jpg|jpeg|webp|svg|gif)$/i) || [, 'png'])[1].toLowerCase();
      file = `tok-${t.rank}-${t.name.replace(/[^a-z0-9]/gi, '') || 'x'}.${ext}`;
      fs.writeFileSync(path.join(dir, file), buf);
    } catch (e) { console.log('  icon fail', t.rank, t.name, e.message); }
  }
  manifest.push({ ...t, file });
  console.log(`  #${t.rank} ${t.name} ${t.age}  → ${file || '(no icon)'}`);
}
fs.writeFileSync(path.join(dir, 'tokens.json'), JSON.stringify(manifest, null, 2));
console.log('✅ saved', manifest.length, 'tokens → public/vibe-desktop/tokens/');
await browser.close();
