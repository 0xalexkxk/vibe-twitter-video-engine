import React from "react";
import {
  AbsoluteFill,
  Easing,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { POLYMARKET_MATCH_CONFIG as match } from "./matchConfig";

const WIDTH = 594;
const HEIGHT = 440;
const FPS = 30;
const DURATION = 180;

const RED = "#e43f4a";
const POLY_GREEN = "#3db468";
const GRAY = "#7b8996";
const BLUE = "#0093fd";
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

function seriesPoints(label: string): Point[] {
  if (label === "Draw") {
    return [
      { x: 0, y: 31 },
      { x: 45, y: 31 },
      { x: 56, y: 32 },
      { x: 63, y: 33 },
      { x: 67, y: 38 },
      { x: 69.5, y: 52 },
      { x: 71.2, y: 73 },
      { x: 72.4, y: 88 },
      { x: 73.6, y: 97 },
      { x: 75.4, y: 100 },
      { x: 80, y: 100 },
    ];
  }

  if (label === "Brazil") {
    return [
      { x: 0, y: 56 },
      { x: 48, y: 56 },
      { x: 58, y: 55 },
      { x: 64, y: 53 },
      { x: 67, y: 42 },
      { x: 69.5, y: 24 },
      { x: 71.2, y: 10 },
      { x: 72.8, y: 4 },
      { x: 75.4, y: 1.5 },
      { x: 80, y: 1 },
    ];
  }

  return [
    { x: 0, y: 17 },
    { x: 50, y: 17 },
    { x: 62, y: 18 },
    { x: 67, y: 16 },
    { x: 70, y: 9 },
    { x: 72.5, y: 3.8 },
    { x: 75.4, y: 1.2 },
    { x: 80, y: 1 },
  ];
}

function pointToScreen(point: Point) {
  return {
    x: chartBox.x + (point.x / 80) * (chartBox.w - 84),
    y: yForPercent(point.y),
  };
}

function visiblePoints(points: Point[], progress: number) {
  const maxX = progress * 80;
  const out: Point[] = [];

  for (const point of points) {
    if (point.x <= maxX) {
      out.push(point);
      continue;
    }

    const prev = out[out.length - 1];
    if (prev && point.x > prev.x) {
      const t = (maxX - prev.x) / (point.x - prev.x);
      out.push({ x: maxX, y: lerp(prev.y, point.y, Math.max(0, Math.min(1, t))) });
    }
    break;
  }

  return out.length ? out : [points[0]];
}

function pathFromPoints(points: Point[]) {
  return points
    .map(pointToScreen)
    .map((point, index) => `${index === 0 ? "M" : "L"}${formatNumber(point.x)},${formatNumber(point.y)}`)
    .join(" ");
}

function percentAt(label: string, progress: number) {
  const points = seriesPoints(label);
  const x = progress * 80;
  let prev = points[0];

  for (const point of points.slice(1)) {
    if (x <= point.x) {
      const t = point.x === prev.x ? 1 : (x - prev.x) / (point.x - prev.x);
      return Math.round(lerp(prev.y, point.y, Math.max(0, Math.min(1, t))) * 10) / 10;
    }
    prev = point;
  }

  return points[points.length - 1].y;
}

export const PolymarketMatch: React.FC = () => {
  const [fontHandle] = React.useState(() => delayRender("polymarket-fonts"));

  React.useEffect(() => {
    document.fonts.ready.then(() => continueRender(fontHandle));
  }, [fontHandle]);

  const frame = useCurrentFrame();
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
        background: BG,
        color: TEXT,
        fontFamily: FONT_STACK,
        overflow: "hidden",
      }}
    >
      <FontFaces />
      <div style={{ padding: "24px 0 0" }}>
        <Scoreboard />
      </div>
      <Chart frame={frame} revealX={revealX} />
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

function Scoreboard() {
  return (
    <div style={{ position: "relative", height: 118 }}>
      <Team left={66} name={match.home.name} side="brazil" />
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
        }}
      >
        {`• ${match.clock} ⊙`}
      </div>
      <Team left={476} name={match.away.name} side="japan" />
    </div>
  );
}

function Team({ left, name, side }: { left: number; name: string; side: "brazil" | "japan" }) {
  return (
    <div style={{ position: "absolute", left, top: 2, width: 58, textAlign: "center" }}>
      <Flag side={side} size={42} />
      <div style={{ marginTop: 18, fontSize: 18, lineHeight: 1, fontWeight: 700, color: SOFT }}>{name}</div>
    </div>
  );
}

