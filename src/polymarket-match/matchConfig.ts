import type { PolymarketMatchConfig } from "./types";

// AI-editable match config.
// Change teams, flags, score, clock, text, odds, and chart timing here.
// To change the exact chart shape, replace `extracted-chart-svg.json`.
export const POLYMARKET_MATCH_CONFIG: PolymarketMatchConfig = {
  breadcrumb: "Sports · World Cup",
  title: "England – DR Congo",
  home: {
    name: "England",
    shortName: "ENG",
    flag: "polymarket-match/assets/England-e2253960.png",
  },
  away: {
    name: "DR Congo",
    shortName: "CDR",
    flag: "polymarket-match/assets/DR-Congo-64b30b1e.png",
  },
  score: {
    home: 2,
    away: 1,
  },
  clock: "2H - 90",
  volume: "$38.30M Vol.",
  tabs: {
    active: "Market",
    inactive: "Live stats",
  },
  timeLabel: "8:00 PM",
  ranges: ["1H", "6H", "1D", "1W", "1M", "ALL"],
  outcomes: [
    { label: "Draw", startPercent: 25, percent: 0, color: "#7a8493" },
    { label: "England", startPercent: 30, percent: 100, color: "#e11d2e" },
    { label: "DR Congo", startPercent: 45, percent: 0, color: "#1f7ae8" },
  ],
  assets: {
    logo: "polymarket-match/assets/Polymarket-d148a170.png",
  },
  chart: {
    extractedPathWidth: 684,
    extractedPathHeight: 124,
    // 12s @ 30fps = 360 frames. Everything is already on screen at frame 0 —
    // no intro draw-on or panel fade-in. Story beats (xs are extracted-path units):
    //  0–120   HOLD on the balanced ~30% three-way (x≈384: Eng 33 / Draw 36 / DRC 31)
    //  120–160 quick sweep through the pre-pump swing
    //  160–220 THE PUMP — England rips to 100%, Draw/DR Congo collapse to 0%
    //  220–265 flat tops extend to the right edge
    //  265–360 hold, endpoint dots pulse
    reveal: {
      frames: [0, 120, 160, 220, 265, 360],
      xs: [384, 398, 505, 575, 684, 684],
    },
  },
};
