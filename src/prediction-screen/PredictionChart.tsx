import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { FONT, P } from "./theme";
import type { ChartPoint, PredictionOutcome } from "./types";
import { formatProb, CHART_WINDOW, SCROLL_SPEED } from "./data";

export const CHART_H = 880;
const PAD_LEFT = 10;
const PAD_RIGHT = 140;
const PAD_TOP = 30;
const PAD_BOTTOM = 30;
const TOP_N = 3;
const MIN_LABEL_GAP = 28;

const AMOUNTS = [
  1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 15, 20, 24, 25, 26, 47, 50, 51, 100, 147,
  163, 171, 173, 200, 250, 426, 500, 1024, 1527, 2048, 4205,
];
const TICKER_LINE_H = 22;

function sinHash(i: number, salt: number): number {
  return (Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1;
}

function formatDollar(n: number): string {
  if (n >= 1000) {
    const rem = n % 1000;
    if (rem === 0) return `$${n / 1000},000`;
    return `$${Math.floor(n / 1000)},${String(rem).padStart(3, "0")}`;
  }
  return `$${n}`;
}

interface TickerItem {
  dollar: string;
  colorIdx: number;
  yBase: number;
  isBuy: boolean;
}

function buildTicker(seriesCount: number): TickerItem[] {
  const items: TickerItem[] = [];
  let y = 0;
  let inGroup = 0;
  let groupTarget = 3;
  for (let i = 0; i < 3000; i++) {
    const amtIdx = Math.floor(Math.abs(sinHash(i, 1)) * AMOUNTS.length);
    const colIdx = Math.floor(Math.abs(sinHash(i, 2)) * seriesCount);
    const isBuy = sinHash(i, 3) > 0.35;
    items.push({
      dollar: formatDollar(AMOUNTS[amtIdx]),
      colorIdx: colIdx,
      yBase: y,
      isBuy,
    });
    y += TICKER_LINE_H;
    inGroup++;
    if (inGroup >= groupTarget) {
      const gapMult =
        sinHash(i, 99) < 0.2 ? 2.5 : sinHash(i, 99) < 0.5 ? 0.3 : 1.0;
      y += TICKER_LINE_H * 0.6 * gapMult;
      inGroup = 0;
      groupTarget = 2 + Math.floor(Math.abs(sinHash(i, 98)) * 5);
    }
  }
  return items;
}

// Monotone cubic spline — creates smooth flowing curves like Polymarket
// without overshooting past the data points
function monotoneCubicPath(
  points: { x: number; y: number }[],
): string {
  const n = points.length;
  if (n < 2) return "";
  if (n === 2)
    return `M${points[0].x},${points[0].y} L${points[1].x},${points[1].y}`;

  // Compute slopes
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    dy.push(points[i + 1].y - points[i].y);
    m.push(dy[i] / (dx[i] || 1));
  }

  // Compute tangents (Fritsch-Carlson monotone)
  const tangents: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents.push(0);
    } else {
      tangents.push((m[i - 1] + m[i]) / 2);
    }
  }
  tangents.push(m[n - 2]);

  // Monotonicity constraints
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-10) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        tangents[i] = t * a * m[i];
        tangents[i + 1] = t * b * m[i];
      }
    }
  }

  // Build SVG path with cubic bezier segments
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const seg = dx[i] / 3;
    const cp1x = points[i].x + seg;
    const cp1y = points[i].y + tangents[i] * seg;
    const cp2x = points[i + 1].x - seg;
    const cp2y = points[i + 1].y - tangents[i + 1] * seg;
    d += ` C${cp1x},${cp1y} ${cp2x},${cp2y} ${points[i + 1].x},${points[i + 1].y}`;
  }
  return d;
}

