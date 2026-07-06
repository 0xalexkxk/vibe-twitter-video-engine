/* ------------------------------------------------------------------ *
 * pricePath — replay a REAL memecoin pump tick-by-tick into a per-frame
 * live-price series for the chart.
 *
 * The model, in one paragraph:
 *   • Real trades are ANCHORS. The price at each trade's mapped frame is
 *     exactly that trade's executed price — the true sequence, with all the
 *     real up-down-up-down chop intact. We never invent the macro shape.
 *   • TIME → FRAME is linear. The window's real time span [startT, endT] is
 *     stretched across [0, totalFrames). Real minutes compress into the clip;
 *     the ORDER and STRUCTURE of the prices survive untouched.
 *   • BETWEEN anchors the tape is not a dead staircase. We ease the base
 *     price between the two anchor prices, then add a liquidity-scaled
 *     micro-impact wiggle: a swap of `usd` against `liquidityUsd` moves price
 *     by roughly usd/liquidityUsd (constant-product intuition), so thinner
 *     pools / bigger trades → bigger jitter and a bigger visible step at the
 *     anchor. The wiggle is built to REVERSE often (negative autocorrelation),
 *     so the chart visibly oscillates like a live tape.
 *   • Everything is deterministic: a small LCG seeded from the frame index.
 *     No Math.random, no Date. One pass, finite outputs.
 * ------------------------------------------------------------------ */

import { Easing, interpolate } from "remotion";

export interface Tick {
  t: number;
  price: number;
  usd: number;
  kind: "buy" | "sell";
}

export interface Pool {
  liquidityUsd: number;
  reserveBase: number | null;
  reserveQuote: number | null;
}

export interface PriceFrame {
  price: number; // TOKEN price in USD (same unit as Tick.price)
  up: boolean;
}

const EASE = Easing.bezier(0.4, 0, 0.2, 1);

const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, x));

/** Deterministic LCG seeded per frame — same frame always yields the same
 *  draw, so the path is pure. Returns a sequence of values in [0, 1). */
