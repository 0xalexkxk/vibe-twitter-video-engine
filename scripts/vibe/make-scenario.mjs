// Generate a "small token move, big leveraged PnL" scenario for the VibeDesktop
// clip. The point of the video: the token only pumps a few percent, but at 20x
// the position is up a lot — and the numbers tick SLOWLY (real-tape cadence),
// not the frantic whip of a hot real minute.
//
// Usage: node scripts/vibe/make-scenario.mjs [pumpPercent]   (default 3)
//
// It keeps the existing token block (symbol/name/avatar/mcapPerPrice) and only
// rewrites the price action: a calm accumulation history, then a gentle ease-in
// climb of `pumpPercent` over the live window, fed by sparse smooth ticks against
// a deep pool so the price path barely wiggles.
import fs from "node:fs";

const OUT = "src/pumpfun-screen/data/active.json";
const prev = JSON.parse(fs.readFileSync(OUT, "utf8"));

// Engine constants this must agree with (src/pumpfun-screen/engine.ts).
const PREV_TAIL_SEC = 5;
const WINDOW_SEC = 15; // clip length in real seconds → T1 = T0 + WINDOW_SEC

const PUMP_PCT = Number(process.argv[2] ?? 3) / 100; // token rise across the clip
const mp = prev.token.mcapPerPrice || 340;
const P0 = 0.0039 / mp; // base price so entry ≈ $0.0039 (matches the baked header)
const peak = P0 * (1 + PUMP_PCT);

const gMin = 1781647800; // god-minute boundary (divisible by 60)
const T0 = gMin - PREV_TAIL_SEC; // first live frame
const T1 = T0 + WINDOW_SEC; // last live frame → climb must reach `peak` here

const lcg = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const rng = lcg(0xc0ffee);

// ---- Live window ticks: ease-in climb P0 → peak over [T0, T1], 1/sec, tiny
// noise. Reaching `peak` exactly at T1 makes the final PnL = leverage × PUMP_PCT.
const ticks = [];
const STEP = 1; // one tick per second → ~16 ticks in the window (engine needs ≥8)
for (let t = T0; t <= T1 + 5; t += STEP) {
  const frac = Math.min(1, (t - T0) / (T1 - T0));
  const eased = Math.pow(frac, 1.4); // gentle acceleration (a pump building)
  const price = (P0 + (peak - P0) * eased) * (1 + (rng() - 0.5) * 0.0006); // ±0.03%
  ticks.push({ t, price, usd: 70 + rng() * 130, kind: rng() < 0.8 ? "buy" : "sell" });
}

// ---- Calm accumulation history: 56 one-minute candles drifting gently around
// P0 (sub-1% bodies) so the god minute is unambiguously the biggest move, and
// the chart reads as a quiet token that just started to move. One sparse tick
// per minute (1 each → ignored by godMinute, which needs ≥2 per bucket).
const candles = [];
let c = P0;
for (let m = 56; m >= 1; m--) {
  const o = c;
  c = Math.max(P0 * 0.97, Math.min(P0 * 1.03, o * (1 + (rng() - 0.5) * 0.01)));
  const h = Math.max(o, c) * (1 + rng() * 0.003);
  const l = Math.min(o, c) * (1 - rng() * 0.003);
  candles.push({ t: gMin - m * 60, o, h, l, c, v: 2500 + rng() * 4000 });
  ticks.push({ t: gMin - m * 60 + 30, price: c, usd: 50 + rng() * 90, kind: rng() < 0.5 ? "buy" : "sell" });
}

const data = {
  token: prev.token,
  pool: { liquidityUsd: 8_000_000, reserveBase: null, reserveQuote: null }, // deep → smooth path
  candles,
  ticks: ticks.sort((a, b) => a.t - b.t),
  pumpWindow: { startT: gMin, endT: T1, basePrice: P0, peakPrice: peak },
  fetchedAt: new Date().toISOString(),
  source: `scenario:${prev.token.symbol.toLowerCase()}-${process.argv[2] ?? 3}pct`,
};

fs.writeFileSync(OUT, JSON.stringify(data, null, 2));
console.log(
  `wrote ${OUT}\n  pump ${(PUMP_PCT * 100).toFixed(1)}%  entry $${(P0 * mp).toFixed(6)} → peak $${(peak * mp).toFixed(6)}\n  ticks ${data.ticks.length}  candles ${candles.length}`,
);
