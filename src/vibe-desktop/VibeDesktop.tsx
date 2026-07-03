import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { buildTimeline, playbackWindow } from "../pumpfun-screen/engine";
import type { ChartData } from "../pumpfun-screen/types";
import rawData from "../pumpfun-screen/data/active.json";
import { C, FONT_READY, FONT_UI, FPS } from "../vibe-screen/theme";
import { VibeChart } from "../vibe-screen/VibeChart";
import { DesktopNukeModal, type NukeModalData } from "./DesktopNukeModal";
import { DesktopPositions, type PositionData } from "./DesktopPositions";
import { DesktopTopBar } from "./DesktopTopBar";
import { TastyFrog, type TastyPop } from "./TastyFrog";
import { DesktopTradePanel } from "./DesktopTradePanel";
import { FrogHealth } from "./FrogHealth";
import { TokenMarquee } from "./TokenMarquee";

const data = rawData as ChartData;
export const { DURATION } = playbackWindow(data, FPS);

// Open position config (hero of the Positions panel). Live Last Price + PnL are
// derived from the engine price; entry/size/liq are computed once at clip start.
// GTAVI: 20x long, $459.30 margin, entered at ~$198K mcap — the chart rips to
// ~$700K then bounces to ~$675K where he nukes, so the 20x prints a huge gain.
const POS = { side: "long" as const, leverage: 20, marginUsd: 459.3 };
// Positions-panel interior box (covers the live "Connect wallet to view
// positions" empty state). Width kept clear of the right "Connect wallet" card.
const POS_BOX = { left: 14, top: 748, width: 1641, height: 290 };

// "Nuke position" confirmation modal — opens partway through the clip, as if
// the row's nuke icon was clicked. EDIT HERE to re-skin: prices, P&L and
// leverage are pulled from the live position state below so they stay in sync
// with the row; only the impact %, fee, timing and on/off live here.
const NUKE = {
  enabled: true,
  openAtFraction: 0.9, // opens at the ~675K bounce-back (after the tasty pop)
  priceImpactPct: 0.2,
  feeUsd: 0.0041,
};

// "Tasty animation" — the Chepe frog pops up on the chart (cookie-button easter
// egg from the live site). Drop entries into `pops` to make frogs appear at a
// given frame / spot / tilt; each plays its full ~2.3s bounce-wobble-out then
// vanishes. Meant to be sprinkled in on cue — add/remove pops freely.
// "Tasty animation" — frog eats coins (ported 1:1 from the live frontend). It
// auto-positions at the chart's bottom-right and clips to the chart rect. Add
// pops with a start frame (and optional scale) to sprinkle it in on cue.
const TASTY: { enabled: boolean; pops: TastyPop[] } = {
  enabled: true,
  // pops just after the pump peaks and the big profit is on screen (~64% in)
  pops: [{ startFrame: Math.round(DURATION * 0.64), scale: 1.5 }],
};

// Dynamic "punch-in" zooms (like a screen recording). Each ramps in, holds, and
// ramps back to the full chart over `dur` seconds. `ox`/`oy` = focal point as a
// fraction of the frame. Two quick ones: one on the rising chart, one on the
// growing PnL in the positions row.
type Zoom = { atSec: number; dur: number; scale: number; ox: number; oy: number };
const ZOOMS: Zoom[] = [
  { atSec: 0.0, dur: 2.2, scale: 1.5, ox: 0.6, oy: 0.77 }, // position (chart still flat)
  { atSec: 6.0, dur: 1.8, scale: 1.45, ox: 0.6, oy: 0.4 }, // chart pumping
  { atSec: 9.8, dur: 1.8, scale: 1.55, ox: 0.6, oy: 0.77 }, // PnL growing
];

function zoomAt(frame: number, fps: number): { s: number; ox: number; oy: number } {
  for (const z of ZOOMS) {
    const t = frame / fps - z.atSec;
    if (t < 0 || t > z.dur) continue;
    const ramp = 0.45;
    const hold = z.dur - ramp * 2;
    const p =
      t < ramp
        ? interpolate(t, [0, ramp], [0, 1], { easing: Easing.inOut(Easing.cubic) })
        : t < ramp + hold
          ? 1
          : interpolate(t, [ramp + hold, z.dur], [1, 0], { easing: Easing.inOut(Easing.cubic) });
    return { s: 1 + (z.scale - 1) * p, ox: z.ox, oy: z.oy };
  }
  return { s: 1, ox: 0.5, oy: 0.5 };
}

