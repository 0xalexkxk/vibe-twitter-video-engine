import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../vibe-screen/theme";

/**
 * The top-left frog mascot is part of the static baseplate, so this overlay
 * re-creates that exact spot and gives it a subtle life: a gentle idle bob +
 * breathe + micro tilt. The health bar stays exactly as baked into the
 * baseplate (no added glow — the live site has none). Coordinates are in
 * composition px (baseplate drawn 1:1 at 2048 wide).
 */

const FROG = "vibe-desktop/frog.png";
// Frog crop position (matches where it sits in the baseplate).
const FROG_BOX = { left: 70, top: 12, width: 58, height: 52 };
// Cover rect (kills the baked frog so the bobbing overlay never double-exposes).
const COVER = { left: 64, top: 4, width: 70, height: 64 };
// Nav background behind the frog (scraped): a near-black navy at the top that
// transitions to the strip panel #0D1435 at the bottom. The cover MUST use this
// (not C.bg #060A1A, which is darker and read as a dark box around the frog).
const NAV_BG = "#090E25";

export const FrogHealth: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Idle: gentle vertical bob (~1.7s) + tiny breathe scale + micro tilt.
  const bob = Math.sin((2 * Math.PI * t) / 1.7) * 2.4;
  const breathe = 1 + Math.sin((2 * Math.PI * t) / 2.3) * 0.02;
  const tilt = Math.sin((2 * Math.PI * t) / 3.1) * 1.2;

  return (
    <>
      {/* cover the baked frog — gradient matched to the nav (top) → strip panel
          (bottom) so the cover is invisible, leaving the frog floating like on
          the live site (no dark box). */}
      <div
        style={{
          position: "absolute",
          ...COVER,
          background: `linear-gradient(180deg, ${NAV_BG} 0%, ${NAV_BG} 88%, ${C.panel} 100%)`,
        }}
      />

      {/* animated frog */}
      <Img
        src={staticFile(FROG)}
        style={{
          position: "absolute",
          left: FROG_BOX.left,
          top: FROG_BOX.top,
          width: FROG_BOX.width,
          height: FROG_BOX.height,
          transform: `translateY(${bob}px) scale(${breathe}) rotate(${tilt}deg)`,
          transformOrigin: "center 80%",
        }}
      />
      {/* No health-bar glow: the live site has the pink bar (baked into the
          baseplate) but NO pink halo/glow around it. */}
    </>
  );
};
