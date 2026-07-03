import React from "react";
import { useCurrentFrame } from "remotion";
import { FONT, P } from "./theme";
import { FrogHealth } from "./FrogHealth";

export const PredictButton: React.FC = () => {
  const frame = useCurrentFrame();
  const pulse = Math.sin(frame * 0.08) * 0.5 + 0.5;
  const glowOpacity = 0.15 + pulse * 0.2;

  return (
    <div
      style={{
        padding: "18px 32px 48px",
      }}
    >
      <div style={{ position: "relative" }}>
        {/* Frog mascot perched on the CTA — the screen's strongest non-chart
            focal point. Centered above the label so it never covers "Predict",
            bottom overlapping the rim so it reads as seated on the button. */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: "calc(100% - 20px)",
            transform: "translateX(-50%)",
            zIndex: 2,
            pointerEvents: "none",
          }}
        >
          <FrogHealth height={96} />
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 999,
            background: P.blue,
            filter: `blur(${10 + pulse * 6}px)`,
            opacity: glowOpacity,
          }}
        />
        <div
          style={{
            position: "relative",
            background: P.blue,
            borderRadius: 999,
            padding: "28px 0",
            textAlign: "center",
            fontFamily: FONT,
            fontSize: 34,
            fontWeight: 600,
            color: P.text,
          }}
        >
          Predict
        </div>
      </div>
    </div>
  );
};
