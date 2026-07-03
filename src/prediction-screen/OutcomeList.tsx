import React from "react";
import { staticFile } from "remotion";
import { FONT, P } from "./theme";
import type { PredictionOutcome } from "./types";
import { formatProb } from "./data";

const AVATAR_SIZE = 68;
const AVATAR_RADIUS = 16;

const BAR_MAX_W = 180;

const OutcomeRow: React.FC<{
  outcome: PredictionOutcome;
  displayProb: number;
  yPos: number;
  rowH: number;
}> = ({ outcome, displayProb, yPos, rowH }) => {
  const barW = Math.max(8, (displayProb / 100) * BAR_MAX_W);
  return (
    <div
      style={{
        position: "absolute",
        top: yPos,
        left: 0,
        right: 0,
        height: rowH,
        display: "flex",
        alignItems: "center",
        padding: "0 36px 0 56px",
        gap: 22,
      }}
    >
      {outcome.image ? (
        <img
          src={staticFile(outcome.image)}
          style={{
            width: AVATAR_SIZE,
            height: AVATAR_SIZE,
            borderRadius: AVATAR_RADIUS,
            objectFit: "cover",
            flexShrink: 0,
          }}
        />
      ) : (
        <div
          style={{
            width: AVATAR_SIZE,
            height: AVATAR_SIZE,
            borderRadius: AVATAR_RADIUS,
            background: "#2a2a2e",
            flexShrink: 0,
          }}
        />
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 7, flex: 1 }}>
        <span
          style={{
            fontFamily: FONT,
            fontSize: 36,
            fontWeight: 500,
            color: P.text,
          }}
        >
          {outcome.name}
        </span>
        <div style={{ position: "relative", height: 4, width: barW }}>
          {displayProb > 40 && (
            <div
              style={{
                position: "absolute",
                width: barW,
                height: 4,
                borderRadius: 2,
                background: outcome.color,
                filter: `blur(6px)`,
                opacity: 0.6,
              }}
            />
          )}
          <div
            style={{
              position: "relative",
              width: barW,
              height: 4,
              borderRadius: 2,
              background: outcome.color,
            }}
          />
        </div>
      </div>

      <div
        style={{
          position: "relative",
          borderRadius: 999,
          flexShrink: 0,
        }}
      >
        {displayProb > 50 && (
          <div
            style={{
              position: "absolute",
              inset: -2,
              borderRadius: 999,
              border: `2px solid ${outcome.color}`,
              opacity: 0.6,
              filter: "blur(3px)",
            }}
          />
        )}
        <div
          style={{
            border: `1.5px solid ${displayProb > 50 ? outcome.color : P.pillBorder}`,
            borderRadius: 999,
            padding: "10px 24px",
            fontFamily: FONT,
            fontSize: 32,
            fontWeight: 500,
            color: displayProb > 50 ? outcome.color : P.text,
            fontVariantNumeric: "tabular-nums",
            minWidth: 80,
            textAlign: "center",
          }}
        >
          {formatProb(displayProb)}%
        </div>
      </div>
    </div>
  );
};

const MoreRow: React.FC<{
  count: number;
  percent: number;
  yPos: number;
  rowH: number;
}> = ({ count, percent, yPos, rowH }) => (
  <div
    style={{
      position: "absolute",
      top: yPos,
      left: 0,
      right: 0,
      height: rowH,
      display: "flex",
      alignItems: "center",
      padding: "0 36px 0 56px",
      gap: 22,
    }}
  >
    <div
      style={{
        width: AVATAR_SIZE,
        height: AVATAR_SIZE,
        borderRadius: AVATAR_RADIUS,
        background: "#2a2a2e",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: 28, color: "#888", letterSpacing: 2 }}>•••</span>
    </div>
    <span
      style={{
        fontFamily: FONT,
        fontSize: 36,
        fontWeight: 500,
        color: P.text,
        flex: 1,
      }}
    >
      {count} More
    </span>
    <span
      style={{
        fontFamily: FONT,
        fontSize: 32,
        fontWeight: 500,
        color: P.textSecondary,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {Math.round(percent)}%
    </span>
  </div>
);

export const OutcomeList: React.FC<{
  outcomes: PredictionOutcome[];
  currentValues?: number[];
  rowPositions?: number[];
  rowH: number;
  listH: number;
  moreCount?: number;
  morePercent?: number;
}> = ({ outcomes, currentValues, rowPositions, rowH, listH, moreCount, morePercent }) => {
  return (
    <div style={{ position: "relative", height: listH }}>
      {outcomes.map((o, i) => (
        <OutcomeRow
          key={o.name}
          outcome={o}
          displayProb={currentValues ? currentValues[i] : o.probability}
          yPos={rowPositions ? rowPositions[i] : i * rowH}
          rowH={rowH}
        />
      ))}
      {moreCount != null && moreCount > 0 && (
        <MoreRow
          count={moreCount}
          percent={morePercent ?? 0}
          yPos={outcomes.length * rowH}
          rowH={rowH}
        />
      )}
    </div>
  );
};
