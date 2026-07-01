import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { FONT, FONT_MONO, P } from "./theme";

/* ------------------------------------------------------------------ *
 * LivePriceChart — a clone of Polymarket's "Up or Down" live price chart.
 *
 * Movement model (scraped from the live site):
 *   • Rolling WINDOW_SEC (~30s) window of a live price feed. New ticks append
 *     at the RIGHT edge and the whole line scrolls LEFT continuously.
 *   • A filled dot rides the right edge at the current price; a DASHED orange
 *     line runs the full width at that current price and slides up/down with it.
 *   • The Y axis auto-fits the visible window (nice round steps) and eases when
 *     price breaks the range, so the line never clips.
 *   • The "Price to Beat" (strike = the window's opening price) is a faint dashed
 *     reference; Up if current ≥ strike, else Down.
 *
 * Deterministic: a seeded price walk driven by useCurrentFrame — no Math.random
 * / Date.now() at frame time, so every render is identical.
 * ------------------------------------------------------------------ */

const FPS = 60;
const WINDOW_SEC = 30; // rolling visible window
const PREROLL_SEC = 30; // price history before the clip so the window is always full
const TICK_HZ = 10; // price ticks per second
const BASE_EPOCH = 1782917400 - PREROLL_SEC; // fixed clock origin for x-axis labels