// Native source size of the JUP reference (1:1 coordinate mapping with the
// manifest, so every asset box maps directly with no scaling math).
export const DW = 2048;
export const DH = 1072;

// Baseplate = the LIVE Vibe desktop app captured at 2048×1073 (retina 2x),
// so the chrome carries the real font, colors, header stats, and layout.
const REF = "vibe-desktop/live-baseplate@2x.png";

// The token's profile picture — single source of truth so it matches the token
// shown in the chrome. Currently the JOTCHUA puppy (cropped retina from the
// baseplate header so the Positions-row icon is identical to the header token).
// To re-skin for a new token: drop the new picture here and it flows to the
// Positions row (and overlay it on the header slot to land on "both").
const TOKEN_AVATAR = "vibe-desktop/gtavi.jpeg";

// Live chart = the full real chart canvas box [73,212,1466,456] — we cover it
// entirely (navy bg + candles + our own right price axis), so no baked black
// strip or stale price tag shows through.
const PLOT = { left: 73, top: 214, width: 1544, height: 452 };
const CHART_AXIS_W = 132; // right price-axis gutter (covers the baked axis strip to ~x1612)

// Market-cap formatter — big values as K/M (dexscreener-style), tiny as a price.
export const fmtMcap = (v: number) =>
  v >= 1e6
    ? `${(v / 1e6).toFixed(2)}M`
    : v >= 1e3
      ? `${(v / 1e3).toFixed(1)}K`
      : v < 1
        ? v.toFixed(6)
        : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const VibeDesktop: React.FC = () => {
  const frame = useCurrentFrame();
  const [handle] = React.useState(() => delayRender("inter-font"));
  React.useEffect(() => {
    FONT_READY().then(() => continueRender(handle));
  }, [handle]);

  const timeline = useMemo(
    () => buildTimeline(data, { totalFrames: DURATION, fps: FPS, stableCamera: true, baseView: 95 }),
    [],
  );
  const view = timeline[Math.min(frame, timeline.length - 1)];

  // Live position: entry/size/liq fixed at clip start; last/PnL track the price.
  // Use the HELD mcap (view.mcap) — the engine samples/holds it every 0.4s so
  // the header price + PnL tick like a real tape (slow), instead of the raw
  // per-frame liveMcap which slides every frame and reads as "too fast".
  const entry = timeline[0].mcap;
  const last = view.mcap;
  // Direction over ~0.6s of held samples so the colour/chevron don't flicker.
  const lookback = timeline[Math.max(0, frame - 36)].mcap;
  const dirUp = last >= lookback;
  // Size off the real token PRICE (mcap / mcapPerPrice) so the token count reads
  // like a real perp (millions of tokens), while open/last/liq stay in mcap.
  const mcapPerPrice = data.token.mcapPerPrice;
  const entryPrice = entry / mcapPerPrice;
  const sizeTokens = (POS.marginUsd * POS.leverage) / entryPrice;
  const liqPrice =
    POS.side === "long"
      ? entry * (1 - 0.95 / POS.leverage)
      : entry * (1 + 0.95 / POS.leverage);
  const dir = POS.side === "long" ? 1 : -1;
  const pnlUsd = ((last - entry) / mcapPerPrice) * sizeTokens * dir;
  const pnlPct = (pnlUsd / POS.marginUsd) * 100;
  const pos: PositionData = {
    pair: `${data.token.symbol}/USDC`,
    coinIcon: TOKEN_AVATAR,
    side: POS.side,
    leverage: POS.leverage,
    sizeTokens,
    sizeUsd: sizeTokens * (last / mcapPerPrice),
    marginUsd: POS.marginUsd,
    openPrice: entry,
    lastPrice: last,
    liqPrice,
    pnlUsd,
    pnlPct,
  };

  // Nuke-modal content — same numbers as the open position so the dialog is
  // consistent with the row behind it.
  const nukeData: NukeModalData = {
    symbol: data.token.symbol,
    avatar: TOKEN_AVATAR,
    openPrice: entry,
    currentPrice: last,
    pnlUsd,
    priceImpactPct: NUKE.priceImpactPct,
    leverage: POS.leverage,
    feeUsd: NUKE.feeUsd,
  };
  const nukeOpenFrame = Math.round(DURATION * NUKE.openAtFraction);
  const zoom = zoomAt(frame, FPS);

  return (
    <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
      {/* Soundtrack — starts at 0:35 of the track and plays to the end of the
          clip (the tasty SFX sit quietly under it). */}
      <Audio src={staticFile("vibe-desktop/murder.mp3")} startFrom={Math.round(35 * FPS)} volume={0.56} />

      {/* Dynamic punch-in zoom — scales the whole scene around a focal point for
          a couple of short beats, then back to the full chart (see ZOOMS). */}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom.s})`, transformOrigin: `${zoom.ox * 100}% ${zoom.oy * 100}%` }}>
      {/* Full reference screenshot as the base plate — perfect chrome, axis,
          header, panels. Only the chart candles are replaced below. */}
      <Img src={staticFile(REF)} style={{ position: "absolute", left: 0, top: 0, width: DW, height: 1073 }} />

      {/* Live chart over the real candle area: paint the app bg to cover the
          baked candles, then render our engine-driven candles + volume with a
          faint grid (matches the live chart's look). */}
      <div style={{ position: "absolute", ...PLOT, overflow: "hidden", background: C.bg }}>
        <VibeChart
          view={view}
          width={PLOT.width}
          height={PLOT.height}
          pairLabel=""
          tfLabel=""
          showLabel={false}
          showGrid
          showLiveLine
          volFrac={0.18}
          topInset={6}
          axisW={CHART_AXIS_W}
        />
      </div>

      {/* Live header price — covers the baked price (slot scraped at
          x359,y130,w96,h27). It sits on the market-header card, whose bg is
          #19203F (C.panel2), so the cover blends seamlessly (NOT the app bg,
          which read as a black box). Pink + chevrons-down when falling, blue +
          chevrons-up when rising — the real site's double-chevron, not a
          triangle. */}
      <div
        style={{
          position: "absolute",
          left: 357,
          top: 125,
          width: 150,
          height: 36,
          background: C.panel2,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <span
          style={{
            color: dirUp ? C.blue : C.pink,
            fontFamily: FONT_UI,
            fontSize: 20,
            fontWeight: 700,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          ${fmtMcap(last)}
        </span>
        <svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke={dirUp ? C.blue : C.pink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
          {dirUp ? (
            <>
              <path d="m17 11-5-5-5 5" />
              <path d="m17 18-5-5-5 5" />
            </>
          ) : (
            <>
              <path d="m7 6 5 5 5-5" />
              <path d="m7 13 5 5 5-5" />
            </>
          )}
        </svg>
      </div>

      {/* GTAVI header branding — covers the baked JOTCHUA avatar/name/sub on the
          market-header card (card bg #19203F). The baked "20x" badge + chain
          icons stay (they're correct). */}
      <Img src={staticFile(TOKEN_AVATAR)} style={{ position: "absolute", left: 88, top: 122, width: 46, height: 46, borderRadius: 23, objectFit: "cover" }} />
      <div style={{ position: "absolute", left: 140, top: 123, width: 78, height: 21, background: C.panel2 }} />
      <span style={{ position: "absolute", left: 141, top: 124, color: "#fff", fontFamily: FONT_UI, fontSize: 21, fontWeight: 700, lineHeight: 1 }}>GTAVI</span>
      <div style={{ position: "absolute", left: 140, top: 148, width: 172, height: 20, background: C.panel2 }} />
      <span style={{ position: "absolute", left: 141, top: 150, color: C.textMute, fontFamily: FONT_UI, fontSize: 14, fontWeight: 500, lineHeight: 1, whiteSpace: "nowrap" }}>Grand Theft Auto VI</span>

      {/* TradingView attribution logo — drawn as a clean WHITE mark (no
          background) at the chart's bottom-left corner, matching the live site
          (scraped: chart bottom-left ≈ x73,y668; logo ≈ 42×27 just inside it).
          The old PNG asset had a baked checkerboard/sticker background. */}
      <svg
        viewBox="0 0 37 24"
        width={42}
        height={27}
        fill="#FFFFFF"
        style={{ position: "absolute", left: 76, top: 636 }}
      >
        <path d="M14 22H7V11H0V4h14z" />
        <circle cx="22" cy="7" r="4" />
        <path d="M28.5 22h-7L30 4h7z" />
      </svg>

      {/* Token ticker strip scrolling left at the real ~30px/s. */}
      <TokenMarquee />

      {/* Idle-animated frog mascot + health-bar glow (top-left). */}
      <FrogHealth />

      {/* Live open position over the (otherwise empty) positions panel. */}
      <DesktopPositions box={POS_BOX} pos={pos} />

      {/* Re-space the Positions / History tabs: the baked screenshot has them
          packed tight (Positions ends ~x138, History starts ~x164), leaving no
          room for the count badge. Cover the baked "History" (bg #0B1435) and
          redraw it ~20px further right so the two tabs read as clearly
          separate. */}
      <div style={{ position: "absolute", left: 160, top: 709, width: 64, height: 23, background: "#0B1435" }} />
      <span style={{ position: "absolute", left: 184, top: 711, fontFamily: FONT_UI, fontSize: 16, fontWeight: 500, lineHeight: "16px", color: C.textMute }}>History</span>

      {/* "1" badge centered in the (now wider) gap between "Positions" (ends
          ~x138) and the redrawn "History" (starts ~x184). */}
      <div style={{ position: "absolute", left: 154, top: 713, width: 15, height: 15, borderRadius: 4, background: C.blueBtn, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: "#fff", fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, lineHeight: 1 }}>1</span>
      </div>

      {/* Connected trading panel — covers the baked "Connect wallet" card on the
          right so the whole screen reads as a connected, funded wallet. */}
      <DesktopTradePanel
        box={{ left: 1683, top: 384, width: 351 }}
        symbol={data.token.symbol}
        avatar={TOKEN_AVATAR}
        price={last}
        balance={POS.marginUsd}
        pnlUsd={pnlUsd}
      />

      {/* Leverage → x20 (covers the baked x10 slider) so it matches the open
          20x position: red label + gradient track maxed to the right. */}
      <div style={{ position: "absolute", left: 1680, top: 265, width: 355, height: 46, borderRadius: 12, background: C.panelLine, display: "flex", alignItems: "center", paddingLeft: 15, paddingRight: 16, gap: 13, fontFamily: FONT_UI }}>
        <span style={{ color: "#F0334A", fontSize: 18, fontWeight: 800 }}>x20</span>
        <div style={{ flex: 1, position: "relative", height: 16, display: "flex", alignItems: "center" }}>
          <div style={{ position: "absolute", left: 0, right: 0, height: 6, borderRadius: 3, background: "linear-gradient(90deg, #188AFD 0%, #FB88FF 55%, #F0334A 100%)" }} />
          <div style={{ position: "absolute", right: 0, width: 16, height: 16, borderRadius: 8, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.4)" }} />
        </div>
      </div>

      {/* Connected top-bar cluster — Deposit + wallet chip + tools + profile,
          covering the baked disconnected "Connect" cluster. */}
      <DesktopTopBar />

      {/* "Tasty" frog pops (cookie-button easter egg). Live z-9998 full-screen
          overlay, so it sits above everything (incl. the top bar). */}
      {TASTY.enabled && (
        <TastyFrog
          pops={TASTY.pops}
          chart={{ l: PLOT.left, t: PLOT.top, r: PLOT.left + PLOT.width, b: PLOT.top + PLOT.height }}
          dw={DW}
          dh={DH}
        />
      )}

      {/* "Nuke position" confirmation dialog — opens partway through (topmost,
          over the whole screen incl. the top bar), as if the nuke icon was
          clicked. Driven by the editable NUKE config + the live position. */}
      {NUKE.enabled && <DesktopNukeModal data={nukeData} openFrame={nukeOpenFrame} />}
      </div>
    </AbsoluteFill>
  );
};

export const vibeDesktopMeta = {
  id: "VibeDesktop",
  component: VibeDesktop,
  durationInFrames: DURATION,
  fps: FPS,
  width: DW,
  height: DH,
};
