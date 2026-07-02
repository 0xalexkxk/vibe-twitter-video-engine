import type { PolymarketMatchConfig } from "./types";

// AI-editable match config.
// Change teams, flags, score, clock, text, odds, and chart timing here.
// To change the exact chart shape, replace `extracted-chart-svg.json`.
export const POLYMARKET_MATCH_CONFIG: PolymarketMatchConfig = {
  breadcrumb: "Sports · World Cup",
  title: "Brazil - Japan",
  home: {
    name: "Brazil",
    shortName: "BRA",
    flag: "",
  },
  away: {
    name: "Japan",
    shortName: "JPN",
    flag: "",
  },
  score: {
    home: 1,
    away: 1,
  },
  clock: "2H - 89",
  volume: "$62.49M Vol.",
  tabs: {
    active: "Market",
    inactive: "Live stats",
  },
  timeLabel: "12:00 AM",
  ranges: ["1H", "6H", "1D", "1W", "1M", "ALL"],
  outcomes: [
    { label: "Draw", shortLabel: "Draw", startPercent: 32, percent: 100, color: "#7b8996" },
    { label: "Brazil", shortLabel: "Brazil", startPercent: 55, percent: 1, color: "#3db468" },
    { label: "Japan", shortLabel: "Japan", startPercent: 18, percent: 1, color: "#e43f4a" },
  ],
  assets: {
    logo: "polymarket-match/assets/Polymarket-d148a170.png",
  },
  chart: {
    extractedPathWidth: 684,
    extractedPathHeight: 124,
    // 6s @ 30fps = 180 frames. The chart opens with most history already
    // visible, then the visible edge rips through the pump around second 2.
    reveal: {
      frames: [0, 55, 70, 108, 136, 180],
      xs: [420, 430, 520, 684, 684, 684],
    },
  },
};
