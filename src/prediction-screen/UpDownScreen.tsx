import React, { useMemo } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  useCurrentFrame,
} from "remotion";
import { FONT, FONT_MONO, FONT_READY, P, W, H, FPS } from "./theme";
import { LivePriceChart, buildLivePrice, DEFAULT_STRIKE } from "./LivePriceChart";

const DURATION = FPS * 14;
const CHART_H = 940;
const STRIKE = DEFAULT_STRIKE;
const SECS_LEFT_START = 154; // countdown starts at 2:34, ticks down over the clip

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export const UpDownScreen: React.FC = () => {
  const [handle] = React.useState(() => delayRender("inter-font"));
  React.useEffect(() => {
    FONT_READY().then(() => continueRender(handle));
  }, [handle]);

  const frame = useCurrentFrame();
  const price = useMemo(() => buildLivePrice(DURATION, STRIKE), []);

  const f = Math.min(frame, DURATION - 1);
  const now = price.timeAt(f);
  const cur = price.priceAtSec(now);
  const delta = cur - STRIKE;
  const up = delta >= 0;
  const dir = up ? P.chartGreen : P.chartPink;

  // Odds from distance to the strike (logistic), with a small spread.
  const prob = 1 / (1 + Math.exp(-delta / (STRIKE * 0.0006)));
  const upC = Math.max(2, Math.min(98, Math.round(prob * 100)));
  const downC = Math.max(2, Math.min(98, 100 - upC + 1));

  // Countdown MM:SS (ticks once per second).
  const secsLeft = Math.max(0, Math.round(SECS_LEFT_START - f / FPS));
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, "0");
  const ss = String(secsLeft % 60).padStart(2, "0");

  return (
    <AbsoluteFill style={{ background: P.bg }}>
      <div style={{ display: "flex", flexDirection: "column", height: H, width: W }}>
        {/* Header */}
        <div style={{ padding: "34px 40px 0", display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 66,
              height: 66,
              borderRadius: 16,
              background: `linear-gradient(135deg, ${P.chartOrange}, #E67700)`,
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT,
              fontWeight: 800,
              fontSize: 34,
              color: "#000",
            }}
          >
            ↕
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontFamily: FONT, fontSize: 40, fontWeight: 700, color: P.text }}>
              Up or Down · 5m
            </span>
            <span style={{ fontFamily: FONT, fontSize: 24, color: P.textSecondary }}>
              This 5-minute round
            </span>
          </div>
        </div>

        {/* Price-to-beat / current / countdown row */}
        <div
          style={{
            padding: "26px 40px 6px",
            display: "flex",
            alignItems: "flex-end",
            gap: 44,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontFamily: FONT, fontSize: 22, color: P.textSecondary }}>
              Price To Beat
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 40,
                fontWeight: 700,
                color: P.text,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {usd(STRIKE)}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontFamily: FONT, fontSize: 22, color: dir }}>
              Current Price {up ? "▲" : "▼"} ${Math.abs(Math.round(delta))}
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 40,
                fontWeight: 700,
                color: P.chartOrange,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {usd(cur)}
            </span>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "flex-end", gap: 14 }}>
            {[[mm, "MIN"], [ss, "SEC"]].map(([n, l]) => (
              <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 46,
                    fontWeight: 700,
                    color: P.chartPink,
                    lineHeight: "46px",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {n}
                </span>
                <span style={{ fontFamily: FONT, fontSize: 18, color: P.textSecondary }}>
                  {l}S
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* The live chart */}
        <LivePriceChart width={W} height={CHART_H} durationFrames={DURATION} strike={STRIKE} />

        <div style={{ flex: 1 }} />

        {/* Up / Down buy panel */}
        <div style={{ padding: "0 40px" }}>
          <div style={{ display: "flex", gap: 20 }}>
            <div
              style={{
                flex: 1,
                background: up ? P.chartGreen : "#14361F",
                borderRadius: 20,
                padding: "26px 0",
                textAlign: "center",
                fontFamily: FONT,
                fontSize: 34,
                fontWeight: 700,
                color: up ? "#00250F" : P.chartGreen,
              }}
            >
              Up {upC}¢
            </div>
            <div
              style={{
                flex: 1,
                background: up ? "#3A1721" : P.chartPink,
                borderRadius: 20,
                padding: "26px 0",
                textAlign: "center",
                fontFamily: FONT,
                fontSize: 34,
                fontWeight: 700,
                color: up ? P.chartPink : "#2C0710",
              }}
            >
              Down {downC}¢
            </div>
          </div>

          {/* One-tap buy */}
          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ fontFamily: FONT, fontSize: 24, fontWeight: 600, color: P.text }}>
              One-tap buy
            </span>
            <div style={{ display: "flex", gap: 16 }}>
              {[5, 25, 100].map((v) => (
                <div
                  key={v}
                  style={{
                    flex: 1,
                    background: P.surface,
                    borderRadius: 16,
                    padding: "18px 0",
                    textAlign: "center",
                    fontFamily: FONT,
                    border: `1px solid ${P.pillBorder}`,
                  }}
                >
                  <div style={{ fontSize: 32, fontWeight: 700, color: P.text }}>${v}</div>
                  <div style={{ fontSize: 20, color: P.chartGreen, marginTop: 4 }}>
                    win {usd((v / (up ? upC : downC)) * 100)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ height: 48 }} />
      </div>
    </AbsoluteFill>
  );
};

export const upDownScreenMeta = {
  id: "UpDownScreen",
  component: UpDownScreen,
  durationInFrames: DURATION,
  fps: FPS,
  width: W,
  height: H,
};
