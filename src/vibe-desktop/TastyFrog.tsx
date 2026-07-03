import React from "react";
import { Audio, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * "Tasty animation" — ported 1:1 from the live Vibe DEX frontend (scraped from
 * the minified bundle, component "TastyAnimation"). The Chepe frog pops up at
 * the chart's bottom-right and EATS three gold coins:
 *
 *   enter (0ms)      frog slides in: translate(140,40) scale(.9) → (0,0) scale(1)
 *   coins (80ms)     3 coins fly up from chart-centre-bottom toward the frog's
 *                    mouth with real physics (vx/vy + gravity 620, 3D spin)
 *   closed (950ms)   frog CHOMPS — head swaps heqadopenmouth → headclosedmouth
 *   exit (1200ms)    frog slides out: → translate(220,100) scale(.75), fade
 *   done (2050ms)
 *
 * Everything is clipped to the chart rect (`clip-path: inset(...)`), so the frog
 * shows half-body out of the chart bottom. Frog tilt = -20°, transitions use the
 * live `ease-out` = cubic-bezier(0,0,.2,1). `scale` enlarges the whole thing to
 * sit right on this wider composition.
 */
export interface TastyPop {
  startFrame: number;
  scale?: number;
}

const OPEN = "vibe-desktop/tasty/heqadopenmouth.svg";
const CLOSED = "vibe-desktop/tasty/headclosedmouth.svg";
const BODY = "vibe-desktop/tasty/body.svg";
// live sounds (scraped from the frontend): chaching when coins appear (80ms),
// coins.mp3 per coin spawn (80/160/240ms), chomp when the frog eats (950ms).
const SND_TASTY = "vibe-desktop/tasty/sounds/tasty.mp3";
const SND_CHACHING = "vibe-desktop/tasty/sounds/chaching.mp3";
const SND_COINS = "vibe-desktop/tasty/sounds/coins.mp3";
const SND_CHOMP = "vibe-desktop/tasty/sounds/chomp.mp3";

// "TASTY!" reveal text (exact from the live frontend). 6 letters, each with a
// fixed tilt + vertical offset, staggered bounce-in then a gentle wobble loop,
// wobble-out on exit. 88px/900 pink #FB88FF with a thick #3d0a50 outline.
const LETTERS = ["T", "A", "S", "T", "Y", "!"];
const L_ROT = [-7, -4, 0, 4, 7, 10];
const L_DY = [0, 3, 6, 3, 0, 2];
const outline = (s: number) => {
  const dirs = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  return [1, 2, 3].flatMap((px) => dirs.map(([x, y]) => `${x * px * s}px ${y * px * s}px 0 #3d0a50`)).join(", ");
};
const EASE = Easing.bezier(0, 0, 0.2, 1);

// phase boundaries (seconds)
const T_COINS = 0.08;
const T_CLOSED = 0.95;
const T_EXIT = 1.2;
const T_DONE = 2.05;

type Rect = { l: number; t: number; r: number; b: number };

const TastyEat: React.FC<{ startFrame: number; s: number; chart: Rect; dw: number; dh: number }> = ({ startFrame, s, chart, dw, dh }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame - startFrame) / fps;
  if (t < 0 || t > T_DONE) return null;
  const { l: cL, t: cT, r: cR, b: cB } = chart;

  // ── Frog transform (transition state machine, eased ease-out) ──────────────
  const exiting = t >= T_EXIT;
  const tx = exiting
    ? interpolate(t, [T_EXIT, T_EXIT + 0.6], [0, 220 * s], { easing: EASE, extrapolateRight: "clamp" })
    : interpolate(t, [T_COINS, T_COINS + 0.35], [140 * s, 0], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ty = exiting
    ? interpolate(t, [T_EXIT, T_EXIT + 0.6], [0, 100 * s], { easing: EASE, extrapolateRight: "clamp" })
    : interpolate(t, [T_COINS, T_COINS + 0.35], [40 * s, 0], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sa = exiting
    ? interpolate(t, [T_EXIT, T_EXIT + 0.6], [1, 0.75], { easing: EASE, extrapolateRight: "clamp" })
    : interpolate(t, [T_COINS, T_COINS + 0.35], [0.9, 1], { easing: EASE, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const op = exiting ? interpolate(t, [T_EXIT, T_EXIT + 0.6], [1, 0], { easing: EASE, extrapolateRight: "clamp" }) : 1;

  const headSrc = t < T_CLOSED ? OPEN : CLOSED;
  const boxLeft = cR - 140 * s;
  const boxTop = cB - 85 * s;
  const clip = `inset(${cT}px ${dw - cR}px ${dh - cB}px ${cL}px)`;

  // ── Coins (physics — exact constants from the live bundle) ─────────────────
  const coinsT = t - T_COINS;
  const cx = cL + (cR - cL) / 2;
  const spawnY = cB + 22 * s;
  const spawnX = [cx - 55 * s, cx, cx + 50 * s];
  const targetX = cR - 58 * s;
  const targetY = cB - 165 * s;
  const delays = [0, 0.08, 0.16];
  const vx = [320 * s, 305 * s, 338 * s];
  const vy0 = [-380 * s, -400 * s, -420 * s];
  const grav = 620 * s;
  const rotSpeed = [520, 480, 560];
  const rotZSpeed = [42, -58, 48];
  const rot0 = [0, 120, 240];
  const rotZ0 = [0, 90, 180];
  const sizes = [24 * s, 26 * s, 28 * s];
  const hitR = [12 * s, 2 * s, 2 * s];

  const coinPos = (i: number) => {
    const lt = coinsT - delays[i];
    if (lt < 0) return null;
    const x = spawnX[i] + vx[i] * lt;
    const y = spawnY + vy0[i] * lt + 0.5 * grav * lt * lt;
    const dx0 = targetX - spawnX[i];
    const dy0 = targetY - spawnY;
    const initDist = Math.hypot(dx0, dy0);
    const dist = Math.hypot(targetX - x, targetY - y);
    // "eaten": find time of closest approach; if it ever comes within hitR, hide after that
    let tHit = Infinity;
    for (let u = 0; u <= 1.4; u += 0.01) {
      const px = spawnX[i] + vx[i] * u;
      const py = spawnY + vy0[i] * u + 0.5 * grav * u * u;
      if (Math.hypot(targetX - px, targetY - py) < hitR[i]) {
        tHit = u;
        break;
      }
    }
    if (lt >= tHit) return null;
    const b = initDist > 0 ? 1 - dist / initDist : 1;
    const sc = b < 0.38 ? 1.25 + (0.25 * b) / 0.38 : Math.max(0.75, 1.5 - (0.75 * (b - 0.38)) / 0.62);
    return { x, y, sc, rot: rot0[i] + rotSpeed[i] * lt, rotZ: rotZ0[i] + rotZSpeed[i] * lt };
  };

  return (
    <div style={{ position: "absolute", inset: 0, clipPath: clip, perspective: 600, pointerEvents: "none" }}>
      {/* frog — body + (open/closed) head, bottom-anchored in a 280×200 box */}
      <div
        style={{
          position: "absolute",
          left: boxLeft,
          top: boxTop,
          width: 280 * s,
          height: 200 * s,
          transform: `rotate(-20deg) translate(${tx}px, ${ty}px) scale(${sa})`,
          transformOrigin: "center center",
          opacity: op,
        }}
      >
        <Img src={staticFile(BODY)} style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 200 * s, objectFit: "contain" }} />
        <Img src={staticFile(headSrc)} style={{ position: "absolute", bottom: 188 * s, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 160 * s, objectFit: "contain" }} />
      </div>

      {/* coins flying into the frog's mouth */}
      {coinsT >= 0 &&
        [0, 1, 2].map((i) => {
          const c = coinPos(i);
          if (!c) return null;
          const phase = ((frame / fps - 0.1 * i) % 0.7) / 0.7;
          const bgPos = interpolate(phase, [0, 1], [-80, 180]);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: c.x,
                top: c.y,
                width: sizes[i],
                height: sizes[i],
                borderRadius: "50%",
                border: `${2 * s}px solid rgba(28,18,5,0.95)`,
                background: "#e8b923",
                boxShadow: "inset 2px 2px 4px rgba(255,255,255,0.35), inset -2px -2px 4px rgba(0,0,0,0.35), 0 1px 3px rgba(0,0,0,0.3)",
                overflow: "hidden",
                transformStyle: "preserve-3d",
                transform: `translate(-50%, -50%) scale(${c.sc}) rotateY(${c.rot}deg) rotate(${c.rotZ}deg)`,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  background: "linear-gradient(95deg, transparent 0%, transparent 30%, rgba(255,255,255,0.5) 42%, rgba(255,255,255,0.9) 50%, rgba(255,255,255,0.5) 58%, transparent 70%, transparent 100%)",
                  backgroundSize: "45% 100%",
                  backgroundRepeat: "no-repeat",
                  backgroundPosition: `${bgPos}% 0`,
                }}
              />
            </div>
          );
        })}
    </div>
  );
};

