import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import extractedChart from "./extracted-chart-svg.json";
import { POLYMARKET_MATCH_CONFIG as match } from "./matchConfig";

const WIDTH = 1107;
const HEIGHT = 625;
const FPS = 30;
const DURATION = 360;

const RED = "#df1f2d";
const GRAY = "#7a8493";
const BLUE = "#1c7de8";
const GRID = "#d6dde7";
const TEXT = "#111827";
const MUTED = "#6b7280";
const FONT_STACK = "openSauce, Arial, sans-serif";

const chartBox = {
  x: 30,
  y: 360,
  w: 1012,
  h: 145,
};

type ExtractedChartPath = {
  label: string | null;
  role: "base" | "shadow" | "shimmer" | string;
  stroke: string | null;
  strokeWidth: number;
  strokeOpacity: string | null;
  pathLength: string | null;
  strokeDasharray: string | null;
  strokeDashoffset: string | null;
  clipPath: string | null;
  shapeRendering: string | null;
  d: string;
};

const exactChartPaths = (
  extractedChart.paths.filter((path: { role: string }) => path.role === "base") as ExtractedChartPath[]
).map((path) => ({
  ...path,
  // The DR Congo series is captured with a null label; give it back its identity
  // so it renders as the third line/dot instead of being dropped.
  label: path.label ?? "DR Congo",
  stroke: path.stroke ?? BLUE,
}));

const exactChartUnderlays = extractedChart.paths.filter(
  (path: { role: string; label: string | null }) => path.role === "shadow" && path.label === "shadow-base",
) as ExtractedChartPath[];

const exactChartShimmers = extractedChart.paths.filter(
  (path: { role: string; label: string | null }) => path.role === "shimmer" && path.label,
) as ExtractedChartPath[];

type CubicSegment = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
};

function parseCubicPath(d: string) {
  const values = d.match(/[MC,]?(-?\d+(?:\.\d+)?)/g)?.map((value) => Number(value.replace(/[MC,]/g, ""))) ?? [];
  if (values.length < 8) {
    return [];
  }

  const segments: CubicSegment[] = [];
  let cursor = 2;
  let x0 = values[0];
  let y0 = values[1];

  while (cursor + 5 < values.length) {
    const segment = {
      x0,
      y0,
      x1: values[cursor],
      y1: values[cursor + 1],
      x2: values[cursor + 2],
      y2: values[cursor + 3],
      x3: values[cursor + 4],
      y3: values[cursor + 5],
    };
    segments.push(segment);
    x0 = segment.x3;
    y0 = segment.y3;
    cursor += 6;
  }

  return segments;
}

const chartPathSegments = new Map(exactChartPaths.map((path) => [path.label, parseCubicPath(path.d)]));

function easeOutCubic(value: number) {
  return 1 - (1 - value) ** 3;
}

function yForPercent(percent: number) {
  return chartBox.y + (1 - percent / 100) * chartBox.h;
}

function asset(path: string) {
  return staticFile(path);
}

function cubicPoint(a: number, b: number, c: number, d: number, t: number) {
  const mt = 1 - t;
  return mt ** 3 * a + 3 * mt ** 2 * t * b + 3 * mt * t ** 2 * c + t ** 3 * d;
}

