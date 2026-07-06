import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { C, FONT_MONO, FONT_READY, FONT_UI, FPS, H, W } from "./theme";
import { buildTimeline, playbackWindow } from "./engine";
import { buildTimelapse } from "./timelapse";
import { Header } from "./Header";
import { CandleChart } from "./CandleChart";
import { TradeTape } from "./TradeTape";
import { BottomBar } from "./BottomBar";
import type { ChartData } from "./types";
import rawData from "./data/active.json";

const data = rawData as ChartData;

// TRUE real-time clip length: WINDOW_SEC real seconds at FPS, so DURATION =
// WINDOW_SEC * FPS and 1 video-second = 1 real-second. Frame f ↔
// realT = T0 + (f/(DURATION-1))*(T1-T0), with T1-T0 = WINDOW_SEC.
export const { DURATION } = playbackWindow(data, FPS);

const CHART_H = 1120;

const TfRow: React.FC<{ tf: string }> = ({ tf }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 18,
      padding: "10px 30px",
      borderTop: `1px solid ${C.hairline}`,
      borderBottom: `1px solid ${C.hairline}`,
    }}
  >
    <span
      style={{
        color: C.text,
        fontFamily: FONT_MONO,
        fontSize: 24,
        background: "#13171f",
        padding: "5px 14px",
        borderRadius: 8,
      }}
    >
      {tf}
    </span>
    <span style={{ color: C.text, fontFamily: FONT_UI, fontSize: 24 }}>Market Cap</span>
    <span style={{ color: C.textFaint, fontFamily: FONT_UI, fontSize: 24 }}>
      / Price
    </span>
    <span style={{ marginLeft: "auto", color: C.textFaint, fontSize: 26, letterSpacing: 8 }}>
      ⚙ ⤴ ⤢
    </span>
  </div>
);

export const PumpFunScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const [handle] = React.useState(() => delayRender("inter-font"));
  React.useEffect(() => {
    FONT_READY().then(() => continueRender(handle));
  }, [handle]);
  const timeline = useMemo(
    () =>
      data.mode === "timelapse"
        ? buildTimelapse(data, { totalFrames: DURATION, fps: FPS })
        : // Realtime god-candle mode, framed TIGHT (100xgem style): the god
          // candle plus a few context candles filling most of the frame, with a
          // tight y-range so micro wicks stay visible.
          buildTimeline(data, {
            totalFrames: DURATION,
            fps: FPS,
            baseView: 6,
            yPad: 0.1,
          }),
    [],
  );
  const view = timeline[Math.min(frame, timeline.length - 1)];

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {/* Music on every post. pump.mp3 is pre-mastered to the track's DROP
          (-14 LUFS, TP -2 dB) so it lands from frame 0 in sync with the pump.
          0.45 keeps it a quiet background bed (~-21 LUFS) so it never startles. */}
      <Audio src={staticFile("music/pump.mp3")} volume={0.45} />
      <div style={{ display: "flex", flexDirection: "column", height: H, width: W }}>
        <Header data={data} view={view} />
        <CandleChart view={view} width={W} height={CHART_H} />
        <TfRow tf={view.tfLabel} />
        <TradeTape view={view} />
        <div style={{ marginTop: "auto" }}>
          <BottomBar />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const pumpFunScreenMeta = {
  id: "PumpFunScreen",
  component: PumpFunScreen,
  durationInFrames: DURATION,
  fps: FPS,
  width: W,
  height: H,
};
