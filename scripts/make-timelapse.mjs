// scripts/make-timelapse.mjs
//   Usage:  node scripts/make-timelapse.mjs <config-name>
//
// Reads configs/<name>.json, generates a full candle series along its
// `timelapse.pattern` anchors, and writes active.json with mode:"timelapse".
// PumpFunScreen then fast-forwards the whole series candle-by-candle.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const configName = process.argv[2];
if (!configName) {
  console.error("Usage: node scripts/make-timelapse.mjs <config-name>");
  process.exit(1);
}
const configPath = path.join(root, "configs", `${configName}.json`);
if (!fs.existsSync(configPath)) {
  console.error(`Config not found: ${configPath}`);
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(configPath, "utf8"));
const tl = cfg.timelapse;
if (!tl || !Array.isArray(tl.pattern) || tl.pattern.length < 2) {
  console.error("Config needs a `timelapse.pattern` array (>=2 anchors).");
  process.exit(1);
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}
function noise(pct) {
  return 1 + rand(-pct, pct);
}
function smoothstep(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}
function interpAnchors(anchors, frac) {
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1];
    const b = anchors[i];
    if (frac <= b.frac) {
      const local = (frac - a.frac) / (b.frac - a.frac);
      return a.mcap + (b.mcap - a.mcap) * smoothstep(local);
    }
  }
  return anchors[anchors.length - 1].mcap;
}

const DURATION_SEC = tl.duration ?? 15;
const N = tl.candleCount ?? 60;
const launchMcap = tl.launchMcap ?? tl.pattern[0].mcap;
const BASE_PRICE = 0.00001;
const MCAP_PER_PRICE = launchMcap / BASE_PRICE;
const mcapToPrice = (m) => m / MCAP_PER_PRICE;

const NOW = Math.floor(Date.now() / 1000);
const candles = [];
let prev = mcapToPrice(tl.pattern[0].mcap);
for (let i = 0; i < N; i++) {
  const t = NOW - (N - i) * 60;
  const fracCurr = (i + 0.5) / N;
  // Heavier per-candle noise → real red/green alternation + jagged bodies even
  // inside an uptrend (matches the texture of real GLUE candles, not a smooth line).
  const targetClose =
    mcapToPrice(interpAnchors(tl.pattern, Math.min(1, fracCurr))) * noise(0.045);
  const o = prev;
  const c = targetClose;
  const swing = Math.abs(c - o) / Math.max(o, c);
  const wickPct = Math.max(0.018, swing * 0.75);
  const h = Math.max(o, c) * (1 + rand(wickPct * 0.4, wickPct * 1.6));
  const l = Math.min(o, c) * (1 - rand(wickPct * 0.4, wickPct * 1.4));
  candles.push({ t, o, h, l, c, v: rand(400, 8000) * (1 + Math.abs(swing) * 5) });
  prev = c;
}

const peakPrice = Math.max(...candles.map((k) => k.h));
const data = {
  token: {
    name: cfg.name,
    symbol: cfg.ticker,
    avatar: cfg.avatar,
    mcapPerPrice: MCAP_PER_PRICE,
  },
  pool: { liquidityUsd: cfg.poolLiquidity ?? 120000, reserveBase: null, reserveQuote: null },
  candles,
  ticks: [],
  pumpWindow: {
    startT: candles[0].t,
    endT: candles[candles.length - 1].t,
    basePrice: BASE_PRICE,
    peakPrice,
  },
  fetchedAt: new Date(NOW * 1000).toISOString(),
  source: "timelapse:" + configName,
  mode: "timelapse",
};

fs.writeFileSync(
  path.join(root, "src/pumpfun-screen/data/active.json"),
  JSON.stringify(data, null, 2),
);

// Clip length: timelapse runs the whole series over DURATION_SEC seconds.
const enginePath = path.join(root, "src/pumpfun-screen/engine.ts");
let engineSrc = fs.readFileSync(enginePath, "utf8");
engineSrc = engineSrc.replace(
  /export const WINDOW_SEC = \d+;/,
  `export const WINDOW_SEC = ${DURATION_SEC};`,
);
engineSrc = engineSrc.replace(/tfLabel: "[^"]*",/, `tfLabel: "${cfg.timeframe ?? "1m"}",`);
fs.writeFileSync(enginePath, engineSrc);

console.log(
  `Generated timelapse active.json for ${cfg.ticker}: ${candles.length} candles, ${DURATION_SEC}s`,
);

if (process.env.GEN_ONLY) process.exit(0);

const child = spawn("node", ["scripts/render.mjs"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, MAKE_COMPOSITION: "PumpFunScreen", MAKE_LANG: "en" },
});
child.on("exit", (code) => process.exit(code ?? 0));