function pathYAtX(label: string, x: number) {
  const segments = chartPathSegments.get(label) ?? [];
  if (!segments.length) {
    return 0;
  }

  const targetX = Math.max(0, Math.min(match.chart.extractedPathWidth, x));
  const segment = segments.find((entry) => targetX >= entry.x0 && targetX <= entry.x3) ?? segments[segments.length - 1];

  let low = 0;
  let high = 1;
  for (let index = 0; index < 18; index++) {
    const mid = (low + high) / 2;
    const midX = cubicPoint(segment.x0, segment.x1, segment.x2, segment.x3, mid);
    if (midX < targetX) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const t = (low + high) / 2;
  return cubicPoint(segment.y0, segment.y1, segment.y2, segment.y3, t);
}

function findSegmentT(segment: CubicSegment, targetX: number) {
  let low = 0;
  let high = 1;
  for (let index = 0; index < 20; index++) {
    const mid = (low + high) / 2;
    const midX = cubicPoint(segment.x0, segment.x1, segment.x2, segment.x3, mid);
    if (midX < targetX) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function formatNumber(value: number) {
  return Number(value.toFixed(3));
}

function trimPathToX(d: string, x: number) {
  const targetX = Math.max(0, Math.min(match.chart.extractedPathWidth, x));
  if (targetX >= match.chart.extractedPathWidth - 0.001) {
    return d;
  }

  const segments = parseCubicPath(d);
  if (!segments.length) {
    return d;
  }

  const output = [`M${formatNumber(segments[0].x0)},${formatNumber(segments[0].y0)}`];

  for (const segment of segments) {
    if (targetX >= segment.x3) {
      output.push(
        `C${formatNumber(segment.x1)},${formatNumber(segment.y1)},${formatNumber(segment.x2)},${formatNumber(
          segment.y2,
        )},${formatNumber(segment.x3)},${formatNumber(segment.y3)}`,
      );
      continue;
    }

    if (targetX <= segment.x0) {
      break;
    }

    const t = findSegmentT(segment, targetX);
    const q0 = {
      x: lerp(segment.x0, segment.x1, t),
      y: lerp(segment.y0, segment.y1, t),
    };
    const q1 = {
      x: lerp(segment.x1, segment.x2, t),
      y: lerp(segment.y1, segment.y2, t),
    };
    const q2 = {
      x: lerp(segment.x2, segment.x3, t),
      y: lerp(segment.y2, segment.y3, t),
    };
    const r0 = {
      x: lerp(q0.x, q1.x, t),
      y: lerp(q0.y, q1.y, t),
    };
    const r1 = {
      x: lerp(q1.x, q2.x, t),
      y: lerp(q1.y, q2.y, t),
    };
    const end = {
      x: lerp(r0.x, r1.x, t),
      y: lerp(r0.y, r1.y, t),
    };

    output.push(
      `C${formatNumber(q0.x)},${formatNumber(q0.y)},${formatNumber(r0.x)},${formatNumber(r0.y)},${formatNumber(
        end.x,
      )},${formatNumber(end.y)}`,
    );
    break;
  }

  return output.join("");
}

export const PolymarketMatch: React.FC = () => {
  const [fontHandle] = React.useState(() => delayRender("polymarket-fonts"));

  React.useEffect(() => {
    document.fonts.ready.then(() => continueRender(fontHandle));
  }, [fontHandle]);

  const frame = useCurrentFrame();
  // The story reveal: the leading edge sweeps along the real path — starting on
  // the balanced ~30% three-way, holding, then ripping through the pump. Every
  // line, dot and percentage reads off this one value, so they stay in lockstep.
  const revealX = interpolate(frame, match.chart.reveal.frames, match.chart.reveal.xs, {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        background: "#fff",
        color: TEXT,
        fontFamily: FONT_STACK,
        overflow: "hidden",
      }}
    >
      <FontFaces />
      <div style={{ padding: "20px 25px 0" }}>
        <TopBar />
        <div style={{ height: 1, background: "#d7dce3", marginTop: 18, position: "relative" }}>
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: -10,
              transform: "translateX(-50%)",
              background: "#fff",
              padding: "0 12px",
            }}
          >
            <Img src={asset(match.assets.logo)} style={{ width: 92, height: "auto", opacity: 0.34, display: "block" }} />
          </div>
        </div>
        <Scoreboard />
        <div style={{ marginTop: 22, marginLeft: 4, color: MUTED, fontSize: 16, fontWeight: 800 }}>
          {match.volume}
        </div>
        <Tabs />
      </div>
      <Chart frame={frame} revealX={revealX} />
      <RangeSelector />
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

function TopBar() {
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ color: MUTED, fontSize: 16, fontWeight: 750 }}>{match.breadcrumb}</div>
        <div style={{ display: "flex", gap: 22, color: "#050505", alignItems: "center" }}>
          <SlidersIcon />
          <CodeIcon />
          <BookmarkIcon />
          <LinkIcon />
        </div>
      </div>
      <h1 style={{ margin: "12px 0 0", fontSize: 28, letterSpacing: 0, lineHeight: 1.1, fontWeight: 800 }}>
        {match.title}
      </h1>
    </>
  );
}

