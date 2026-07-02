export type PolymarketOutcomeLabel = "England" | "Draw" | "DR Congo" | string;

export interface PolymarketTeamConfig {
  name: string;
  shortName: string;
  flag: string;
}

export interface PolymarketOutcomeConfig {
  label: PolymarketOutcomeLabel;
  startPercent?: number;
  percent: number;
  color: string;
  shortLabel?: string;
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
  clock: string;
  volume: string;
  tabs: {
    active: string;
    inactive: string;
  };
  timeLabel: string;
  ranges: string[];
  outcomes: PolymarketOutcomeConfig[];
  assets: {
    logo: string;
  };
  chart: {
    extractedPathWidth: number;
    extractedPathHeight: number;
    // The story reveal: at each `frames[i]` the chart is drawn up to `xs[i]`
    // (in extracted-path units, 0..extractedPathWidth). Hold a value across two
    // nodes to pause on a moment (e.g. the balanced ~30% three-way), then
    // advance to sweep through the pump. `frames` must be ascending.
    reveal: {
      frames: number[];
      xs: number[];
    };
  };
}