// "TASTY!" reveal — top-centre over the chart, above everything (not clipped).
const TastyText: React.FC<{ startFrame: number; s: number; chart: Rect }> = ({ startFrame, s, chart }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame - startFrame) / fps;
  if (t < T_COINS || t > T_DONE) return null;
  const exiting = t >= T_EXIT;
  const fontSize = 88 * s;
  return (
    <div
      style={{
        position: "absolute",
        left: chart.l,
        top: chart.t + 46 * s,
        width: chart.r - chart.l,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          display: "flex",
          fontFamily: 'Nunito, Quicksand, "Comic Sans MS", "Chalkboard SE", sans-serif',
          fontSize,
          fontWeight: 900,
          color: "#FB88FF",
          textShadow: outline(s),
          letterSpacing: "0.02em",
          lineHeight: 1,
        }}
      >
        {LETTERS.map((ch, n) => {
          let sc = 1;
          let op = 1;
          let rot = 0;
          if (exiting) {
            const w = (t - T_EXIT - 0.06 * n) / 0.5; // tastyWobbleOut
            if (w <= 0) {
              sc = 1; op = 1; rot = 0;
            } else if (w >= 1) {
              sc = 0; op = 0; rot = -8;
            } else {
              sc = interpolate(w, [0, 0.3, 0.6, 1], [1, 1.05, 0.5, 0]);
              op = interpolate(w, [0, 0.3, 0.6, 1], [1, 1, 0.5, 0]);
              rot = interpolate(w, [0, 0.3, 0.6, 1], [0, -12, 12, -8]);
            }
          } else {
            const bt = t - (T_COINS + 0.07 * n); // staggered tastyBounce
            if (bt <= 0) {
              sc = 0.2; op = 0;
            } else if (bt < 0.5) {
              const p = bt / 0.5;
              sc = interpolate(p, [0, 0.5, 0.7, 0.85, 1], [0.2, 1.15, 0.92, 1.05, 1]);
              op = interpolate(p, [0, 0.4], [0, 1], { extrapolateRight: "clamp" });
            } else {
              const u = (bt - 0.5) % 0.7; // tastyWobble loop
              rot = interpolate(u, [0, 0.35, 0.7], [-10, 10, -10]);
            }
          }
          return (
            <span key={n} style={{ display: "inline-block", transform: `rotate(${L_ROT[n]}deg) translateY(${L_DY[n] * s}px)` }}>
              <span style={{ display: "inline-block", transform: `scale(${sc}) rotate(${rot}deg)`, opacity: op }}>{ch}</span>
            </span>
          );
        })}
      </span>
    </div>
  );
};