function Flag({ side, size }: { side: "brazil" | "japan"; size: number }) {
  if (side === "brazil") {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 6,
          background: "#26a344",
          position: "relative",
          display: "inline-block",
          boxShadow: "0 0 0 1px rgba(255,255,255,0.18), 0 2px 10px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 8,
            top: 10,
            width: 26,
            height: 22,
            background: "#f6d348",
            transform: "rotate(45deg)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 14,
            top: 13,
            width: 15,
            height: 15,
            borderRadius: "50%",
            background: "#2348a2",
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 6,
        background: "#f4f2ee",
        position: "relative",
        display: "inline-block",
        boxShadow: "0 0 0 1px rgba(0,0,0,0.18), 0 2px 10px rgba(0,0,0,0.45)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 13,
          top: 13,
          width: 16,
          height: 16,
          borderRadius: "50%",
          background: "#bc1f34",
        }}
      />
    </div>
  );
}

function Chart({ frame, revealX }: { frame: number; revealX: number }) {
  const progress = Math.max(0, Math.min(1, revealX / match.chart.extractedPathWidth));

  return (
    <>
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ position: "absolute", inset: 0 }}>
        {[0, 25, 50, 75, 100].map((value) => {
          const y = yForPercent(value);
          return (
            <g key={value}>
              <line x1={chartBox.x} x2={chartBox.x + chartBox.w} y1={y} y2={y} stroke={GRID} strokeWidth="1" opacity="0.58" />
              <text x={548} y={y + 4} fill={MUTED} fontSize="14" fontWeight="700">
                {value}%
              </text>
            </g>
          );
        })}

        {["8:00 PM", "12:00 AM", "4:00 AM", "8:00 AM", "12:00 PM"].map((label, index) => (
          <text key={label} x={45 + index * 102} y={430} fill="#2e3841" fontSize="13" fontWeight="700">
            {label}
          </text>
        ))}

        {match.outcomes.map((outcome) => {
          const points = visiblePoints(seriesPoints(outcome.label), progress);
          const end = pointToScreen(points[points.length - 1]);
          return (
            <g key={outcome.label}>
              <path
                d={pathFromPoints(points)}
                fill="transparent"
                stroke={outcome.color}
                strokeWidth="3"
                opacity="0.82"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={end.x} cy={end.y} r="5" fill={outcome.color} />
              <circle
                cx={end.x}
                cy={end.y}
                r={interpolate((frame % 58) / 58, [0, 1], [7, 18])}
                fill={outcome.color}
                opacity={interpolate((frame % 58) / 58, [0, 1], [0.22, 0])}
              />
            </g>
          );
        })}
      </svg>
      <ChartMoneyLabels frame={frame} progress={progress} />
      <OutcomeBlock frame={frame} revealX={revealX} />
    </>
  );
}

function outcomeRows(revealX: number) {
  const progress = Math.max(0, Math.min(1, revealX / match.chart.extractedPathWidth));
  const rawRows = match.outcomes.map((outcome) => {
    const currentPercent = percentAt(outcome.label, progress);
    const offset = outcome.label === "Draw" ? 48 : outcome.label === "Brazil" ? 36 : 30;
    return {
      ...outcome,
      currentPercent,
      y: yForPercent(currentPercent) - offset,
    };
  });

  const lowRows = rawRows.filter((outcome) => outcome.currentPercent < 5);
  return rawRows.map((outcome) => {
    if (outcome.currentPercent > 92) {
      return { ...outcome, y: 116 };
    }
    if (outcome.currentPercent < 5) {
      const lowIndex = lowRows.findIndex((entry) => entry.label === outcome.label);
      return { ...outcome, y: 342 + lowIndex * 46 };
    }
    return {
      ...outcome,
      y: Math.max(126, Math.min(350, outcome.y)),
    };
  });
}

function OutcomeBlock({ frame, revealX }: { frame: number; revealX: number }) {
  return (
    <div style={{ position: "absolute", left: 440, top: 0, width: 130, height: HEIGHT, pointerEvents: "none" }}>
      {outcomeRows(revealX).map((outcome) => {
        const compact = outcome.currentPercent < 5;
        return (
          <div
            key={outcome.label}
            style={{
              position: "absolute",
              left: 0,
              top: outcome.y,
              color: outcome.color,
              filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.44))",
            }}
          >
            <div style={{ fontSize: compact ? 14 : 16, lineHeight: compact ? "16px" : "18px", fontWeight: 700 }}>
              {outcome.label}
            </div>
            <RollingText
              value={`${outcome.currentPercent}%`}
              frame={frame}
              color={outcome.color}
              size={compact ? 28 : 32}
              lineHeight={compact ? 30 : 34}
              weight={800}
            />
          </div>
        );
      })}
    </div>
  );
}