function Scoreboard() {
  return (
    <div style={{ position: "relative", height: 145, marginTop: 35 }}>
      <Team left={231} flag={match.home.flag} name={match.home.name} />
      <div
        style={{
          position: "absolute",
          left: 500,
          top: 18,
          display: "flex",
          alignItems: "center",
          gap: 16,
          fontSize: 36,
          fontWeight: 800,
        }}
      >
        <span>{match.score.home}</span>
        <span style={{ color: "#cbd5e1" }}>-</span>
        <span>{match.score.away}</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 497,
          top: 77,
          color: RED,
          fontSize: 16,
          fontWeight: 800,
        }}
      >
        ● {match.clock}
      </div>
      <Team left={753} flag={match.away.flag} name={match.away.name} />
    </div>
  );
}

function Team({ left, flag, name }: { left: number; flag: string; name: string }) {
  return (
    <div style={{ position: "absolute", left, top: 8, width: 120, textAlign: "center" }}>
      <Img src={asset(flag)} style={{ width: 48, height: 48, objectFit: "contain", display: "inline-block" }} />
      <div style={{ marginTop: 17, fontSize: 20, lineHeight: 1, fontWeight: 500 }}>{name}</div>
    </div>
  );
}

function Tabs() {
  return (
    <div style={{ position: "absolute", left: 440, top: 288, display: "flex", gap: 14, alignItems: "center" }}>
      <div
        style={{
          height: 31,
          padding: "0 14px",
          borderRadius: 9,
          background: "#dbe8ff",
          color: "#0f64e8",
          fontSize: 15,
          fontWeight: 750,
          display: "flex",
          alignItems: "center",
          gap: 5,
        }}
      >
        <MarketTabIcon />
        {match.tabs.active}
      </div>
      <div style={{ color: MUTED, fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
        <LiveStatsTabIcon />
        {match.tabs.inactive}
      </div>
    </div>
  );
}

function Chart({
  frame,
  revealX,
}: {
  frame: number;
  revealX: number;
}) {
  const exactScaleX = (chartBox.w - 150) / match.chart.extractedPathWidth;
  const exactScaleY = chartBox.h / match.chart.extractedPathHeight;
  const visiblePathWidth = revealX;

  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ position: "absolute", inset: 0 }}>
      {[0, 25, 50, 75, 100].map((value) => {
        const y = yForPercent(value);
        return (
          <g key={value}>
            <line x1={chartBox.x} x2={chartBox.x + chartBox.w} y1={y} y2={y} stroke={GRID} strokeDasharray="1 4" />
            <text x={1022} y={y + 4} fill={MUTED} fontSize="14" fontWeight="600">
              {value}%
            </text>
          </g>
        );
      })}

      <text x={490} y={522} fill="#b8bec8" fontSize="14" fontWeight="700">
        {match.timeLabel}
      </text>

      <g transform={`translate(${chartBox.x} ${chartBox.y}) scale(${exactScaleX} ${exactScaleY})`}>
        {exactChartUnderlays.map((entry, index) => (
          <path
            key={`underlay-${index}`}
            d={trimPathToX(entry.d, visiblePathWidth)}
            fill="transparent"
            stroke="#f4f5f6"
            strokeWidth={entry.strokeWidth || 2}
            strokeOpacity={entry.strokeOpacity ?? 1}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {exactChartPaths.map((entry) => (
          <path
            key={entry.label}
            d={trimPathToX(entry.d, visiblePathWidth)}
            fill="transparent"
            stroke={(entry.stroke ?? "").replace("var(--color-neutral-500)", GRAY)}
            strokeWidth={entry.strokeWidth || 1.75}
            strokeOpacity={entry.strokeOpacity ?? 1}
            shapeRendering={(entry.shapeRendering ?? "geometricPrecision") as "auto" | "geometricPrecision"}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {exactChartShimmers.map((entry) => (
          <path
            key={`${entry.label}-shimmer`}
            d={trimPathToX(entry.d, visiblePathWidth)}
            fill="transparent"
            stroke={(entry.stroke ?? "").replace("var(--color-neutral-500)", GRAY)}
            strokeWidth={entry.strokeWidth || 2.75}
            strokeOpacity={entry.strokeOpacity ?? 0}
            pathLength={1}
            strokeDasharray={entry.strokeDasharray ?? "0 1"}
            strokeDashoffset={entry.strokeDashoffset ?? 0}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <EndpointDots frame={frame} x={visiblePathWidth} />
      </g>
      <OutcomeBlock revealX={visiblePathWidth} />
    </svg>
  );
}

function EndpointDots({ frame, x }: { frame: number; x: number }) {
  const mainScale = 1;
  const mainOpacity = 1;
  const pulseStartFrame = 21;
  const pulseDuration = 68;
  const pulseDelay = 30;
  const pulseCycle = pulseDuration + pulseDelay;
  const rawPulseFrame = frame - pulseStartFrame;
  const pulseFrame = rawPulseFrame < 0 ? -1 : rawPulseFrame % pulseCycle;
  const pulseProgress =
    pulseFrame < 0 ? 0 : pulseFrame > pulseDuration ? 1 : easeOutCubic(pulseFrame / pulseDuration);
  const pulseScale = interpolate(pulseProgress, [0, 1], [1, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pulseOpacity = interpolate(pulseProgress, [0, 1], [0.6, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <>
      {exactChartPaths.map((entry) => {
        const y = pathYAtX(entry.label, x);
        const fill = (entry.stroke ?? "").replace("var(--color-neutral-500)", GRAY);
        return (
          <g key={`${entry.label}-end-dot`} className="pointer-events-none">
            <g transform={`translate(${x} ${y}) scale(${mainScale})`}>
              <circle r="4" fill={fill} opacity={mainOpacity} />
            </g>
            <g transform={`translate(${x} ${y}) scale(${pulseScale})`}>
              <circle r="4" fill={fill} opacity={mainOpacity * pulseOpacity} />
            </g>
          </g>
        );
      })}
    </>
  );
}

function livePercent(label: string, revealX: number) {
  const percent = 100 * (1 - pathYAtX(label, revealX) / match.chart.extractedPathHeight);
  return Math.max(0, Math.min(100, Math.round(percent)));
}

function outcomeRows(revealX: number) {
  // Both the numbers and their vertical order read the live value at the reveal
  // edge, so the panel tracks the lines exactly: bunched during the ~30%
  // three-way, then England lifts to the top as it pumps to 100%.
  const rawRows = match.outcomes.map((outcome) => {
    const currentPercent = livePercent(outcome.label, revealX);
    return {
      ...outcome,
      currentPercent,
      rawY: yForPercent(currentPercent) - 42,
    };
  });

  const minY = chartBox.y - 57;
  const maxY = chartBox.y + chartBox.h - 19;
  const gap = 50;
  const sorted = [...rawRows].sort((a, b) => {
    if (b.currentPercent !== a.currentPercent) {
      return b.currentPercent - a.currentPercent;
    }
    return match.outcomes.findIndex((outcome) => outcome.label === a.label) -
      match.outcomes.findIndex((outcome) => outcome.label === b.label);
  });

  let previousY = minY - gap;
  const placed = sorted.map((row) => {
    const y = Math.max(Math.min(row.rawY, maxY), previousY + gap, minY);
    previousY = y;
    return { ...row, y };
  });

  const overflow = placed.length ? placed[placed.length - 1].y - maxY : 0;
  return placed.map((row) => ({ ...row, y: row.y - Math.max(0, overflow) }));
}

function OutcomeBlock({ revealX }: { revealX: number }) {
  return (
    <g transform="translate(889 0)">
      {outcomeRows(revealX).map((outcome) => {
        return (
          <g key={outcome.label} transform={`translate(0 ${outcome.y})`}>
            <text x="0" y="14" fill={outcome.color} fontSize="16" fontWeight="700">
              {outcome.label}
            </text>
            <text x="0" y="42" fill={outcome.color} fontSize="30" fontWeight="850">
              {outcome.currentPercent}%
            </text>
          </g>
        );
      })}
    </g>
  );
}

function RangeSelector() {
  return (
    <div
      style={{
        position: "absolute",
        left: 846,
        top: 552,
        display: "flex",
        gap: 21,
        color: MUTED,
        fontSize: 16,
        fontWeight: 800,
      }}
    >
      {match.ranges.map((range) => (
        <span key={range}>{range}</span>
      ))}
    </div>
  );
}

function IconShell({ children, viewBox = "0 0 18 18" }: { children: React.ReactNode; viewBox?: string }) {
  return (
    <svg width="18" height="18" viewBox={viewBox} fill="none" style={{ display: "block" }}>
      {children}
    </svg>
  );
}

function SlidersIcon() {
  return (
    <IconShell>
      <line x1="13.25" y1="5.25" x2="16.25" y2="5.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="1.75" y1="5.25" x2="8.75" y2="5.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="4.75" y1="12.75" x2="1.75" y2="12.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="16.25" y1="12.75" x2="9.25" y2="12.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="11" cy="5.25" r="2.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="7" cy="12.75" r="2.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </IconShell>
  );
}

function CodeIcon() {
  return (
    <IconShell>
      <polyline points="5.25 12.5 1.75 9 5.25 5.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <polyline points="12.75 12.5 16.25 9 12.75 5.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <line x1="7.5" y1="15.25" x2="10.5" y2="2.75" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </IconShell>
  );
}

function BookmarkIcon() {
  return (
    <IconShell>
      <path d="M5.25 2.25H12.75C13.5784 2.25 14.25 2.92157 14.25 3.75V15.75L9 12.75L3.75 15.75V3.75C3.75 2.92157 4.42157 2.25 5.25 2.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </IconShell>
  );
}

function LinkIcon() {
  return (
    <IconShell>
      <path d="M8.36909 6.8934C8.06649 7.0539 7.78239 7.2617 7.52799 7.517L7.51799 7.527C6.13699 8.908 6.13699 11.146 7.51799 12.527L9.69299 14.702C11.074 16.083 13.312 16.083 14.693 14.702L14.703 14.692C16.084 13.311 16.084 11.073 14.703 9.692L13.9406 8.9296" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.63289 11.1066C9.93549 10.9461 10.2196 10.7383 10.474 10.483L10.484 10.473C11.865 9.09199 11.865 6.85399 10.484 5.47299L8.30899 3.29799C6.92799 1.91699 4.68999 1.91699 3.30899 3.29799L3.29899 3.30799C1.91799 4.68899 1.91799 6.92699 3.29899 8.30799L4.06139 9.07039" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </IconShell>
  );
}

function MarketTabIcon() {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 20 20" style={{ display: "block" }}>
      <path fill="currentColor" d="M3.75 2.875c.483 0 .875.392.875.875v5.887l2.152-2.152.105-.094a1.376 1.376 0 0 1 1.735 0l.105.094 3.027 3.028 3.88-3.881a.876.876 0 0 1 1.24 1.238l-4.147 4.146a1.375 1.375 0 0 1-1.945 0L7.75 8.987l-3.124 3.125v1.638c0 .622.503 1.125 1.125 1.125h10.5a.875.875 0 0 1 0 1.75H5.75a2.874 2.874 0 0 1-2.875-2.875v-10c0-.483.392-.875.875-.875" />
    </svg>
  );
}

function LiveStatsTabIcon() {
  return (
    <svg width="16" height="16" fill="none" viewBox="0 0 20 20" style={{ display: "block" }}>
      <path fill="currentColor" d="M3.75 2.875c.483 0 .875.392.875.875v12.5a.875.875 0 0 1-1.75 0V3.75c0-.483.392-.875.875-.875m4.25 5c.483 0 .875.392.875.875v7.5a.875.875 0 0 1-1.75 0v-7.5c0-.483.392-.875.875-.875m4 4c.483 0 .875.392.875.875v3.5a.875.875 0 0 1-1.75 0v-3.5c0-.483.392-.875.875-.875m4.25-7c.483 0 .875.392.875.875v10.5a.875.875 0 0 1-1.75 0V5.75c0-.483.392-.875.875-.875" />
    </svg>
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
