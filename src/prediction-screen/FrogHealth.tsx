import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Idle-animated frog mascot (ported from the Vibe V2 desktop, background-removed
 * cutout). Same gentle bob + breathe + micro-tilt as the pump screen, parked in
 * the prediction header's top-right nav slot.
 */

const FROG = "vibe-desktop/frog-cutout.png";
const FROG_ASPECT = 67 / 75;

export const FrogHealth: React.FC<{ height?: number }> = ({ height = 64 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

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
        transform: `translateY(${bob}px) scale(${breathe}) rotate(${tilt}deg)`,
        transformOrigin: "center 80%",
      }}
    />
  );
};
