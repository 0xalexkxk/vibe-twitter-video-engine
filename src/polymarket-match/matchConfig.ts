import type { PolymarketMatchConfig } from "./types";

// ⚙️ THE ONE FILE TO EDIT for a new video. Teams, flags, score, clock,
// odds, chart shape, photo, and timing all live here — the component
// reads everything from this config. Full recipe: PLAYBOOK.md next door.
export const POLYMARKET_MATCH_CONFIG: PolymarketMatchConfig = {
  breadcrumb: "Sports · World Cup",
  title: "Spain - Austria",
  home: {
    name: "Spain",
    shortName: "ESP",
    flag: "polymarket-match/spain-flag.png",
  },
  away: {
    name: "Austria",
    shortName: "AUT",
    flag: "polymarket-match/austria-flag.png",
  },
  score: {
    home: 1,
    away: 0,
  },
  // Ticks 29 → 30 with a rolling digit ~1s before the end.
  clock: "1H - 29",
  volume: "$62.49M Vol.",
  tabs: {
    active: "Market",
    inactive: "Live stats",
  },
  timeLabel: "12:00 AM",
  ranges: ["1H", "6H", "1D", "1W", "1M", "ALL"],
  // The ESP–AUT goal reaction: Spain 69→87, Draw 23→10, Austria 9→3.
  // Anchor rules: flat history to x≈63.9, pump in waves (leg up, small
  // pullback), settled by x≈75.5, last anchor x=80 with y = `percent`.
  outcomes: [
    {
      label: "Spain",
      shortLabel: "Spain",
      startPercent: 69,
      percent: 87,
      color: "#3db468",
      anchors: [
        { x: 0, y: 68 },
        { x: 40, y: 68.5 },
        { x: 55, y: 69 },
        { x: 63.9, y: 69.2 },
        { x: 64.8, y: 75 },
        { x: 65.6, y: 73 },
        { x: 67, y: 80 },
        { x: 67.8, y: 78 },
        { x: 69.2, y: 84 },
        { x: 70, y: 82.5 },
        { x: 71.4, y: 86.2 },
        { x: 72.2, y: 85.3 },
        { x: 73.4, y: 87 },
        { x: 80, y: 87 },
      ],
    },
    {
      label: "Draw",
      shortLabel: "Draw",
      startPercent: 23,
      percent: 10,
      color: "#7b8996",
      anchors: [
        { x: 0, y: 24 },
        { x: 40, y: 23.5 },
        { x: 55, y: 23 },
        { x: 63.9, y: 23 },
        { x: 64.8, y: 19.5 },
        { x: 65.6, y: 20.5 },
        { x: 67, y: 16 },
        { x: 67.8, y: 17 },
        { x: 69.2, y: 13 },
        { x: 70, y: 14 },
        { x: 71.4, y: 11 },
        { x: 72.2, y: 11.8 },
        { x: 73.4, y: 10 },
        { x: 80, y: 10 },
      ],
    },
    {
      label: "Austria",
      shortLabel: "Austria",
      startPercent: 9,
      percent: 3,
      color: "#e43f4a",
      anchors: [
        { x: 0, y: 9.5 },
        { x: 45, y: 9 },
        { x: 63.9, y: 9 },
        { x: 64.8, y: 7 },
        { x: 65.6, y: 7.6 },
        { x: 67, y: 5.8 },
        { x: 67.8, y: 6.3 },
        { x: 69.2, y: 4.5 },
        { x: 70, y: 5 },
        { x: 71.4, y: 3.5 },
        { x: 72.2, y: 3.9 },
        { x: 73.4, y: 3 },
        { x: 80, y: 3 },
      ],
    },
  ],
  assets: {
    logo: "polymarket-match/assets/Polymarket-d148a170.png",
  },
  stacked: {
    photo: "polymarket-match/bbc-goal.png",
    // 516×516 source → round(594 * 516/516) = 594
    photoHeight: 594,
  },
  chart: {
    // 6s @ 30fps.
    durationInFrames: 180,
    // Pump (x 63.9) hits at second (63.9 - 62.5) / (17.5/180) / 30 ≈ 0.5.
    scroll: {
      startX: 62.5,
      endX: 80,
      windowSpan: 28,
    },
  },
};
