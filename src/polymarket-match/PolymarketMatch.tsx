import React from "react";
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { POLYMARKET_MATCH_CONFIG as match } from "./matchConfig";

const WIDTH = 594;
const HEIGHT = 440;
const FPS = 30;
const DURATION = match.chart.durationInFrames;

const RED = "#e43f4a";
const GRID = "#242b32";
const BG = "#15191d";
const TEXT = "#dee3e7";
const MUTED = "#7b8996";
const SOFT = "#bbc4cd";
const FONT_STACK = "openSauce, Arial, sans-serif";

const chartBox = {
  x: 18,
  y: 150,
  w: 522,
  h: 274,
};

type Point = { x: number; y: number };

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function formatNumber(value: number) {
  return Number(value.toFixed(3));
}

function yForPercent(percent: number) {
  return chartBox.y + (1 - percent / 100) * chartBox.h;
}

function easeOutCubic(value: number) {
  return 1 - (1 - value) ** 3;
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function deterministicNoise(seed: number) {
  const raw = Math.sin(seed * 12.9898) * 43758.5453;
  return raw - Math.floor(raw);
}

// Each line's trend shape comes straight from the config — edit anchors
// in matchConfig.ts, never here. See PLAYBOOK.md for the shape rules.
function seriesAnchors(label: string): Point[] {
  const outcome = match.outcomes.find((entry) => entry.label === label);
  return outcome?.anchors ?? [{ x: 0, y: 50 }, { x: 80, y: 50 }];
}

const SERIES_SEEDS = [3.7, 17.3, 29.1];

function baseValueAt(anchors: Point[], x: number) {
  if (x <= anchors[0].x) {
    return anchors[0].y;
  }
  for (let i = 1; i < anchors.length; i++) {
    if (x <= anchors[i].x) {
      const prev = anchors[i - 1];
      const next = anchors[i];
      const t = next.x === prev.x ? 1 : (x - prev.x) / (next.x - prev.x);
      return lerp(prev.y, next.y, t);
    }
  }
  return anchors[anchors.length - 1].y;
}

// Real Polymarket probability lines are not smooth curves — they hold flat,
// then jump a fraction of a percent as trades land, stair-stepping along the
// trend. Sample the anchor trend densely and add block-held (hold-and-jump)
// deterministic noise scaled by local volatility, dying out at the very end
// so the board settles on exact final values.
function buildNoisySeries(label: string): Point[] {
  const anchors = seriesAnchors(label);
  const seed = SERIES_SEEDS[match.outcomes.findIndex((entry) => entry.label === label)] ?? 11.9;
  const points: Point[] = [];
  const step = 0.32;
  for (let x = 0; x <= 80 + 1e-6; x += step) {
    const base = baseValueAt(anchors, x);
    const slope = Math.abs(baseValueAt(anchors, x + 0.8) - baseValueAt(anchors, x - 0.8)) / 1.6;
    const settle = x < 75.5 ? 1 : Math.max(0, (77.5 - x) / 2);
    const amp = (0.7 + Math.min(2.2, slope * 0.9)) * settle;
    const fastStep = deterministicNoise(Math.floor(x / 1.3) * 7.13 + seed) - 0.5;
    const slowStep = deterministicNoise(Math.floor(x / 4.1) * 3.71 + seed * 13.7) - 0.5;
    const y = base + fastStep * amp + slowStep * amp * 1.2;
    points.push({ x: Math.min(80, x), y: Math.max(0.08, Math.min(99.95, y)) });
  }
  points[points.length - 1] = { x: 80, y: anchors[anchors.length - 1].y };
  return points;
}

const seriesCache = new Map<string, Point[]>();

function seriesPoints(label: string): Point[] {
  let cached = seriesCache.get(label);
  if (!cached) {
    cached = buildNoisySeries(label);
    seriesCache.set(label, cached);
  }
  return cached;
}

const SCROLL = match.chart.scroll;
const PLOT_W = chartBox.w - 84;
const LIVE_RATE = (SCROLL.endX - SCROLL.startX) / DURATION;

// The live tick advances linearly — regular time on the x axis, like the
// real chart. The newest point is always pinned at the right edge of the
// plot; history slides left underneath it.
function liveXAt(frame: number) {
  return SCROLL.startX + Math.max(0, frame) * LIVE_RATE;
}

// Series value at an absolute series-x position (0..80).
function valueAt(label: string, dataX: number) {
  const points = seriesPoints(label);
  const x = Math.max(points[0].x, Math.min(points[points.length - 1].x, dataX));
  let prev = points[0];
  for (const point of points.slice(1)) {
    if (x <= point.x) {
      const t = point.x === prev.x ? 1 : (x - prev.x) / (point.x - prev.x);
      return lerp(prev.y, point.y, Math.max(0, Math.min(1, t)));
    }
    prev = point;
  }
  return points[points.length - 1].y;
}

// Slice of the series inside the visible scroll window, with interpolated
// values pinned at both window edges.
function windowPoints(label: string, liveX: number): Point[] {
  const start = liveX - SCROLL.windowSpan;
  const points = seriesPoints(label);
  const out: Point[] = [{ x: start, y: valueAt(label, start) }];
  for (const point of points) {
    if (point.x > start && point.x < liveX) {
      out.push(point);
    }
  }
  out.push({ x: liveX, y: valueAt(label, liveX) });
  return out;
}

// Catmull-Rom smoothing → cubic beziers, the same rounded momentum feel as
// the real chart's curveMonotoneX rendering.
function smoothPathD(points: { x: number; y: number }[]) {
  if (points.length < 3) {
    return points.map((p, i) => `${i === 0 ? "M" : "L"}${formatNumber(p.x)},${formatNumber(p.y)}`).join(" ");
  }
  const d = [`M${formatNumber(points[0].x)},${formatNumber(points[0].y)}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d.push(
      `C${formatNumber(c1x)},${formatNumber(c1y)},${formatNumber(c2x)},${formatNumber(c2y)},${formatNumber(
        p2.x,
      )},${formatNumber(p2.y)}`,
    );
  }
  return d.join("");
}

function windowPath(label: string, liveX: number) {
  const start = liveX - SCROLL.windowSpan;
  return smoothPathD(
    windowPoints(label, liveX).map((point) => ({
      x: chartBox.x + ((point.x - start) / SCROLL.windowSpan) * PLOT_W,
      y: yForPercent(point.y),
    })),
  );
}

// Odds shown on the board. The odometer needs a value that rolls smoothly
// between steps while a tick is landing, then rests EXACTLY on the step —
// otherwise digits sit half-rolled forever. Find the most recent frame
// where the quantized value changed and ease across that step; if nothing
// changed recently, return the settled value. `scale` sets the quantum:
// 1 = whole percents, 10 = tenths (for the sub-1% readout).
function displayValue(label: string, frame: number, scale: number) {
  const at = (f: number) => Math.round(valueAt(label, liveXAt(Math.max(0, f))) * scale);
  for (let back = 0; back < 14; back++) {
    const f = frame - back;
    if (f <= 0) {
      break;
    }
    const before = at(f - 1);
    const now = at(f);
    if (now !== before) {
      const t = Math.min(1, (frame - f) / 6);
      return lerp(before, now, easeOutCubic(t));
    }
  }
  return at(frame);
}

// Based on the captured Polymarket endpoint behavior (ring eases out over
// ~2.25s, then rests ~1s) but amped up: the ring blooms to 10x with a
// brighter, glowing falloff.
function dotPulse(frame: number) {
  const pulseFrames = 68;
  const restFrames = 30;
  const local = frame % (pulseFrames + restFrames);
  if (local >= pulseFrames) {
    return { scale: 1, opacity: 0 };
  }
  const t = easeOutCubic(local / pulseFrames);
  return { scale: 1 + t * 9, opacity: (1 - t) * 0.85 };
}

export const PolymarketMatch: React.FC = () => {
  const [fontHandle] = React.useState(() => delayRender("polymarket-fonts"));

  React.useEffect(() => {
    document.fonts.ready.then(() => continueRender(fontHandle));
  }, [fontHandle]);

  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        background: BG,
        color: TEXT,
        fontFamily: FONT_STACK,
        overflow: "hidden",
      }}
    >
      <FontFaces />
      <div style={{ padding: "24px 0 0" }}>
        <Scoreboard frame={frame} />
      </div>
      <Chart frame={frame} />
    </AbsoluteFill>
  );
};

function FontFaces() {
  return (
    <style>
      {`
        @font-face {
          font-family: openSauce;
          src: url("${staticFile("polymarket-match/fonts/OpenSauceOne-Regular.woff2")}") format("woff2");
          font-weight: 400;
          font-style: normal;
          font-display: swap;
        }
        @font-face {
          font-family: openSauce;
          src: url("${staticFile("polymarket-match/fonts/OpenSauceOne-Medium.woff2")}") format("woff2");
          font-weight: 500;
          font-style: normal;
          font-display: swap;
        }
        @font-face {
          font-family: openSauce;
          src: url("${staticFile("polymarket-match/fonts/OpenSauceOne-SemiBold.woff2")}") format("woff2");
          font-weight: 600 800;
          font-style: normal;
          font-display: swap;
        }
        @font-face {
          font-family: openSauce;
          src: url("${staticFile("polymarket-match/fonts/OpenSauceOne-Bold.woff2")}") format("woff2");
          font-weight: 800 900;
          font-style: normal;
          font-display: swap;
        }
      `}
    </style>
  );
}

// "2H - 89" → { prefix: "2H - ", minute: 89 }; clocks without a trailing
// number render statically.
const CLOCK_PARTS = match.clock.match(/^(.*?)(\d+)\s*$/);
const CLOCK_PREFIX = CLOCK_PARTS ? CLOCK_PARTS[1] : match.clock;
const CLOCK_MINUTE = CLOCK_PARTS ? Number(CLOCK_PARTS[2]) : null;

function Scoreboard({ frame }: { frame: number }) {
  // The live indicator breathes at ~1Hz like the real one. The match minute
  // ticks over during the settled hold near the end (the move tops out
  // around frame 112) so it reads as its own beat instead of competing with
  // the odds rolling mid-pump.
  const livePulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((frame / FPS) * Math.PI * 2));
  // Smoothstep, not ease-out: ease-out crawls sub-pixel for several frames
  // near the end, which reads as the digit getting stuck mid-roll.
  // The tick lands ~1s before the end, when the board has settled.
  const minuteT = clamp01((frame - (DURATION - 30)) / 6);
  const minuteRoll = minuteT * minuteT * (3 - 2 * minuteT);
  return (
    <div style={{ position: "relative", height: 118 }}>
      <Team left={66} name={match.home.name} flag={match.home.flag} />
      <div
        style={{
          position: "absolute",
          left: 258,
          top: 0,
          display: "flex",
          alignItems: "center",
          gap: 13,
          fontSize: 36,
          fontWeight: 500,
        }}
      >
        <span>{match.score.home}</span>
        <span style={{ color: "#2e3841" }}>-</span>
        <span>{match.score.away}</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 255,
          top: 76,
          color: RED,
          fontSize: 14,
          fontWeight: 600,
          display: "flex",
          alignItems: "center",
          gap: 5,
        }}
      >
        <span style={{ opacity: livePulse }}>●</span>
        {CLOCK_MINUTE === null ? (
          <span>{match.clock}</span>
        ) : (
          <span style={{ display: "inline-flex", alignItems: "center" }}>
            <span style={{ whiteSpace: "pre" }}>{CLOCK_PREFIX}</span>
            <Odometer value={CLOCK_MINUTE + minuteRoll} suffix="" color={RED} size={14} lineHeight={18} weight={600} />
          </span>
        )}
        <span>◷</span>
      </div>
      <Team left={476} name={match.away.name} flag={match.away.flag} />
    </div>
  );
}

// Flags are Polymarket's own CDN assets, localized into public/ (see
// public/polymarket-match/*.png), pre-styled emoji-flag renders.
function Team({ left, name, flag }: { left: number; name: string; flag: string }) {
  return (
    <div style={{ position: "absolute", left, top: 2, width: 58, textAlign: "center" }}>
      <Img
        src={staticFile(flag)}
        style={{
          width: 46,
          height: 46,
          display: "inline-block",
          filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.45))",
        }}
      />
      <div style={{ marginTop: 14, fontSize: 18, lineHeight: 1, fontWeight: 700, color: SOFT }}>{name}</div>
    </div>
  );
}

// Time ticks pinned to series-x positions; they scroll left with the data.
const TIME_LABELS = [
  { x: 35, label: "4:00 AM" },
  { x: 42, label: "6:00 AM" },
  { x: 49, label: "8:00 AM" },
  { x: 56, label: "10:00 AM" },
  { x: 63, label: "12:00 PM" },
  { x: 70, label: "2:00 PM" },
  { x: 77, label: "4:00 PM" },
];

function Chart({ frame }: { frame: number }) {
  const liveX = liveXAt(frame);
  const windowStart = liveX - SCROLL.windowSpan;
  const toX = (x: number) => chartBox.x + ((x - windowStart) / SCROLL.windowSpan) * PLOT_W;
  const liveEdgeX = chartBox.x + PLOT_W;

  // Dashed tracker at the current level of the highest-probability outcome
  // only, in that line's own color.
  const leader = match.outcomes.reduce((best, entry) =>
    valueAt(entry.label, liveX) > valueAt(best.label, liveX) ? entry : best,
  );
  const leaderY = yForPercent(valueAt(leader.label, liveX));

  return (
    <>
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="pulse-glow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
        </defs>
        {[0, 25, 50, 75, 100].map((value) => {
          const y = yForPercent(value);
          return (
            <g key={value}>
              <line
                x1={chartBox.x}
                x2={chartBox.x + chartBox.w}
                y1={y}
                y2={y}
                stroke={GRID}
                strokeWidth="1"
                strokeDasharray="1 3"
                opacity="0.85"
              />
              <text x={548} y={y + 4} fill={MUTED} fontSize="14" fontWeight="700">
                {value}%
              </text>
            </g>
          );
        })}

        {TIME_LABELS.map((tick) => {
          const sx = toX(tick.x);
          if (sx < chartBox.x + 2 || sx > chartBox.x + PLOT_W - 52) {
            return null;
          }
          return (
            <text key={tick.label} x={sx} y={430} fill="#2e3841" fontSize="13" fontWeight="700">
              {tick.label}
            </text>
          );
        })}

        <line
          x1={chartBox.x}
          x2={chartBox.x + chartBox.w}
          y1={leaderY}
          y2={leaderY}
          stroke={leader.color}
          strokeWidth="1.5"
          strokeDasharray="6 6"
          opacity="0.55"
        />

        {match.outcomes.map((outcome) => {
          const endY = yForPercent(valueAt(outcome.label, liveX));
          const pulse = dotPulse(frame);
          return (
            <g key={outcome.label}>
              <path
                d={windowPath(outcome.label, liveX)}
                fill="transparent"
                stroke={outcome.color}
                strokeWidth="2"
                opacity="0.95"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={liveEdgeX} cy={endY} r={4 * pulse.scale} fill={outcome.color} opacity={pulse.opacity} filter="url(#pulse-glow)" />
              <circle cx={liveEdgeX} cy={endY} r="7" fill={outcome.color} opacity={pulse.opacity * 0.9} filter="url(#pulse-glow)" />
              <circle cx={liveEdgeX} cy={endY} r="4" fill={outcome.color} />
            </g>
          );
        })}
      </svg>
      <TradeFeed frame={frame} />
      <OutcomeBlock frame={frame} />
    </>
  );
}

const LABEL_MIN_Y = 122;
const LABEL_MAX_Y = 420;
const LABEL_GAP = 6;

// Anchor each label at its line's live value, then resolve collisions: push
// overlapping labels apart top-down, then clamp the stack back inside the
// chart bottom-up. Labels track their lines but never print over each other.
function outcomeRows(liveX: number) {
  const rows = match.outcomes
    .map((outcome) => {
      const percent = valueAt(outcome.label, liveX);
      const compact = percent < 6;
      const height = compact ? 46 : 54;
      return {
        ...outcome,
        percent,
        compact,
        height,
        y: yForPercent(percent) - height / 2,
      };
    })
    .sort((a, b) => a.y - b.y);

  let floor = LABEL_MIN_Y;
  for (const row of rows) {
    row.y = Math.max(row.y, floor);
    floor = row.y + row.height + LABEL_GAP;
  }
  let ceil = LABEL_MAX_Y;
  for (let i = rows.length - 1; i >= 0; i--) {
    rows[i].y = Math.min(rows[i].y, ceil - rows[i].height);
    ceil = rows[i].y - LABEL_GAP;
  }
  return rows;
}

function OutcomeBlock({ frame }: { frame: number }) {
  const liveX = liveXAt(frame);
  const labelX = chartBox.x + PLOT_W + 8;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {outcomeRows(liveX).map((outcome) => (
        <div
          key={outcome.label}
          style={{
            position: "absolute",
            left: labelX,
            top: outcome.y,
            color: outcome.color,
            filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.44))",
          }}
        >
          <div
            style={{
              fontSize: outcome.compact ? 14 : 16,
              lineHeight: outcome.compact ? "16px" : "18px",
              fontWeight: 700,
            }}
          >
            {outcome.label}
          </div>
          <Odometer
            // Below 1% the board reads in tenths ("0.1%") like the real
            // site. Cap the tenths at 9 so the handoff from "1%" never
            // flashes a two-digit "0.10%".
            value={
              outcome.percent < 1
                ? Math.min(9, displayValue(outcome.label, frame, 10))
                : displayValue(outcome.label, frame, 1)
            }
            prefix={outcome.percent < 1 ? "0." : undefined}
            suffix="%"
            color={outcome.color}
            size={outcome.compact ? 26 : 30}
            lineHeight={outcome.compact ? 28 : 32}
            weight={800}
          />
        </div>
      ))}
    </div>
  );
}

const WINNER = match.outcomes.reduce((best, entry) => (entry.percent > best.percent ? entry : best));

// Steepest leg of the winning line, so the feed intensity self-calibrates
// to whatever size the move is (an 18-point jump bursts just as hard as a
// 67-point one).
const WINNER_MAX_SLOPE = (() => {
  const anchors = seriesAnchors(WINNER.label);
  let max = 0.1;
  for (let i = 1; i < anchors.length; i++) {
    const dx = anchors[i].x - anchors[i - 1].x;
    if (dx > 0.01) {
      max = Math.max(max, Math.abs(anchors[i].y - anchors[i - 1].y) / dx);
    }
  }
  return max;
})();

// Trade-flow intensity follows the actual acceleration of the winning line
// at the live tick: steep leg = fast, big prints; pullback or flat = lull.
function flowIntensity(liveX: number) {
  const anchors = seriesAnchors(WINNER.label);
  const slope = Math.abs(baseValueAt(anchors, liveX + 0.7) - baseValueAt(anchors, liveX - 0.7)) / 1.4;
  return clamp01((slope / (WINNER_MAX_SLOPE * 0.7)) ** 0.8);
}

// `rise` is this print's distance above the previous one (organic, varied —
// real activity labels don't sit in uniform slots), `cum` its cumulative
// pixel position along the tape.
type FeedEvent = { frame: number; amount: number; label: string; color: string; rise: number; cum: number };

// Deterministic schedule of trades for the left-side feed. A constant busy
// flow of small orders when the chart drifts, a dense stream of bigger buys
// during the pump. Each print wears the color of the outcome being bought,
// so the pump reads as everyone piling onto the winning side.
function buildFeedEvents(): FeedEvent[] {
  const winner = WINNER;
  const others = match.outcomes.filter((entry) => entry.label !== winner.label);
  const events: FeedEvent[] = [];
  let frame = 6;
  let index = 0;
  let cum = 0;
  while (frame < DURATION) {
    const intensity = flowIntensity(liveXAt(frame));
    const gapNoise = deterministicNoise(index * 7.31 + 1.7);
    const amountNoise = deterministicNoise(index * 3.97 + 9.2);
    const sideNoise = deterministicNoise(index * 5.53 + 4.4);
    const calmAmount = 2 + amountNoise * 26;
    const pumpBuy = (40 + amountNoise * amountNoise * 1400) * (0.3 + intensity * 0.7);
    // Pre-pump the flow is spread across all three books; once the move
    // starts, ~90% of prints are buys of the outcome that is running.
    const winnerShare = 0.28 + intensity * 0.64;
    const outcome =
      sideNoise < winnerShare
        ? winner
        : others[sideNoise < winnerShare + (1 - winnerShare) * 0.55 ? 0 : others.length - 1] ?? winner;
    const rise = 13 + deterministicNoise(index * 2.77 + 3.1) * 9;
    cum += rise;
    events.push({
      frame,
      amount: Math.max(1, Math.round(lerp(calmAmount, pumpBuy, intensity))),
      label: outcome.label,
      color: outcome.color,
      rise,
      cum,
    });
    frame += Math.max(1, Math.round(lerp(4 + gapNoise * 4, 1 + gapNoise * 2, intensity)));
    index += 1;
  }
  return events;
}

const FEED_EVENTS = buildFeedEvents();
const FEED_BASE_Y = 400;
const FEED_SPAN_PX = 155;
const FEED_FADE_PX = 42;

// A live transaction tape: each print keeps its own organic distance from
// its neighbors (the `rise` baked into the event) and the whole column
// glides up together as new trades arrive — irregular margins like the real
// feed, scroll speed following the trade rate.
function TradeFeed({ frame }: { frame: number }) {
  let newestIndex = -1;
  for (let i = FEED_EVENTS.length - 1; i >= 0; i--) {
    if (FEED_EVENTS[i].frame <= frame) {
      newestIndex = i;
      break;
    }
  }
  if (newestIndex < 0) {
    return null;
  }
  const newest = FEED_EVENTS[newestIndex];
  // Ease the push over at most 6 frames, but never longer than the gap to
  // the previous print — at burst cadence the column keeps gliding smoothly
  // instead of stuttering on every arrival.
  const previous = FEED_EVENTS[newestIndex - 1];
  const enterWindow = previous ? Math.min(6, Math.max(1, newest.frame - previous.frame)) : 6;
  const enter = easeOutCubic(Math.min(1, (frame - newest.frame) / enterWindow));
  const scrollPx = (previous ? previous.cum : 0) + enter * newest.rise;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {FEED_EVENTS.slice(Math.max(0, newestIndex - 11), newestIndex + 1).map((event) => {
        const risePx = scrollPx - event.cum;
        const fadeIn = easeOutCubic(Math.min(1, (frame - event.frame) / 6));
        const fadeOut = clamp01((FEED_SPAN_PX - risePx) / FEED_FADE_PX);
        const opacity = fadeIn * fadeOut * (0.95 - Math.max(0, risePx) * 0.003);
        if (opacity <= 0.01) {
          return null;
        }
        // Whale prints hit harder — a touch bigger and bolder, so a burst
        // of large buys visibly lands with the move.
        const whale = event.amount >= 400;
        return (
          <div
            key={event.frame}
            style={{
              position: "absolute",
              left: 30,
              top: FEED_BASE_Y - risePx - 8,
              color: event.color,
              opacity,
              fontSize: whale ? 14 : 12.5,
              fontWeight: whale ? 800 : 700,
              fontVariantNumeric: "tabular-nums",
              textShadow: "0 1px 4px rgba(0,0,0,0.7)",
            }}
          >
            {`+ $${event.amount.toLocaleString("en-US")}`}
          </div>
        );
      })}
    </div>
  );
}

function closestDigitOffset(digit: number, target: number) {
  const raw = digit - target;
  if (raw > 5) return raw - 10;
  if (raw < -5) return raw + 10;
  return raw;
}

// Odometer digits driven by a continuous value: each column translates to
// exactly the digit of the current value, rolling through neighbors while
// the value moves and sitting pixel-crisp once it stops.
function Odometer({
  value,
  prefix,
  suffix,
  color,
  size,
  lineHeight,
  weight,
}: {
  value: number;
  prefix?: string;
  suffix: string;
  color: string;
  size: number;
  lineHeight: number;
  weight: number;
}) {
  const display = Math.max(0, value);
  // Size the slots off the rounded value so the leading digit is already
  // there while rolling across a magnitude boundary (99 → 100), instead of
  // reading "00%" until the roll completes.
  const digitCount = String(Math.max(0, Math.round(display))).length;
  const slotWidth = Math.ceil(size * 0.58);

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: lineHeight,
        fontSize: size,
        lineHeight: `${lineHeight}px`,
        fontWeight: weight,
        color,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {prefix ? <span style={{ display: "inline-block", height: lineHeight }}>{prefix}</span> : null}
      {Array.from({ length: digitCount }, (_, slot) => {
        const place = 10 ** (digitCount - 1 - slot);
        // The lowest digit tracks the value continuously; higher digits sit
        // still and roll only during the final unit below them (…9.x → …0),
        // in sync with the wrapping digits — like a mechanical odometer.
        // Keyed off the fractional transit, NOT the lower digit's value, so
        // a settled value ending in 9 (e.g. "89") never sits half-rolled.
        const carry = place === 1 ? 0 : clamp01((display % place) - (place - 1));
        const target = place === 1 ? display % 10 : ((Math.floor(display / place) % 10) + carry) % 10;
        return (
          <span
            key={digitCount - slot}
            style={{
              position: "relative",
              display: "inline-block",
              width: slotWidth,
              height: lineHeight,
              overflow: "hidden",
            }}
          >
            {Array.from({ length: 10 }, (_, digit) => {
              const offset = closestDigitOffset(digit, target);
              if (Math.abs(offset) > 1.2) {
                return null;
              }
              return (
                <span
                  key={digit}
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: `translateY(${offset * lineHeight}px)`,
                  }}
                >
                  {digit}
                </span>
              );
            })}
          </span>
        );
      })}
      {suffix ? <span style={{ display: "inline-block", height: lineHeight }}>{suffix}</span> : null}
    </div>
  );
}

export const polymarketMatchMeta = {
  id: "PolymarketMatch",
  component: PolymarketMatch,
  durationInFrames: DURATION,
  fps: FPS,
  width: WIDTH,
  height: HEIGHT,
};

// Stacked format: the market chart reacting up top, the goal broadcast
// frame below — two separated panels in one portrait canvas. Photo and
// its height come from `stacked` in matchConfig.ts.
const DIVIDER_H = 2;
const PHOTO_H = match.stacked.photoHeight;
const STACK_HEIGHT = HEIGHT + DIVIDER_H + PHOTO_H;

export const PolymarketMatchStacked: React.FC = () => {
  return (
    <AbsoluteFill style={{ width: WIDTH, height: STACK_HEIGHT, background: BG }}>
      <div style={{ position: "relative", width: WIDTH, height: HEIGHT }}>
        <PolymarketMatch />
      </div>
      <div style={{ height: DIVIDER_H, background: "#000" }} />
      <Img
        src={staticFile(match.stacked.photo)}
        style={{ width: WIDTH, height: PHOTO_H, objectFit: "cover", display: "block" }}
      />
    </AbsoluteFill>
  );
};

export const polymarketMatchStackedMeta = {
  id: "PolymarketMatchStacked",
  component: PolymarketMatchStacked,
  durationInFrames: DURATION,
  fps: FPS,
  width: WIDTH,
  height: STACK_HEIGHT,
};
