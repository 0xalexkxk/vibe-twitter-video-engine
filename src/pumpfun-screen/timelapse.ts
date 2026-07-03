/* ------------------------------------------------------------------ *
 * timelapse — fast-forward the WHOLE candle series, candle by candle.
 *
 * Unlike the real-time engine (one god candle forming across a single boundary),
 * this plays the entire `data.candles` series compressed into the clip: candles
 * emerge at the right edge and the chart scrolls + autoscales as the story
 * unfolds. Use it to replicate a multi-phase arc — e.g. an attention pump, a
 * quick flat, then the explosive run — all in one continuous fast-forward.
 *
 * Deterministic (seeded LCG, no Math.random / Date at frame time). Returns one
 * FrameView per frame so PumpFunScreen renders it with zero component changes.
 * ------------------------------------------------------------------ */

import { buildCamera } from "./camera";
import type { ChartData, FrameView, TapeRow, ViewCandle } from "./types";

function niceStep(range: number): number {
  const raw = range / 6;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
  const n = raw / mag;
  const step = n >= 5 ? 5 : n >= 2.5 ? 2.5 : n >= 2 ? 2 : n >= 1 ? 1 : 0.5;
  return step * mag;
}
function buildLadder(min: number, max: number): number[] {
  const step = niceStep(max - min);
  if (!Number.isFinite(step) || step <= 0) return [];
  const first = Math.ceil(min / step) * step;
  const out: number[] = [];
  for (let v = first; v <= max + step * 0.001; v += step) out.push(v);
  return out;
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function hashSeed(n: number): number {
  let h = n >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
function fakeTrader(rng: () => number): string {
  const ch = () => B58[Math.floor(rng() * B58.length)];
  return `${ch()}${ch()}${ch()}${ch()}…${ch()}${ch()}${ch()}${ch()}`;
}
function fillUsd(rng: () => number): number {
  const r = rng();
  const [lo, hi] = r < 0.7 ? [4, 200] : r < 0.92 ? [200, 1500] : [1500, 6000];
  const v = Math.exp(Math.log(lo) + rng() * (Math.log(hi) - Math.log(lo)));
  return v < 100 ? Math.round(v * 100) / 100 : Math.round(v);
}

const BASE_GOD_X = 4; // resting columns kept right of the live edge (camera pans it)

const PHI = 1.618;
const UP_FRAC = PHI / (PHI + 1); // 0.618 — exhale-dominant (up-leg longer than down)
const BREATH_SEC = 10; // 0.1 Hz resonance-breathing fundamental

/** Phi-asymmetric cosine pendulum in [-1, 1]: rises over UP_FRAC of the cycle,
 *  falls over the rest, with zero velocity at both turning points (no jerk —
 *  reads as "alive/breathing" rather than a machine). */
function phiPendulum(t: number): number {
  const tt = t - Math.floor(t);
  if (tt < UP_FRAC) return -Math.cos((tt / UP_FRAC) * Math.PI);
  return Math.cos(((tt - UP_FRAC) / (1 - UP_FRAC)) * Math.PI);
}

export function buildTimelapse(
  data: ChartData,
  cfg: { totalFrames: number; fps: number },
): FrameView[] {
  const { candles } = data;
  const mp = data.token.mcapPerPrice || 1;
  const { totalFrames: N, fps } = cfg;
  const total = candles.length;
  if (total < 2) return [];

  // Adaptive framing: short series (young tokens) show fewer, fatter candles so
  // the chart fills instead of clustering 13 candles into a 64-wide viewport.
  const baseView = Math.max(16, Math.min(64, total + 6));
  const minView = Math.min(48, baseView);

  const launchMcap = (candles[0].o > 0 ? candles[0].o : candles[0].c) * mp;

  // Same hand-held parasite camera as the real GLUE clip: mostly-still framing
  // with occasional ease-in-out zoom/pan gestures + a constant micro-wobble, so
  // the timelapse feels recorded off a phone rather than glided by a machine.
  const camera = buildCamera({ totalFrames: N, fps });

  // Eased autoscale + smoothing state carried across the single forward pass.
  let dispMin = 0;
  let dispMax = candles[0].h * mp;
  let smoothMcap = candles[0].c * mp;
  let prevLive = candles[0].c * mp;
  let runPeak = launchMcap;
  let holders = 900;
  // Forming-candle wick state: the live price wanders up/down within each candle
  // (drawing a real candle), and the high/low are sticky over its life.
  let curCandle = -1;
  let runHi = 0;
  let runLo = 0;

  // Synthetic tape riding the live mcap.
  const tapeRng = lcg(0x51eed);
  interface SF {
    realT: number;
    kind: "buy" | "sell";
    usd: number;
    mcap: number;
    n: number;
  }
  const fills: SF[] = [];
  let fillCount = 0;
  let nextFill = 0;
  let mcapPulse = 0;
  let peakPulse = 0;
  let prevPeakDisp = -1;

  // Pre-seed the tape so frame 0 already shows a full feed (7 recent prints),
  // not a single lonely transaction that fills in over the first fractions of a
  // second. Back-dated so their ages read as "now…1s" at the clip start.
  {
    const seedMcap = (candles[0].o > 0 ? candles[0].o : candles[0].c) * mp;
    for (let i = 7; i >= 1; i--) {
      const r = tapeRng();
      fills.unshift({
        realT: -i * 0.15,
        kind: r < 0.7 ? "buy" : "sell",
        usd: fillUsd(tapeRng),
        mcap: seedMcap * (1 + (tapeRng() - 0.5) * 0.02),
        n: fillCount++,
      });
    }
  }

  // Frog "beat" envelope (see engine.ts): how hard price is ripping up right now.
  // Collected raw per frame, then normalized by the clip's hardest surge below.
  const rawBeat = new Array<number>(N).fill(0);
  let beatEnv = 0;

  // ---- Time warp: don't spend equal video time on every candle. Weight each
  // candle→candle step by its NET directional move over a ±WARP_WIN window, so
  // sideways CHOP (which swings hard candle-to-candle but goes nowhere net) is
  // treated as flat and FAST-FORWARDS, while the real trends (the early rip, the
  // run to ATH) dwell and play out. Using net displacement — not per-candle
  // |log return| — is what lets a choppy-but-flat stretch read as "flat".
  // WARP_FLOOR = min time a dead-flat step still gets (never freezes); WARP_GAIN
  // = extra time the most-trending step earns. Set GAIN=0 for uniform playback.
  const WARP_FLOOR = 0.3;
  const WARP_GAIN = 6.0;
  // Contrast curve: only the STEEPEST rips earn full dwell time; a slow, messy
  // grind-up (net-positive but gentle) gets squashed toward the floor and
  // fast-forwards. Higher = more ruthless about spending time only on real rips.
  const ACT_POW = 1.8;
  const WARP_WIN = 5; // candles each side → net move measured over ~2·WIN span
  // Directional warp: a pump clip should dwell on the RIP and fast-forward the
  // pain. UP net-moves earn full dwell time; DOWN net-moves (retraces, dumps)
  // are damped hard so they zip past near WARP_FLOOR — the whole clip reads as
  // pumping. Chop (net ≈ 0) already fast-forwards. DOWN_DAMP=0 would erase dumps
  // entirely; a small value keeps a glimpse of the wick before moving on.
  const DOWN_DAMP = 0.12;
  const seg = Math.max(1, total - 1);
  const rawAct = new Array<number>(seg).fill(0);
  for (let i = 0; i < seg; i++) {
    const a = candles[Math.max(0, i - WARP_WIN)].c;
    const b = candles[Math.min(total - 1, i + 1 + WARP_WIN)].c;
    const net = a > 0 && b > 0 ? Math.log(b / a) : 0;
    rawAct[i] = net >= 0 ? net : -net * DOWN_DAMP;
  }
  // Smooth activity over ±2 steps so the speed eases in/out instead of jerking.
  const smoothAct = rawAct.map((_, i) => {
    let s = 0;
    let n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(seg - 1, i + 2); j++) {
      s += rawAct[j];
      n++;
    }
    return s / n;
  });
  const maxAct = Math.max(1e-9, ...smoothAct);
  const segW = smoothAct.map((a) => WARP_FLOOR + WARP_GAIN * Math.pow(a / maxAct, ACT_POW));
  const cumW = new Array<number>(total).fill(0);
  for (let i = 0; i < seg; i++) cumW[i + 1] = cumW[i] + segW[i];
  const totalW = cumW[total - 1] || 1;
  // Video progress p → fractional candle index whose cumulative weight equals p.
  const warpExact = (pp: number): number => {
    const target = pp * totalW;
    let i = 0;
    while (i < seg && cumW[i + 1] < target) i++;
    if (i >= seg) return total - 1;
    return i + (target - cumW[i]) / (segW[i] || 1e-9);
  };

  const frames: FrameView[] = [];
  for (let f = 0; f < N; f++) {
    const p = N <= 1 ? 0 : f / (N - 1);
    // Warped position of the live edge along the candle series → flat stretches
    // scroll fast, the pumps dwell. Still a smooth fractional scroll.
    const exact = warpExact(p);
    const liveIdx = Math.min(total - 1, Math.floor(exact));
    const grow = exact - liveIdx; // 0..1 progress of the forming candle

    // Forming candle: the live price WANDERS up and down between the candle's
    // low and high as it draws (like a real forming candle), trending toward its
    // close. A sine-envelope (0 at open/close, max mid-candle) drives several
    // up/down swings + finer noise so you SEE it tick up and down, not glide.
    const fc = candles[liveIdx];
    const o = fc.o;
    if (liveIdx !== curCandle) {
      curCandle = liveIdx;
      runHi = o;
      runLo = o;
    }
    const cseed = lcg((liveIdx * 2654435761) ^ 0x1f2e3d);
    const phOff = cseed(); // per-candle phase → slow drift cycle-to-cycle (variation)
    const nz = cseed() - 0.5;
    const span = Math.max(fc.h - fc.l, fc.c * 0.02);
    const env = Math.sin(grow * Math.PI); // 0 at open & close, 1 mid-candle
    // 0.1 Hz resonance breath — the master tempo every layer rides on.
    const breathPhase = (f / fps) * ((2 * Math.PI) / BREATH_SEC);
    const breath = Math.sin(breathPhase);
    // Pace-and-lead: open jittery/chaotic, decelerate to the calm fundamental
    // over the first ~45% of the clip.
    const lead = Math.min(1, p / 0.45);
    // Primary swing = phi-asymmetric pendulum (~1.6 cycles/candle, cosine-eased).
    const pend = phiPendulum(grow * 1.6 + phOff);
    // Fibonacci-ish micro-tick: dense high-freq jitter early that settles out.
    const micro =
      nz * 0.26 * (1 - 0.85 * lead) * Math.sin(grow * Math.PI * 9 + phOff * 6) * (1 - grow);
    const swing = (pend * 0.6 + micro) * env;
    const trend = o + (fc.c - o) * grow;
    // Slow 0.1 Hz breath rides on the live level (subtle vs the pump trend).
    const formCraw = (trend + swing * span) * (1 + breath * 0.012);
    const formC = Math.max(fc.l, Math.min(fc.h, formCraw));
    runHi = Math.max(runHi, formC);
    runLo = Math.min(runLo, formC);
    const formH = Math.max(o, runHi);
    const formL = Math.min(o, runLo);
    const liveMcap = formC * mp;

    smoothMcap += (liveMcap - smoothMcap) * 0.2;
    const liveUp = liveMcap >= prevLive;
    // Upward-velocity beat: only rises feed it; fast attack, slow decay.
    const dpBeat = prevLive > 0 ? (liveMcap - prevLive) / prevLive : 0;
    const upBeat = Math.max(0, dpBeat);
    beatEnv += (upBeat - beatEnv) * (upBeat > beatEnv ? 0.5 : 0.12);
    rawBeat[f] = beatEnv;
    prevLive = liveMcap;

    runPeak = Math.max(runPeak, formH * mp);
    const peakMultiple = runPeak / launchMcap;
    holders += f % 14 === 0 ? 1 : 0;

    // Camera deviation from the steady framing: zoom scales how many columns
    // are visible, pan scrolls the live edge. Gives the GLUE hand-held feel.
    const cam = camera[f];
    // Slow 0.1 Hz zoom breath on top of the hand-held camera (gentle in/out).
    const zoomBreath = 1 + breath * 0.05;
    const viewCount = Math.max(
      minView,
      Math.min(180, Math.round(baseView * cam.zoom * zoomBreath)),
    );
    const godX = Math.max(2, Math.min(Math.max(2, viewCount - 4), BASE_GOD_X + cam.pan));

    // Visible candles: SMOOTH continuous scroll (fractional `exact` position) so
    // the chart glides instead of ticking column-by-column like a typewriter. The
    // forming candle grows + wicks in place; older candles slide off the left.
    const viewCandles: ViewCandle[] = [];
    let tMin = Infinity;
    let tMax = -Infinity;
    let liveX: number | null = null;
    const first = Math.max(0, Math.ceil(exact - viewCount + 1));
    for (let i = first; i <= liveIdx; i++) {
      const isLive = i === liveIdx;
      const c = isLive
        ? { o, h: formH, l: formL, c: formC }
        : candles[i];
      const x = exact - i + godX;
      viewCandles.push({
        o: c.o * mp,
        h: c.h * mp,
        l: c.l * mp,
        c: c.c * mp,
        x,
        forming: isLive,
      });
      tMin = Math.min(tMin, c.l * mp);
      tMax = Math.max(tMax, c.h * mp);
      if (isLive) liveX = x;
    }
    if (!Number.isFinite(tMin)) {
      tMin = liveMcap;
      tMax = liveMcap;
    }

    const pad = (tMax - tMin) * 0.14 + tMax * 0.001;
    const targetMax = tMax + pad;
    const targetMin = Math.max(0, tMin - pad * 1.4);
    if (f === 0) {
      dispMax = targetMax;
      dispMin = targetMin;
    } else {
      dispMax += (targetMax - dispMax) * 0.08;
      dispMin += (targetMin - dispMin) * 0.08;
    }

    // Tape: a fill every ~0.1–0.5s, faster while rising, snapshotting live mcap.
    const realT = f / fps;
    let printed = false;
    while (nextFill <= realT) {
      const r = tapeRng();
      const buyProb = liveUp ? 0.76 : 0.5;
      const kind: "buy" | "sell" = r < buyProb ? "buy" : "sell";
      fills.unshift({
        realT: nextFill,
        kind,
        usd: fillUsd(tapeRng),
        mcap: liveMcap * (1 + (tapeRng() - 0.5) * 0.02),
        n: fillCount++,
      });
      if (fills.length > 8) fills.length = 8;
      printed = true;
      // Hot tape: many fast prints so the rows churn constantly. Rising rips
      // hardest (~14–33/s), falling still busy (~6–12/s).
      const interval = liveUp ? 0.03 + tapeRng() * 0.04 : 0.08 + tapeRng() * 0.09;
      nextFill += interval;
    }
    if (printed) {
      if (fillCount > 1) mcapPulse = 1;
    } else {
      mcapPulse *= 0.8;
    }
    const peakDisp = Math.round(peakMultiple * 10);
    if (peakDisp > prevPeakDisp) {
      if (prevPeakDisp !== -1) peakPulse = 1;
      prevPeakDisp = peakDisp;
    } else {
      peakPulse *= 0.92;
    }
    const tape: TapeRow[] = fills.map((fl) => ({
      key: `tp${fl.n}`,
      kind: fl.kind,
      usd: fl.usd,
      mcap: fl.mcap,
      trader: fakeTrader(lcg(hashSeed(fl.n + 1))),
      ageSec: Math.max(0, Math.round(realT - fl.realT)),
    }));

    // Axis time labels — walk back a minute per column from the live candle's t.
    const baseT = candles[liveIdx].t || 0;
    const xToTime = (vx: number) => {
      const slot = vx - godX;
      const t = baseT - slot * 60;
      const d = new Date(t * 1000);
      return `${String(d.getHours()).padStart(2, "0")}:${String(
        d.getMinutes(),
      ).padStart(2, "0")}`;
    };
    const axisTimes = [0.16, 0.5, 0.84].map((r) => ({
      label: xToTime(r * viewCount),
      vx: r * viewCount,
    }));

    frames.push({
      mcap: smoothMcap,
      multiple: smoothMcap / launchMcap,
      peakMultiple,
      holders,
      scaleMin: dispMin,
      scaleMax: dispMax,
      ladder: buildLadder(dispMin, dispMax),
      candles: viewCandles,
      viewCount,
      liveMcap,
      liveUp,
      liveX,
      entry: { mcap: launchMcap, vx: viewCount * 0.92 },
      tfLabel: "1m",
      axisTimes,
      tape,
      mcapPulse,
      peakPulse,
      frogBeat: 0, // normalized after the loop (needs the clip's hardest surge)
      // Fixation-anchor luminance pulse, locked to the 0.1 Hz breath.
      breathGlow: 0.5 + 0.5 * breath,
    });
  }

  // Normalize the frog beat by the clip's hardest surge so it uses its full range.
  let maxBeat = 0;
  for (const v of rawBeat) if (v > maxBeat) maxBeat = v;
  if (maxBeat > 1e-12) {
    for (let f = 0; f < N; f++) frames[f].frogBeat = Math.min(1, rawBeat[f] / maxBeat);
  }

  return frames;
}