function lcg(seed: number) {
  let s = (seed ^ 0x9e3779b1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Liquidity-scaled impact fraction for a trade of `usd` against the pool.
 *  Constant-product: a swap moves price by ~ usd / liquidityUsd. Clamped so a
 *  whale in a dust pool can't blow the wiggle past a sane band. */
function impactFraction(usd: number, liquidityUsd: number): number {
  if (!(liquidityUsd > 0) || !(usd > 0)) return 0.0015;
  return clamp(usd / liquidityUsd, 0.0004, 0.06);
}

/** Macro shape of the synth walk's climb (fractions of the clip). Defaults give
 *  the classic slow-base → boom → settle. A front-loaded shape (riseStart ~0,
 *  boomPow ~1) makes the rip visible from the very first second — used by the
 *  historical god candle so the pump reads as ripping immediately. */
export interface WalkShape {
  riseStart: number; // frac before which the price sits flat at base
  boomPow: number; // climb contrast: >1 ease-in (flat early), <1 ease-out
  settleStart: number; // frac after which it eases from peak to a touch below
  /** Optional pump-and-dump macro: [frac, level 0..1] anchors the price walks
   *  through (level 0 = basePrice, 1 = peakPrice). When present it OVERRIDES the
   *  monotonic riseStart/boomPow/settleStart curve, so the single live candle
   *  rips, pulls back, rips again — a real-time pump that dips on the way up. */
  anchors?: Array<[number, number]>;
}
const DEFAULT_SHAPE: WalkShape = {
  riseStart: 0.28,
  boomPow: 2.1,
  settleStart: 0.82,
};

// Smootherstep — ease with zero velocity at both ends, for organic anchor-to-
// anchor motion (each pump/dip accelerates out and settles in).
function smoother(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function buildPricePath(
  ticks: Tick[],
  pool: Pool,
  opts: {
    totalFrames: number;
    fps: number;
    pumpWindow: { startT: number; endT: number; basePrice: number; peakPrice: number };
    walkShape?: WalkShape;
  },
): PriceFrame[] {
  const { totalFrames, pumpWindow, walkShape } = opts;
  const { startT, endT, basePrice, peakPrice } = pumpWindow;
  const N = Math.max(1, Math.floor(totalFrames));

  // ---- Fallback: no real ticks → liquidity-scaled oscillating random walk ----
  if (!ticks || ticks.length === 0) {
    return synthWalk(pool, basePrice, peakPrice, N, walkShape);
  }

  // ---- 1. Select the window (inclusive), sorted ascending by time ----
  const sorted = [...ticks].sort((a, b) => a.t - b.t);
  let windowTicks = sorted.filter((tk) => tk.t >= startT && tk.t <= endT);
  if (windowTicks.length < 8) windowTicks = sorted; // widen to all ticks

  // Degenerate: a single usable anchor → flat-ish walk around it.
  if (windowTicks.length < 2) {
    const p = windowTicks[0]?.price ?? basePrice;
    return synthWalk(pool, p, p * 1.0001, N);
  }

  // ---- 2. Map real time → frames (linear over the window span) ----
  const t0 = windowTicks[0].t;
  const t1 = windowTicks[windowTicks.length - 1].t;
  const span = t1 - t0 || 1;
  // Anchor frame for each tick. First → 0, last → N-1. Strictly increasing.
  const anchorFrame: number[] = windowTicks.map((tk) =>
    clamp(Math.round(((tk.t - t0) / span) * (N - 1)), 0, N - 1),
  );
  for (let i = 1; i < anchorFrame.length; i++) {
    if (anchorFrame[i] <= anchorFrame[i - 1]) {
      anchorFrame[i] = Math.min(anchorFrame[i - 1] + 1, N - 1);
    }
  }

  const floorPrice = Math.max(1e-15, basePrice * 0.5);

  // ---- 3. Stepwise replay with liquidity micro-fill ----
  const out: PriceFrame[] = new Array(N);
  let prev = windowTicks[0].price;
  let lastWiggle = 0; // for negative autocorrelation → flicker / reversals

  // Walk segment by segment so anchors land exactly on their frames.
  let seg = 0; // index of the LEFT anchor of the current segment
  for (let f = 0; f < N; f++) {
    // advance the segment so anchorFrame[seg] <= f <= anchorFrame[seg+1]
    while (
      seg < windowTicks.length - 2 &&
      f > anchorFrame[seg + 1]
    ) {
      seg++;
    }

    const aF = anchorFrame[seg];
    const bF = anchorFrame[Math.min(seg + 1, windowTicks.length - 1)];
    const aP = windowTicks[seg].price;
    const bP = windowTicks[Math.min(seg + 1, windowTicks.length - 1)].price;

    let price: number;
    const onAnchor = f === aF || f === bF;

    if (onAnchor) {
      // Exact real trade price at this anchor frame.
      price = f === bF ? bP : aP;
    } else {
      // Eased base between the two real prices (not a straight glide — the
      // ease gives little stalls near each anchor).
      const local = clamp((f - aF) / Math.max(1, bF - aF), 0, 1);
      const base = interpolate(EASE(local), [0, 1], [aP, bP]);

      // Liquidity-scaled micro-impact. Both bracketing trades push the
      // amplitude: a fat trade against a thin pool ripples the gap harder.
      const impA = impactFraction(windowTicks[seg].usd, pool.liquidityUsd);
      const impB = impactFraction(
        windowTicks[Math.min(seg + 1, windowTicks.length - 1)].usd,
        pool.liquidityUsd,
      );
      const impact = (impA + impB) * 0.5;

      // Deterministic draw for this frame.
      const rng = lcg(f * 2654435761 + seg);
      // Raw noise in [-1, 1], with negative autocorrelation so it reverses.
      let wiggle = rng() * 2 - 1;
      wiggle -= 0.55 * lastWiggle; // mean-revert → up-down-up-down chop
      if (rng() > 0.9) wiggle *= 2.4; // occasional spurt (throws a wick)
      if (rng() < 0.32) wiggle *= 0.12; // occasional stall (waiting on a fill)
      lastWiggle = wiggle;

      // Amplitude: impact fraction times the base, with a small floor so the
      // line never goes perfectly dead even in a deep pool. Mid-segment gets
      // the most movement; it tapers toward the anchors so they read clean.
      const taper = Math.sin(local * Math.PI); // 0 at anchors, 1 in the middle
      const amp = base * (impact * 0.9 + 0.0012) * (0.5 + 1.1 * taper);
      price = base + wiggle * amp;
    }

    price = Math.max(floorPrice, price);
    if (!Number.isFinite(price)) price = prev;

    out[f] = { price, up: f === 0 ? true : price >= prev };
    prev = price;
  }

  return out;
}

/* ------------------------------------------------------------------ *
 * Fallback walk — liquidity-scaled, heavily oscillating, deterministic.
 * Rises base → peak then settles slightly below peak. Strong reversals.
 * ------------------------------------------------------------------ */
function synthWalk(
  pool: Pool,
  basePrice: number,
  peakPrice: number,
  N: number,
  shape: WalkShape = DEFAULT_SHAPE,
): PriceFrame[] {
  const out: PriceFrame[] = new Array(N);
  const floorPrice = Math.max(1e-15, basePrice * 0.5);
  // A nominal "typical trade" of 1% of the pool sets the oscillation scale,
  // so a thinner pool chops harder.
  const impact = impactFraction(Math.max(1, pool.liquidityUsd * 0.01), pool.liquidityUsd);

  const { riseStart, boomPow, settleStart, anchors } = shape;
  const boomSpan = Math.max(1e-6, settleStart - riseStart);
  const settleSpan = Math.max(1e-6, 1 - settleStart);
  const range = peakPrice - basePrice;

  // Macro level in [0,1] at clip fraction p. Anchor mode walks a pump/dump
  // path (rip, retrace, rip); otherwise the monotonic climb-and-settle curve.
  const macroLevel = (p: number): number => {
    if (anchors && anchors.length >= 2) {
      if (p <= anchors[0][0]) return anchors[0][1];
      const last = anchors[anchors.length - 1];
      if (p >= last[0]) return last[1];
      let i = 0;
      while (i < anchors.length - 1 && anchors[i + 1][0] < p) i++;
      const [p0, l0] = anchors[i];
      const [p1, l1] = anchors[i + 1];
      return l0 + (l1 - l0) * smoother((p - p0) / Math.max(1e-6, p1 - p0));
    }
    if (p < riseStart) return 0;
    if (p < settleStart) return Math.pow((p - riseStart) / boomSpan, boomPow);
    // monotonic tail eases to a touch below peak (level 0.88)
    return 1 + (0.88 - 1) * Easing.out(Easing.ease)((p - settleStart) / settleSpan);
  };

  let prev = basePrice;
  let lastWiggle = 0;

  for (let f = 0; f < N; f++) {
    const p = N <= 1 ? 1 : f / (N - 1);
    const base = basePrice + range * macroLevel(p);

    const rng = lcg(f * 40503 + 7);
    let wiggle = rng() * 2 - 1;
    wiggle -= 0.5 * lastWiggle; // reversals
    if (rng() > 0.9) wiggle *= 2.6; // spurt
    if (rng() < 0.3) wiggle *= 0.15; // stall
    lastWiggle = wiggle;

    const regime = p < riseStart ? 0.4 : p < settleStart ? 1 : 0.6;
    const amp = base * (impact * 1.4 + 0.003) * regime;
    let price = base + wiggle * amp;
    price = Math.max(floorPrice, price);
    if (!Number.isFinite(price)) price = prev;

    out[f] = { price, up: f === 0 ? true : price >= prev };
    prev = price;
  }

  return out;
}
