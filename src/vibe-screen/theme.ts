/**
 * Vibe perp-DEX palette + type, matched to the vibe-ui-v2 reference.
 * Up candles are blue, down candles are pink (Vibe's signature look).
 * One typeface (Inter) for everything; numbers use tabular figures.
 */
import { staticFile } from "remotion";

// ── Open Sauce Two — the real Vibe app font (scraped from vibe-ui-v2). The
// .woff2 files in public/fonts are the exact ones the live app serves. We
// inject @font-face once and gate render on the faces being loaded. ─────────
const FONT_FAMILY = "Open Sauce Two";
const WEIGHTS = [400, 500, 600, 700] as const;

let injected = false;
function ensureFontFace() {
  if (injected || typeof document === "undefined") return;
  injected = true;
  const css = WEIGHTS.map(
    (w) =>
      `@font-face{font-family:'${FONT_FAMILY}';font-style:normal;font-weight:${w};` +
      `font-display:block;src:url('${staticFile(`fonts/open-sauce-two-${w}.woff2`)}') format('woff2');}`,
  ).join("\n");
  const style = document.createElement("style");
  style.setAttribute("data-font", "open-sauce-two");
  style.textContent = css;
  document.head.appendChild(style);
}
ensureFontFace();

export const FONT_READY = async (): Promise<void> => {
  if (typeof document === "undefined") return;
  ensureFontFace();
  await Promise.all(
    WEIGHTS.map((w) => document.fonts.load(`${w} 16px '${FONT_FAMILY}'`)),
  ).catch(() => undefined);
  await (document.fonts.ready as unknown as Promise<unknown>).catch(() => undefined);
};

const fontFamily = `'${FONT_FAMILY}', sans-serif`;

/** Scraped live from vibe-ui-v2.vercel.app (computed styles), so these are the
 *  app's real tokens — not eyeballed from a screenshot. */
export const C = {
  bg: "#060A1A", // app background  rgb(6,10,26)
  panel: "#0D1435", // header / panel fill  rgb(13,20,53)
  panel2: "#19203F", // raised panel / button track  rgb(25,32,63)
  panelLine: "#212A50", // hairlines / borders  rgb(33,42,80)
  blue: "#188AFD", // up candle / chart blue  rgb(24,138,253)
  blueBtn: "#185DFD", // button / accent blue  rgb(24,93,253)
  blueDim: "#15356f",
  pink: "#FB88FF", // down candle / sell accent  rgb(251,136,255)
  pinkDim: "#7d3a79",
  text: "#DBDCE1", // primary text  rgb(219,220,225)
  textMute: "#737196", // muted labels  rgb(115,113,150)
  textFaint: "#4A5068", // faint  rgb(74,80,104)
  green: "#188AFD", // alias: "up" uses blue in this skin
  red: "#FB88FF", // alias: "down" uses pink in this skin
} as const;

export const FONT_UI = fontFamily;
export const FONT_MONO = fontFamily;

/** 9:16 portrait video frame. The Vibe app fills it edge-to-edge — no browser
 *  chrome (no URL bar, no close button, no bottom nav). */
export const W = 1080;
export const H = 1920;
export const FPS = 60;
