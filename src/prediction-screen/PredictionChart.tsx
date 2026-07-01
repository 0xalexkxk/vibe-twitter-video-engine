import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { FONT, P } from "./theme";
import type { ChartPoint, PredictionOutcome } from "./types";
import { formatProb, CHART_WINDOW, SCROLL_SPEED } from "./data";

/* Multi-outcome probability chart, rendered in the LivePriceChart style:
 * smooth eased lines, an auto-scaling % axis, area fill + dashed current-value
 * line + dot + pill on the featured (rising) line, and a colored dot + % on the
 * right edge for every outcome. Same smooth motion as the Up/Down chart. */

export const CHART_H = 880;
const PAD_L = 26;
const PAD_R = 150; // room for the right-side value axis
const PAD_TOP = 40;
const PAD_BOTTOM = 40;
const FEATURED = 0; // the orange rising series gets the full treatment

function niceStep(range: number) {
  const raw = range / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  const n = raw / mag;
  const step = n >= 5 ? 5 : n >= 2.5 ? 2.5 : n >= 2 ? 2 : n >= 1 ? 1 : 0.5;
  return step * mag;
}

// Monotone cubic spline — smooth flowing curves without overshoot.
function monotoneCubicPath(points: { x: number; y: number }[]): string {
  const n = points.length;
  if (n < 2) return "";
  if (n === 2)
    return `M${points[0].x},${points[0].y} L${points[1].x},${points[1].y}`;
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    dy.push(points[i + 1].y - points[i].y);
    m.push(dy[i] / (dx[i] || 1));
  }
  const tan: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++)
    tan.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  tan.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-10) {
      tan[i] = 0;
      tan[i + 1] = 0;
    } else {
      const a = tan[i] / m[i];
      const b = tan[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        tan[i] = t * a * m[i];
        tan[i + 1] = t * b * m[i];
      }
    }
  }
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const seg = dx[i] / 3;
    d += ` C${points[i].x + seg},${points[i].y + tan[i] * seg} ${
      points[i + 1].x - seg
    },${points[i + 1].y - tan[i + 1] * seg} ${points[i + 1].x},${points[i + 1].y}`;
  }
  return d;
}

export const PredictionChart: React.FC<{
  chart: ChartPoint[];
  outcomes: PredictionOutcome[];
  width: number;
}> = ({ chart, outcomes, width }) => {
  const frame = useCurrentFrame();
  const seriesColors = outcomes.map((o) => o.color);
  const seriesCount = chart[0]?.values.length ?? 0;
  const maxFrame = Math.max(
    0,
    Math.floor((chart.length - CHART_WINDOW) / SCROLL_SPEED),
  );

  // Eased Y-scale forward pass — the axis settles smoothly instead of jumping.
  const scale = useMemo(() => {
    const dispMin = new Array<number>(maxFrame + 1);
    const dispMax = new Array<number>(maxFrame + 1);
    let dMin = 0;
    let dMax = 0;
    for (let ff = 0; ff <= maxFrame; ff++) {
      const off = ff * SCROLL_SPEED;
      let mn = Infinity;
      let mx = -Infinity;
      for (let i = off; i < off + CHART_WINDOW && i < chart.length; i++) {
        for (const v of chart[i].values) {
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
      const range = mx - mn || 1;
      const tMax = mx + range * 0.12;
      const tMin = Math.max(0, mn - range * 0.1);
      if (ff === 0) {
        dMin = tMin;
        dMax = tMax;
      } else {
        dMin += (tMin - dMin) * 0.08;
        dMax += (tMax - dMax) * 0.08;
      }
      dispMin[ff] = dMin;
      dispMax[ff] = dMax;
    }
    return { dispMin, dispMax };
  }, [chart, maxFrame]);

  const f = Math.min(frame, maxFrame);
  const offset = f * SCROLL_SPEED;
  const visibleData = chart.slice(offset, offset + CHART_WINDOW);
  if (visibleData.length < 2) return null;

  const yMin = scale.dispMin[f];
  const yMax = scale.dispMax[f];
  const plotL = PAD_L;
  const plotR = width - PAD_R;
  const plotW = plotR - plotL;
  const plotT = PAD_TOP;
  const plotB = CHART_H - PAD_BOTTOM;
  const plotH = plotB - plotT;
  const toX = (i: number) => plotL + (i / (visibleData.length - 1)) * plotW;
  const toY = (v: number) =>
    plotT + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

  const STEP = 4;
  const paths: string[] = [];
  const ends: { x: number; y: number; value: number }[] = [];
  for (let s = 0; s < seriesCount; s++) {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < visibleData.length; i += STEP)
      pts.push({ x: toX(i), y: toY(visibleData[i].values[s]) });
    const last = visibleData.length - 1;
    const lp = { x: toX(last), y: toY(visibleData[last].values[s]) };
    if (pts.length === 0 || pts[pts.length - 1].x !== lp.x) pts.push(lp);
    paths.push(monotoneCubicPath(pts));
    ends.push({ x: lp.x, y: lp.y, value: visibleData[last].values[s] });
  }

  const feat = seriesColors[FEATURED];
  const featEnd = ends[FEATURED];
  const featArea = `${paths[FEATURED]} L${featEnd.x.toFixed(1)},${plotB} L${plotL.toFixed(1)},${plotB} Z`;

  // % ladder
  const step$ = niceStep(yMax - yMin);
  const ladder: number[] = [];
  for (let v = Math.ceil(yMin / step$) * step$; v <= yMax; v += step$)
    ladder.push(v);

  const pulse = Math.sin(frame * 0.18) * 0.5 + 0.5;

  return (
    <svg width={width} height={CHART_H} viewBox={`0 0 ${width} ${CHART_H}`}>
      <defs>
        <linearGradient id="pcArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={feat} stopOpacity={0.16} />
          <stop offset="100%" stopColor={feat} stopOpacity={0} />
        </linearGradient>
      </defs>

      {/* horizontal % gridlines + right axis scale labels */}
      {ladder.map((v) => {
        const y = toY(v);
        if (y < plotT - 1 || y > plotB + 1) return null;
        return (
          <g key={`g${v}`}>
            <line x1={plotL} x2={plotR} y1={y} y2={y} stroke={P.hairline} strokeWidth={1} />
            <text x={plotR + 16} y={y + 8} fill={P.textDisabled} fontFamily={FONT} fontSize={22}>
              {formatProb(v)}%
            </text>
          </g>
        );
      })}

      {/* area fill under the featured line */}
      <path d={featArea} fill="url(#pcArea)" />

      {/* dashed current-value line for the featured series */}
      <line
        x1={plotL}
        x2={plotR}
        y1={featEnd.y}
        y2={featEnd.y}
        stroke={feat}
        strokeWidth={2}
        strokeDasharray="7 7"
        opacity={0.85}
      />

      {/* all series lines */}
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={seriesColors[i]}
          strokeWidth={i === FEATURED ? 3.5 : 2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={i === FEATURED ? 1 : 0.9}
        />
      ))}

      {/* right-edge dots */}
      {ends.map((e, i) => (
        <React.Fragment key={`d${i}`}>
          {i === FEATURED && (
            <circle cx={e.x} cy={e.y} r={12 + pulse * 5} fill={feat} opacity={0.18} />
          )}
          <circle cx={e.x} cy={e.y} r={i === FEATURED ? 7 : 5} fill={seriesColors[i]} />
        </React.Fragment>
      ))}

    </svg>
  );
};