export const PredictionChart: React.FC<{
  chart: ChartPoint[];
  outcomes: PredictionOutcome[];
  width: number;
}> = ({ chart, outcomes, width }) => {
  const frame = useCurrentFrame();
  const offset = frame * SCROLL_SPEED;
  const visibleData = chart.slice(offset, offset + CHART_WINDOW);
  const seriesColors = outcomes.map((o) => o.color);
  const seriesCount = visibleData[0]?.values.length ?? 0;

  const ticker = useMemo(() => buildTicker(seriesCount), [seriesCount]);

  const TICKER_SPEED = 8;

  const { paths, endPoints } = useMemo(() => {
    if (visibleData.length < 2) return { paths: [], endPoints: [] };

    const allVals = visibleData.flatMap((p) => p.values);
    const dataMax = Math.max(...allVals);
    const dataMin = Math.min(...allVals);
    const range = dataMax - dataMin || 1;
    const yMax = dataMax + range * 0.12;
    const yMin = Math.max(0, dataMin - range * 0.08);
    const plotW = width - PAD_LEFT - PAD_RIGHT;
    const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;

    const toX = (i: number) =>
      PAD_LEFT + (i / (visibleData.length - 1)) * plotW;
    const toY = (v: number) =>
      PAD_TOP + (1 - (v - yMin) / (yMax - yMin)) * plotH;

    // Downsample for spline — every 4th point for smoothness
    const STEP = 4;
    const paths: string[] = [];
    const endPoints: { x: number; y: number; value: number }[] = [];

    for (let s = 0; s < seriesCount; s++) {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < visibleData.length; i += STEP) {
        pts.push({ x: toX(i), y: toY(visibleData[i].values[s]) });
      }
      // Always include the last point
      const lastIdx = visibleData.length - 1;
      const lastPt = { x: toX(lastIdx), y: toY(visibleData[lastIdx].values[s]) };
      if (pts.length === 0 || pts[pts.length - 1].x !== lastPt.x) {
        pts.push(lastPt);
      }

      paths.push(monotoneCubicPath(pts));
      endPoints.push({
        x: lastPt.x,
        y: lastPt.y,
        value: visibleData[lastIdx].values[s],
      });
    }

    return { paths, endPoints };
  }, [frame, visibleData, width, seriesCount]);

  const labelPositions = useMemo(() => {
    const raw = endPoints.map((ep, i) => ({
      idx: i,
      y: ep.y - (i < TOP_N ? 15 : 12),
      value: ep.value,
      isTop: i < TOP_N,
    }));
    const sorted = [...raw].sort((a, b) => a.y - b.y);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].y - sorted[i - 1].y < MIN_LABEL_GAP) {
        sorted[i].y = sorted[i - 1].y + MIN_LABEL_GAP;
      }
    }
    return sorted;
  }, [endPoints]);

  const TICKER_TOP = CHART_H * 0.65;
  const scrollY = frame * TICKER_SPEED;
  const visibleTicker = ticker.filter((t) => {
    const y = t.yBase - scrollY + TICKER_TOP;
    return y > TICKER_TOP - 10 && y < CHART_H;
  });

  // Momentum detection — how fast is the lead series (idx 0) moving?
  const momentum = useMemo(() => {
    if (visibleData.length < 10) return 0;
    const recent = visibleData[visibleData.length - 1].values[0];
    const earlier = visibleData[Math.max(0, visibleData.length - 40)].values[0];
    return Math.max(0, recent - earlier); // positive = pumping
  }, [visibleData]);

  // Flash pulse — peaks when momentum spikes, decays
  const flashIntensity = Math.min(1, momentum / 8);
  const heartbeat = Math.sin(frame * 0.25) * 0.5 + 0.5;
  const pulseT = Math.sin(frame * 0.12) * 0.5 + 0.5;

  // Dot and glow scale with pump intensity
  const pumpProgress = endPoints.length > 0 ? Math.max(0, (endPoints[0].value - 20) / 70) : 0;
  const dotR = 5 + pulseT * 3 + pumpProgress * 3;
  const glowR = 14 + pulseT * 8 + pumpProgress * 12 + flashIntensity * 10;
  const glowOpacity = 0.3 + pulseT * 0.15 + flashIntensity * 0.3;

  if (paths.length === 0) return null;

  return (
    <div
      style={{
        position: "relative",
        width,
        height: CHART_H,
        overflow: "hidden",
      }}
    >
      <svg
        width={width}
        height={CHART_H}
        viewBox={`0 0 ${width} ${CHART_H}`}
      >
        <defs>
          <filter id="blur">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          {endPoints.map((_, i) =>
            i < TOP_N ? (
              <radialGradient key={`glow-${i}`} id={`glow-${i}`}>
                <stop
                  offset="0%"
                  stopColor={seriesColors[i]}
                  stopOpacity={glowOpacity}
                />
                <stop
                  offset="100%"
                  stopColor={seriesColors[i]}
                  stopOpacity="0"
                />
              </radialGradient>
            ) : null,
          )}
        </defs>
        {/* Glow shadow behind the pumping line */}
        {flashIntensity > 0.05 && paths[0] && (
          <path
            d={paths[0]}
            fill="none"
            stroke={seriesColors[0]}
            strokeWidth={6 + flashIntensity * 8}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={flashIntensity * 0.25}
            filter="url(#blur)"
          />
        )}
        {paths.map((d, i) => {
          const isTop = i < TOP_N;
          const isLead = i === 0;
          return (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={seriesColors[i]}
              strokeWidth={
                isLead
                  ? 2.5 + pumpProgress * 1.5
                  : isTop
                    ? 2
                    : 1.2
              }
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isTop ? 1 : 0.5}
            />
          );
        })}
        {endPoints.map((ep, i) =>
          i < TOP_N ? (
            <React.Fragment key={`dot-${i}`}>
              <circle
                cx={ep.x}
                cy={ep.y}
                r={glowR}
                fill={`url(#glow-${i})`}
              />
              <circle cx={ep.x} cy={ep.y} r={dotR} fill={seriesColors[i]} />
            </React.Fragment>
          ) : null,
        )}
      </svg>
      {visibleTicker.map((t, i) => {
        const y = t.yBase - scrollY + TICKER_TOP;
        const fadeIn = y < TICKER_TOP + 20 ? (y - TICKER_TOP) / 20 : 1;
        const fadeOut = y > CHART_H - 20 ? (CHART_H - y) / 20 : 1;
        const fade = Math.min(fadeIn, fadeOut);
        return (
          <div
            key={`tk-${i}`}
            style={{
              position: "absolute",
              left: PAD_LEFT + 4,
              top: y,
              fontFamily: FONT,
              fontSize: 18,
              fontWeight: 500,
              lineHeight: "20px",
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
              opacity: 0.85 * Math.max(0, fade),
              display: "flex",
              gap: 2,
            }}
          >
            <span style={{ color: seriesColors[t.colorIdx] }}>
              {t.isBuy ? "+" : "−"}
            </span>
            <span style={{ color: P.text }}>{t.dollar}</span>
          </div>
        );
      })}
      {labelPositions.map((lp) => (
        <div
          key={lp.idx}
          style={{
            position: "absolute",
            left: width - PAD_RIGHT + 22,
            top: lp.y,
            fontFamily: FONT,
            fontSize: lp.isTop ? 30 : 22,
            fontWeight: lp.isTop ? 700 : 500,
            color: seriesColors[lp.idx],
            opacity: lp.isTop ? 1 : 0.65,
            lineHeight: lp.isTop ? "30px" : "22px",
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {formatProb(lp.value)}%
        </div>
      ))}
    </div>
  );
};