export const TastyFrog: React.FC<{ pops: TastyPop[]; chart: Rect; dw: number; dh: number }> = ({ pops, chart, dw, dh }) => {
  const { fps } = useVideoConfig();
  const f = (ms: number) => Math.round((ms / 1000) * fps); // ms → frames
  return (
    <>
      {pops.map((p, i) => {
        const s = p.scale ?? 1.5;
        return (
          <React.Fragment key={i}>
            <TastyEat startFrame={p.startFrame} s={s} chart={chart} dw={dw} dh={dh} />
            <TastyText startFrame={p.startFrame} s={s} chart={chart} />
            {/* same sounds as the live site (volumes ~65% lower than full) */}
            <Sequence from={p.startFrame}>
              <Audio src={staticFile(SND_TASTY)} volume={0.23} />
            </Sequence>
            <Sequence from={p.startFrame + f(80)}>
              <Audio src={staticFile(SND_CHACHING)} volume={0.16} />
            </Sequence>
            {[80, 160, 240].map((ms, j) => (
              <Sequence key={j} from={p.startFrame + f(ms)}>
                <Audio src={staticFile(SND_COINS)} volume={0.18} />
              </Sequence>
            ))}
            <Sequence from={p.startFrame + f(950)}>
              <Audio src={staticFile(SND_CHOMP)} volume={0.28} />
            </Sequence>
          </React.Fragment>
        );
      })}
    </>
  );
};
