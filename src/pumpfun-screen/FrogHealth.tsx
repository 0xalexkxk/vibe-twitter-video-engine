import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Ported from the Vibe V2 desktop. The frog mascot's idle "life" — a gentle
 * vertical bob + breathe scale + micro tilt. On the desktop it sat next to the
 * baked health bar; here it's a free-floating mascot in the pump-screen header,
 * dropped just left of the Peak multiplier. Uses the background-removed cutout
 * (transparent navy) and is sized to roughly match the Peak block height. No
 * glow (the live site has none).
 */

const FROG = "vibe-desktop/frog-cutout.png";
// Intrinsic size of the trimmed cutout — keep the frog's aspect ratio.
const FROG_ASPECT = 67 / 75;

// Match the Peak block height (label + 56px multiplier ≈ 86px).
export const FrogHealth: React.FC<{ height?: number }> = ({ height = 86 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Idle: gentle vertical bob (~1.7s) + tiny breathe scale + micro tilt.
  const bob = Math.sin((2 * Math.PI * t) / 1.7) * 2.4;
  const breathe = 1 + Math.sin((2 * Math.PI * t) / 2.3) * 0.02;
  const tilt = Math.sin((2 * Math.PI * t) / 3.1) * 1.2;

  return (
    <Img
      src={staticFile(FROG)}
      style={{
        height,
        width: height * FROG_ASPECT,
        objectFit: "contain",
        flexShrink: 0,
        transform: `translateY(${bob + 8}px) scale(${breathe}) rotate(${tilt}deg)`,
        transformOrigin: "center 80%",
      }}
    />
  );
};