function pumpAmount(frame: number) {
  return interpolate(frame, [54, 70, 108, 132], [0, 0.12, 1, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function deterministicNoise(seed: number) {
  const raw = Math.sin(seed * 12.9898) * 43758.5453;
  return raw - Math.floor(raw);
}

function rollingMoneyValue(frame: number, index: number, base: number, peak: number) {
  const pump = pumpAmount(frame);
  const cadence = frame < 58 ? 18 : frame < 136 ? 5 + (index % 3) : 14;
  const beat = Math.floor((frame + index * 3) / cadence);
  const local = ((frame + index * 3) % cadence) / cadence;
  const settled = Easing.out(Easing.cubic)(local);
  const previousNoise = deterministicNoise(beat + index * 31);
  const nextNoise = deterministicNoise(beat + 1 + index * 31);
  const noise = lerp(previousNoise, nextNoise, settled);
  const shake = Math.sin((frame + index * 13) / 3.6) * pump * (index % 2 === 0 ? 2.2 : -2);
  return Math.max(1, base + (peak - base) * pump + noise * (8 + peak * 0.045) * pump + shake);
}

function moneyLabels(frame: number, progress: number) {
  const pump = pumpAmount(frame);
  const labels = [
    { y: 246, base: 2, peak: 55, color: POLY_GREEN },
    { y: 316, base: 6, peak: 86, color: POLY_GREEN },
    { y: 350, base: 2, peak: 22, color: POLY_GREEN },
    { y: 382, base: 8, peak: 200, color: RED },
    { y: 405, base: 2, peak: 150, color: RED },
    { y: 422, base: 1, peak: 27, color: GRAY },
  ];

  return labels.map((label, index) => {
    const drift = Math.sin(progress * 13 + index * 1.7) * 2.5;
    const pumpLift = index < 3 ? -pump * (16 + index * 5) : pump * (index === 5 ? 2 : 7);
    const opacity = index === 5 ? 0.48 + pump * 0.2 : 0.62 + pump * 0.26;
    return {
      ...label,
      value: rollingMoneyValue(frame, index, label.base, label.peak),
      y: Math.min(408, label.y + drift + pumpLift),
      opacity,
    };
  });
}

function ChartMoneyLabels({ frame, progress }: { frame: number; progress: number }) {
  const labels = moneyLabels(frame, progress);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {labels.map((label, index) => (
        <div
          key={`${label.peak}-${index}`}
          style={{
            position: "absolute",
            left: 30,
            top: label.y - 11,
            height: 24,
            display: "flex",
            alignItems: "center",
            color: label.color,
            opacity: label.opacity,
            textShadow: "0 1px 4px rgba(0,0,0,0.56)",
          }}
        >
          <RollingText value={`+ $${Math.round(label.value)}`} frame={frame + index * 2} color={label.color} size={13} lineHeight={14} weight={800} />
        </div>
      ))}
    </div>
  );
}

function numericSlotTarget(value: number, place: number) {
  return value / place - Math.floor(value / (place * 10)) * 10;
}

function closestDigitOffset(digit: number, target: number) {
  const raw = digit - target;
  if (raw > 5) return raw - 10;
  if (raw < -5) return raw + 10;
  return raw;
}

function RollingText({
  value,
  frame,
  color,
  size,
  lineHeight,
  weight,
}: {
  value: string;
  frame: number;
  color: string;
  size: number;
  lineHeight: number;
  weight: number;
}) {
  const integer = Number(value.replace(/[^0-9]/g, "")) || 0;
  const cadence = size > 20 ? 9 : 5;
  const settle = Easing.out(Easing.cubic)((frame % cadence) / cadence);
  const animatedInteger = integer + settle * 0.18;
  let digitIndex = 0;

  return (
    <div style={{ display: "inline-flex", alignItems: "center", height: lineHeight, fontSize: size, lineHeight: `${lineHeight}px`, fontWeight: weight }}>
      {[...value].map((char, index) => {
        if (!/[0-9]/.test(char)) {
          return (
            <span key={`${char}-${index}`} style={{ display: "inline-block", height: lineHeight, color }}>
              {char}
            </span>
          );
        }

        const digitsToRight = value.slice(index + 1).replace(/[^0-9]/g, "").length;
        const place = 10 ** digitsToRight;
        const target = numericSlotTarget(animatedInteger, place);
        const width = size > 20 ? 18 : 8;
        digitIndex += 1;

        return (
          <span
            key={`${index}-${digitIndex}`}
            style={{
              position: "relative",
              display: "inline-block",
              width,
              height: lineHeight,
              overflow: "hidden",
              color,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {Array.from({ length: 10 }, (_, digit) => (
              <span
                key={digit}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `translateY(${closestDigitOffset(digit, target) * lineHeight}px)`,
                }}
              >
                {digit}
              </span>
            ))}
          </span>
        );
      })}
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
