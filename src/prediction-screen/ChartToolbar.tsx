import React from "react";
import { staticFile, useCurrentFrame } from "remotion";
import { FONT, P, FPS } from "./theme";

const TF_OPTIONS = ["1H", "6H", "1D", "1W", "1M", "ALL"];

function formatVolume(n: number): string {
  if (n >= 1_000_000) {
    const m = Math.floor(n / 1000);
    return `$${Math.floor(m / 1000)},${String(m % 1000).padStart(3, "0")},${String(Math.floor(n % 1000)).padStart(3, "0")}`;
  }
  return `$${n.toLocaleString("en-US")}`;
}

export const ChartToolbar: React.FC<{
  volume: string;
  selectedTf: string;
}> = ({ volume, selectedTf }) => {
  const frame = useCurrentFrame();
  const baseVol = 2_630_045;
  const progress = frame / (FPS * 10);
  const volGrowth = progress * progress * 185_000;
  const currentVol = formatVolume(Math.floor(baseVol + volGrowth));
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: "14px 28px",
        borderTop: `1px solid ${P.hairline}`,
        gap: 6,
      }}
    >
      {/* Volume */}
      <span
        style={{
          fontFamily: FONT,
          fontSize: 23,
          color: P.textSecondary,
          marginRight: 4,
        }}
      >
        {currentVol}
      </span>
      <span
        style={{
          fontFamily: FONT,
          fontSize: 20,
          color: P.textDisabled,
          marginRight: 4,
        }}
      >
        Vol
      </span>
      <img
        src={staticFile("prediction/icon-book.png")}
        style={{ width: 24, height: 24, opacity: 0.4, marginRight: 8 }}
      />

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Timeframe buttons */}
      {TF_OPTIONS.map((tf) => (
        <div
          key={tf}
          style={{
            fontFamily: FONT,
            fontSize: 22,
            fontWeight: tf === selectedTf ? 600 : 400,
            color: tf === selectedTf ? P.text : P.textDisabled,
            padding: "6px 14px",
            borderRadius: 6,
          }}
        >
          {tf}
        </div>
      ))}
      <img
        src={staticFile("prediction/icon-filter-add.png")}
        style={{ width: 26, height: 26, opacity: 0.4, marginLeft: 4 }}
      />
    </div>
  );
};
