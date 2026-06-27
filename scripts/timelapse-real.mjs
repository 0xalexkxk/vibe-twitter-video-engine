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
const src = d.candles;
if (!Array.isArray(src) || src.length < 2) {
  console.error("Snapshot has no candles.");
  process.exit(1);
}

// Downsample real 1m candles → M buckets (proper OHLC aggregation).
const out = [];
for (let i = 0; i < M; i++) {
  const a = Math.floor((i * src.length) / M);
  let b = Math.floor(((i + 1) * src.length) / M);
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

const mp = d.token.mcapPerPrice || 1;
const data = {
  token: d.token,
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
