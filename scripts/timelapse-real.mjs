// scripts/timelapse-real.mjs
//   Usage:  node scripts/timelapse-real.mjs <ticker> [durationSec] [candleCount]
//
// Builds a timelapse from the REAL GeckoTerminal candles (data/<ticker>.json),
// downsampled to `candleCount` buckets so the on-screen shape matches the actual
// dexscreener chart — flat, chop, spike and all. No invented pattern.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const ticker = process.argv[2];
const DURATION_SEC = Number(process.argv[3] || 12);
const M = Number(process.argv[4] || 64);
if (!ticker) {
  console.error("Usage: node scripts/timelapse-real.mjs <ticker> [durationSec] [candleCount]");
  process.exit(1);
}
const snapPath = path.join(root, "src/pumpfun-screen/data", `${ticker}.json`);
if (!fs.existsSync(snapPath)) {
  console.error(`No fetched snapshot at ${snapPath}. Run: node scripts/pumpfun/fetch.mjs <pool>`);
  process.exit(1);
}
const d = JSON.parse(fs.readFileSync(snapPath, "utf8"));
const all = d.candles;
if (!Array.isArray(all) || all.length < 2) {
  console.error("Snapshot has no candles.");
  process.exit(1);
}

// Window to the real PUMP run-up so the rip is front-loaded (first second is the
// pump) and we don't spend the clip on pre/post chop. WINDOW=full keeps everything.
// The run-up = from the running-minimum low up to the all-time high.
function pumpWindow(c) {
  let minIdx = 0,
    best = 1,
    lowIdx = 0,
    peakIdx = c.length - 1;
  for (let j = 0; j < c.length; j++) {
    if (c[j].l < c[minIdx].l) minIdx = j;
    const m = c[minIdx].l > 0 ? c[j].h / c[minIdx].l : 1;
    if (m > best) {
      best = m;
      lowIdx = minIdx;
      peakIdx = j;
    }
  }
  return { lowIdx, peakIdx };
}
let src = all;
if (process.env.WINDOW !== "full") {
  const { lowIdx, peakIdx } = pumpWindow(all);
  const tail = Math.round((peakIdx - lowIdx) * 0.12); // a little settle after the peak
  src = all.slice(lowIdx, Math.min(all.length, peakIdx + tail + 1));
  if (src.length < 8) src = all; // fallback if the window is too thin
}

// Downsample real 1m candles → buckets (proper OHLC aggregation). Never make
// more buckets than there are real candles, or columns would duplicate.
const M2 = Math.min(M, src.length);
const out = [];
for (let i = 0; i < M2; i++) {
  const a = Math.floor((i * src.length) / M2);
  let b = Math.floor(((i + 1) * src.length) / M2);
  if (b <= a) b = a + 1;
  const grp = src.slice(a, Math.min(src.length, b));
  out.push({
    t: grp[0].t,
    o: grp[0].o,
    h: Math.max(...grp.map((x) => x.h)),
    l: Math.min(...grp.map((x) => x.l)),
    c: grp[grp.length - 1].c,
    v: grp.reduce((s, x) => s + (x.v || 0), 0),
  });
}

// GeckoTerminal sometimes reports market cap on CIRCULATING supply while
// dexscreener (and the user) read FDV on the full ~1B pump.fun supply. Override
// with MCAP_PER_PRICE=<supply> so the on-screen mcap matches dexscreener.
const mp = process.env.MCAP_PER_PRICE
  ? Number(process.env.MCAP_PER_PRICE)
  : d.token.mcapPerPrice || 1;
const data = {
  token: { ...d.token, mcapPerPrice: mp },
  pool: d.pool,
  candles: out,
  ticks: [],
  pumpWindow: {
    startT: out[0].t,
    endT: out[out.length - 1].t,
    basePrice: out[0].o,
    peakPrice: Math.max(...out.map((x) => x.h)),
  },
  fetchedAt: d.fetchedAt,
  source: "timelapse-real:" + ticker,
  mode: "timelapse",
};
fs.writeFileSync(
  path.join(root, "src/pumpfun-screen/data/active.json"),
  JSON.stringify(data, null, 2),
);

const enginePath = path.join(root, "src/pumpfun-screen/engine.ts");
let engineSrc = fs.readFileSync(enginePath, "utf8");
engineSrc = engineSrc.replace(
  /export const WINDOW_SEC = \d+;/,
  `export const WINDOW_SEC = ${DURATION_SEC};`,
);
engineSrc = engineSrc.replace(/tfLabel: "[^"]*",/, 'tfLabel: "1m",');
fs.writeFileSync(enginePath, engineSrc);

const lo = Math.round(Math.min(...out.map((x) => x.l)) * mp);
const hi = Math.round(Math.max(...out.map((x) => x.h)) * mp);
console.log(
  `Real timelapse for ${d.token.symbol}: ${out.length} candles (from ${src.length} real), ` +
    `$${lo.toLocaleString()} -> $${hi.toLocaleString()}, ${DURATION_SEC}s`,
);

if (process.env.GEN_ONLY) process.exit(0);
const child = spawn("node", ["scripts/render.mjs"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, MAKE_COMPOSITION: "PumpFunScreen", MAKE_LANG: "en" },
});
child.on("exit", (code) => process.exit(code ?? 0));
