// Locate the TradingView logo on a vibecap chart by screenshotting the chart's
// bottom-left corner (the logo is drawn inside the chart canvas, not the DOM).
import fs from "node:fs"; import path from "node:path"; import os from "node:os";
import puppeteer from "puppeteer-core";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const url = process.argv[2] || "https://vibe-ui-v2.vercel.app/vibecaps/8";
const b = await puppeteer.launch({ executablePath: CHROME, headless: "new", userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), "tv-")), args: ["--no-sandbox", "--window-size=2048,1073"] });
const p = await b.newPage();
await p.setViewport({ width: 2048, height: 1073, deviceScaleFactor: 2 });
await p.goto(url, { waitUntil: "networkidle2", timeout: 60000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 7000));

// Find the chart canvas(es) so we know where the bottom-left corner is.
const info = await p.evaluate(() => {
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const canvases = [...document.querySelectorAll("canvas")].map((c) => rect(c)).filter((r) => r.w > 300);
  return { canvases };
});
console.log(JSON.stringify(info, null, 2));

// Screenshot the chart bottom-left (CSS coords; output is 2x). The chart bottom
// is ~666 in our composition; capture a generous band around it.
await p.screenshot({ path: "/Users/alex/Desktop/kek/.tvcorner.png", clip: { x: 0, y: 560, width: 420, height: 150 } });
console.log("saved .tvcorner.png (CSS region 0,560 420x150)");
await b.close();