const PAD_L = 26;
const PAD_R = 150; // room for the right-side price axis
const PAD_TOP = 44;
const PAD_BOTTOM = 50; // room for the bottom time axis

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function smoother(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}
function niceStep(range: number) {
  const raw = range / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const n = raw / mag;
  const step = n >= 5 ? 5 : n >= 2.5 ? 2.5 : n >= 2 ? 2 : n >= 1 ? 1 : 0.5;
  return step * mag;
}
function clock(sec: number) {
  const d = new Date((BASE_EPOCH + sec) * 1000);
  let h = d.getUTCHours() % 12;
  if (h === 0) h = 12;
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${h}:${mm}:${ss}`;
}

export const DEFAULT_STRIKE = 59664;

export interface LivePrice {
  priceAtSec: (sec: number) => number;
  timeAt: (fr: number) => number;
}

/** Deterministic live-price walk shared by the chart and the screen header:
 *  starts just below the strike, mean-reverts to a slow trend that dips early
 *  then rips up through the strike (down → up). */
export function buildLivePrice(
  durationFrames: number,
  strike: number,
): LivePrice {
  const videoSec = durationFrames / FPS;
  const totalSec = PREROLL_SEC + videoSec + 1;
  const nTicks = Math.ceil(totalSec * TICK_HZ);
  const rng = lcg(0x51ce7a9e);
  const price = new Array<number>(nTicks);
  let p = strike * 0.9984;
  let vel = 0;
  for (let i = 0; i < nTicks; i++) {
    const tv = i / (nTicks - 1);
    const trend = strike * (0.9975 + 0.0062 * smoother(Math.pow(tv, 1.7)));
    const noise = rng() - 0.5;
    vel = vel * 0.85 + (trend - p) * 0.02 + noise * strike * 0.00028;
    p += vel;
    price[i] = p;
  }
  const priceAtSec = (sec: number) => {
    const x = sec * TICK_HZ;
    const i0 = Math.max(0, Math.min(nTicks - 1, Math.floor(x)));
    const i1 = Math.min(nTicks - 1, i0 + 1);
    return price[i0] + (price[i1] - price[i0]) * (x - i0);
  };
  const timeAt = (fr: number) => PREROLL_SEC + fr / FPS;
  return { priceAtSec, timeAt };
}

export const LivePriceChart: React.FC<{
  width: number;
  height: number;
  durationFrames: number;
  strike?: number;
}> = ({ width, height, durationFrames, strike = DEFAULT_STRIKE }) => {
  const frame = useCurrentFrame();

  const model = useMemo(() => {
    const { priceAtSec, timeAt } = buildLivePrice(durationFrames, strike);

    // Forward pass: eased y-scale per frame so the axis settles smoothly.
    const dispMin = new Array<number>(durationFrames);
    const dispMax = new Array<number>(durationFrames);
    let dMin = 0;
    let dMax = 0;
    for (let fr = 0; fr < durationFrames; fr++) {
      const now = timeAt(fr);
      const startS = now - WINDOW_SEC;
      let mn = Infinity;
      let mx = -Infinity;
      for (let s = startS; s <= now + 1e-9; s += 1 / TICK_HZ) {
        const v = priceAtSec(s);
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      const range = mx - mn || strike * 0.0004;
      const tMax = mx + range * 0.32;
      const tMin = mn - range * 0.32;
      if (fr === 0) {
        dMin = tMin;
        dMax = tMax;
      } else {
        dMin += (tMin - dMin) * 0.08;
        dMax += (tMax - dMax) * 0.08;
      }
      dispMin[fr] = dMin;
      dispMax[fr] = dMax;
    }
    return { priceAtSec, timeAt, dispMin, dispMax };
  }, [durationFrames, strike]);

  const f = Math.min(frame, durationFrames - 1);
  const now = model.timeAt(f);
  const startS = now - WINDOW_SEC;
  const yMin = model.dispMin[f];
  const yMax = model.dispMax[f];

  const plotL = PAD_L;
  const plotR = width - PAD_R;
  const plotW = plotR - plotL;
  const plotT = PAD_TOP;
  const plotB = height - PAD_BOTTOM;
  const plotH = plotB - plotT;

  const toX = (sec: number) => plotL + ((sec - startS) / WINDOW_SEC) * plotW;
  const toY = (v: number) =>
    plotT + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

  // Visible line — one point per tick across the window.
  const stepS = 1 / TICK_HZ;
  const pts: { x: number; y: number }[] = [];
  for (let s = startS; s < now - 1e-9; s += stepS) {
    pts.push({ x: toX(s), y: toY(model.priceAtSec(s)) });
  }
  const curPrice = model.priceAtSec(now);
  const curX = toX(now);
  const curY = toY(curPrice);
  pts.push({ x: curX, y: curY });

  const linePath = pts
    .map((pt, i) => `${i ? "L" : "M"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${curX.toFixed(1)},${plotB} L${plotL.toFixed(1)},${plotB} Z`;

  const accent = P.chartOrange;

  // Price ladder (nice round $ steps).
  const step$ = niceStep(yMax - yMin);
  const ladder: number[] = [];
  for (let v = Math.ceil(yMin / step$) * step$; v <= yMax; v += step$)
    ladder.push(v);

  // Time gridlines every 5s across the window.
  const timeTicks: number[] = [];
  const firstTick = Math.ceil(startS / 5) * 5;
  for (let s = firstTick; s <= now; s += 5) timeTicks.push(s);

  const strikeY = toY(strike);
  const strikeVisible = strike >= yMin && strike <= yMax;

  // Live dot pulse.
  const pulse = Math.sin(frame * 0.18) * 0.5 + 0.5;
  const dotR = 7;
  const ringR = 12 + pulse * 5;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient id="lpArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity={0.16} />
          <stop offset="100%" stopColor={accent} stopOpacity={0} />
        </linearGradient>
      </defs>

      {/* horizontal price gridlines + right-side labels */}
      {ladder.map((v) => {
        const y = toY(v);
        if (y < plotT - 1 || y > plotB + 1) return null;
        return (
          <g key={`g${v}`}>
            <line
              x1={plotL}
              x2={plotR}
              y1={y}
              y2={y}
              stroke={P.hairline}
              strokeWidth={1}
            />
            <text
              x={plotR + 16}
              y={y + 8}
              fill={P.textDisabled}
              fontFamily={FONT}
              fontSize={22}
            >
              ${Math.round(v).toLocaleString("en-US")}
            </text>
          </g>
        );
      })}

      {/* faint vertical time gridlines */}
      {timeTicks.map((s) => {
        const x = toX(s);
        return (
          <line
            key={`t${s}`}
            x1={x}
            x2={x}
            y1={plotT}
            y2={plotB}
            stroke={P.hairline}
            strokeWidth={1}
            opacity={0.5}
          />
        );
      })}

      {/* area fill under the line */}
      <path d={areaPath} fill="url(#lpArea)" />

      {/* strike (price-to-beat) reference */}
      {strikeVisible && (
        <line
          x1={plotL}
          x2={plotR}
          y1={strikeY}
          y2={strikeY}
          stroke={P.textDisabled}
          strokeWidth={1.5}
          strokeDasharray="2 8"
          opacity={0.8}
        />
      )}

      {/* current-price dashed line across the width */}
      <line
        x1={plotL}
        x2={plotR}
        y1={curY}
        y2={curY}
        stroke={accent}
        strokeWidth={2}
        strokeDasharray="7 7"
        opacity={0.85}
      />

      {/* the price line */}
      <path
        d={linePath}
        fill="none"
        stroke={accent}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* live dot at the right edge */}
      <circle cx={curX} cy={curY} r={ringR} fill={accent} opacity={0.18} />
      <circle cx={curX} cy={curY} r={dotR} fill={accent} />

      {/* current price pill on the right axis */}
      <g>
        <rect
          x={plotR + 2}
          y={curY - 20}
          width={PAD_R - 8}
          height={40}
          rx={7}
          fill={accent}
        />
        <text
          x={plotR + 2 + (PAD_R - 8) / 2}
          y={curY + 8}
          fill="#000"
          fontFamily={FONT_MONO}
          fontSize={23}
          fontWeight={700}
          textAnchor="middle"
        >
          {Math.round(curPrice).toLocaleString("en-US")}
        </text>
      </g>

      {/* bottom time-axis labels */}
      {timeTicks.map((s, i) =>
        i % 2 === 0 ? (
          <text
            key={`tl${s}`}
            x={toX(s)}
            y={plotB + 34}
            fill={P.textDisabled}
            fontFamily={FONT}
            fontSize={20}
            textAnchor="middle"
          >
            {clock(s)}
          </text>
        ) : null,
      )}

    </svg>
  );
};
