import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Ported from the Vibe V2 desktop. Here it's a free-floating mascot in the
 * pump-screen header, dropped just left of the Peak multiplier. Uses the
 * background-removed cutout (transparent navy), sized to the Peak block height.
 *
 * `beat` (0..1, from the engine's `frogBeat`) is how HARD the price is ripping
 * up right now. The frog dances AT THE BEAT of the pump: while price rips it
 * hovers up, bounces, rocks and zooms in/out; when the price is flat or dumping
 * (beat → 0) every one of those collapses and the frog goes still. `pop` (0..1,
 * the engine's `peakPulse`) is a hard zoom-punch fired on each new all-time-high
 * — the SAME moment the Peak multiplier zooms — so the frog and the number pop
 * together. A whisper of breathe remains at rest so a still frog doesn't read as
 * a frozen image.
 *
 * NOTE: horizontal placement is layout, NOT animation — the frog holds a fixed
 * gap to the Peak multiplier and slides left as the number grows a digit (see
 * Header.tsx). The frog never translates on X, so that gap stays constant.
 */

const FROG = "vibe-desktop/frog-cutout.png";
// Intrinsic size of the trimmed cutout — keep the frog's aspect ratio.
const FROG_ASPECT = 67 / 75;

const HOVER_PX = 22; // how high the frog rides while pumping hard
const HOP_PX = 10; // amplitude of the fast vertical bounce at full beat
const HOP_SEC = 0.4; // bounce period — the "beat" tempo (~2.5 hops/sec)
const ROCK_SEC = 0.68; // side-to-side rock tempo (rotation only, no X drift)
const ZOOM_BEAT = 0.12; // steady zoom-in while pumping hard
const ZOOM_PULSE = 0.06; // rhythmic zoom/unzoom depth on the beat
const ZOOM_SEC = 0.5; // zoom in/out period
const ZOOM_POP = 0.2; // extra punch on each new all-time-high (peakPulse)

// Match the Peak block height (label + 56px multiplier ≈ 86px).
export const FrogHealth: React.FC<{
  height?: number;
  beat?: number;
  pop?: number;
}> = ({ height = 86, beat = 0, pop = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const B = Math.max(0, Math.min(1, beat));
  const P = Math.max(0, Math.min(1, pop));

  // Vertical: hover up with pump strength + a fast bounce, both ∝ beat.
  const hover = HOVER_PX * B;
  const hop = Math.sin((2 * Math.PI * t) / HOP_SEC) * HOP_PX * B;
  // Rock: a gentle side-to-side lean (rotation only — no X translation, so the
  // gap to the multiplier never changes). Near-flat at rest.
  const tilt = Math.sin((2 * Math.PI * t) / ROCK_SEC) * 5 * B;
  // Zoom in/out with the beat, plus a hard punch on each new high (pop) — same
  // moment the Peak multiplier zooms. Whisper breathe keeps a still frog alive.
  const zoom =
    1 +
    ZOOM_BEAT * B +
    Math.sin((2 * Math.PI * t) / ZOOM_SEC) * ZOOM_PULSE * B +
    ZOOM_POP * P;
  const breathe = 1 + Math.sin((2 * Math.PI * t) / 2.3) * 0.006;

  return (
    <Img
      src={staticFile(FROG)}
      style={{
        height,
        width: height * FROG_ASPECT,
        objectFit: "contain",
        flexShrink: 0,
        transform: `translateY(${8 - hover + hop}px) scale(${zoom * breathe}) rotate(${tilt}deg)`,
        transformOrigin: "center 80%",
      }}
    />
  );
};
