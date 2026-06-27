import { loadFont } from "@remotion/google-fonts/Inter";

const { fontFamily, waitUntilDone } = loadFont("normal", {
  subsets: ["latin"],
  weights: ["400", "500", "600", "700"],
});

export const FONT_READY = waitUntilDone;
export const FONT = fontFamily;

export const P = {
  bg: "#000000",
  surface: "#1C1C1E",
  text: "#F5F5F7",
  textSecondary: "#A9A9B0",
  textDisabled: "#55565C",
  blue: "#0A84FF",
  chartGreen: "#34C759",
  chartBlue: "#5AC8FA",
  chartOrange: "#FF9F0A",
  chartPurple: "#BF5AF2",
  chartPink: "#FF6482",
  chartTeal: "#30D5C8",
  chartYellow: "#FFD93D",
  pillBorder: "#48484A",
  hairline: "#202024",
} as const;

export const W = 1080;
export const H = 1920;
export const FPS = 60;
