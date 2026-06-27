import React from "react";
import { staticFile } from "remotion";
import { FONT, P } from "./theme";
import type { PredictionData } from "./types";

const CircleButton: React.FC<{ icon: string; size?: number }> = ({
  icon,
  size = 44,
}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: P.surface,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <img
      src={staticFile(icon)}
      style={{ width: size * 0.45, height: size * 0.45 }}
    />
  </div>
);

export const PredictionHeader: React.FC<{ data: PredictionData }> = ({
  data,
}) => {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "18px 28px 0",
      }}
    >
      {/* Nav row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          marginBottom: 16,
        }}
      >
        <CircleButton icon="prediction/icon-back.png" />
        <img
          src={staticFile(data.icon)}
          style={{ width: 52, height: 52, borderRadius: 12 }}
        />
        <div style={{ width: 44 }} />
      </div>

      {/* Title */}
      <div
        style={{
          fontFamily: FONT,
          fontSize: 42,
          fontWeight: 700,
          color: P.text,
          textAlign: "center",
          lineHeight: 1.2,
          marginBottom: 14,
          padding: "0 20px",
        }}
      >
        {data.question}
      </div>

      {/* Meta row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img
            src={staticFile("prediction/icon-calendar.png")}
            style={{ width: 22, height: 22, opacity: 0.7 }}
          />
          <span
            style={{
              fontFamily: FONT,
              fontSize: 22,
              color: P.textSecondary,
            }}
          >
            {data.endDate}
          </span>
        </div>
        <span
          style={{
            fontFamily: FONT,
            fontSize: 22,
            color: P.textSecondary,
          }}
        >
          {data.category}
        </span>
      </div>
    </div>
  );
};
