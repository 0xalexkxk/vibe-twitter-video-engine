export interface PolymarketTeamConfig {
  name: string;
  shortName: string;
  // staticFile path under public/, e.g. "polymarket-match/spain-flag.png"
  flag: string;
}

export interface PolymarketAnchorPoint {
  // Series position, 0..80. The scroll window shows `scroll.windowSpan`
  // units at a time and the live tick moves startX → endX over the clip.
  x: number;
  // Probability percent at that position, 0..100.
  y: number;
}

export interface PolymarketOutcomeConfig {
  label: string;
  shortLabel?: string;
  // Where the line starts (pre-pump) and ends (settled). `percent` must
  // equal the y of the last anchor; the biggest `percent` marks the
  // "winner" whose slope drives the trade-feed intensity.
  startPercent: number;
  percent: number;
  color: string;
  // The line's trend shape. Rules of thumb (see PLAYBOOK.md):
  // - flat history from x=0 to the pump start (~x 63-64)
  // - pump legs in waves: each leg up is followed by a small pullback
  // - final anchor at x=80 with y = `percent` exactly
  // - keep everything settled after x≈75.5 (noise dies 75.5→77.5)
  anchors: PolymarketAnchorPoint[];
}

export interface PolymarketMatchConfig {
  breadcrumb: string;
  title: string;
  home: PolymarketTeamConfig;
  away: PolymarketTeamConfig;
  score: {
    home: number | string;
    away: number | string;
  };
  // "1H - 29" → the trailing number ticks +1 with a rolling digit ~1s
  // before the end of the clip. A clock without a trailing number renders
  // statically.
  clock: string;
  volume: string;
  tabs: {
    active: string;
    inactive: string;
  };
  timeLabel: string;
  ranges: string[];
  // ORDER MATTERS for the story, not for the mechanics: every outcome
  // draws its own `anchors`. Convention: put the pumping outcome first.
  outcomes: PolymarketOutcomeConfig[];
  assets: {
    logo: string;
  };
  // The stacked composition (chart on top, photo below).
  stacked: {
    // staticFile path under public/
    photo: string;
    // Rendered photo height = round(594 * imageHeight / imageWidth).
    // Keep 440 + 2 + photoHeight EVEN or the h264 render fails.
    photoHeight: number;
  };
  chart: {
    // Clip length in frames @ 30fps (180 = 6s, 390 = 13s).
    durationInFrames: number;
    // Live-chart scroll: the newest tick is always pinned at the right
    // edge and history slides left at a constant rate. The live position
    // advances linearly from `startX` to `endX` (series units, 0..80)
    // over the whole clip; `windowSpan` units of history are visible.
    // Pump start second = (pumpStartX - startX) / ((endX - startX) / durationInFrames) / 30.
    scroll: {
      startX: number;
      endX: number;
      windowSpan: number;
    };
  };
}
