export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface RawTrade {
  t: number;
  kind: "buy" | "sell";
  usd: number;
  trader: string;
}

export interface PriceTick {
  t: number;
  price: number; // token price in USD
  usd: number;
  kind: "buy" | "sell";
}

export interface PumpWindow {
  startT: number;
  endT: number;
  basePrice: number;
  peakPrice: number;
}

export interface ChartData {
  token: {
    name: string;
    symbol: string;
    avatar: string | null;
    mcapPerPrice: number;
  };
  pool: {
    liquidityUsd: number;
    reserveBase: number | null;
    reserveQuote: number | null;
  };
  candles: Candle[];
  ticks: PriceTick[];
  pumpWindow: PumpWindow;
  fetchedAt: string;
  source: string;
  /** "timelapse" plays the whole candle series progressively (a fast-forward of
   *  the chart building itself); undefined/"live" uses the single-god-candle
   *  real-time engine. */
  mode?: "live" | "timelapse";
  /** Timelapse only. When false, the playback warp is disabled and the live edge
   *  scrolls at a CONSTANT candles-per-second (even pace, no fast-forwarding flat
   *  stretches / dwelling on pumps). Undefined/true keeps the default directional
   *  warp. Set false for a calm, un-accelerated 1-minute-candle replay. */
  warp?: boolean;
}

/** A candle positioned in the viewport. x is in candle-units from the right edge
 *  (0 = right edge, increasing leftwards), so the chart can scroll sub-candle. */
export interface ViewCandle {
  o: number;
  h: number;
  l: number;
  c: number;
  x: number;
  forming: boolean;
}

export interface TapeRow {
  key: string;
  kind: "buy" | "sell";
  usd: number;
  mcap: number;
  trader: string;
  ageSec: number;
}

/** The green diamond entry marker on its vertical dotted line. */
export interface EntryMarker {
  mcap: number; // y position (the entry mcap)
  vx: number; // x in candle-units from the right edge
}

export interface FrameView {
  mcap: number;
  multiple: number; // current mcap / entry, green counter
  peakMultiple: number; // DYNAMIC — ticks up as new highs print
  holders: number;
  scaleMin: number;
  scaleMax: number;
  ladder: number[];
  candles: ViewCandle[];
  viewCount: number;
  liveMcap: number;
  liveUp: boolean;
  liveX: number | null;
  entry: EntryMarker | null;
  tfLabel: string;
  axisTimes: { label: string; vx: number }[];
  tape: TapeRow[];
  mcapPulse: number; // 0..1, spikes to 1 when a new real trade prints, decays
  peakPulse: number; // 0..1, spikes to 1 when a new all-time-high prints, decays
  /** 0..1 envelope of how HARD the price is ripping UP right now (upward-velocity
   *  based, normalized to the clip's hardest surge). Drives the frog mascot's
   *  dance: it bounces energetically at the beat of the pump and goes still when
   *  the price is flat or dumping (beat → 0). Not cumulative — it tracks momentum. */
  frogBeat: number;
  /** 0..1 luminance pulse on the fixation anchor, synced to the 0.1 Hz breath
   *  (entrainment). Optional — only the timelapse mode drives it. */
  breathGlow?: number;
}

export interface EngineConfig {
  totalFrames: number;
  fps: number;
  /** Desktop perp charts don't auto-zoom/pan — a stable framing matches the
   *  real Vibe chart. When true, the camera holds zoom=1, pan=0 throughout. */
  stableCamera?: boolean;
  /** Override the resting candle count (default 72). Desktop wants a fuller,
   *  wider view that hugs the right edge; the pump.fun mobile skin runs tight
   *  (god candle plus a few context candles). */
  baseView?: number;
  /** Vertical padding around the visible candles as a fraction of their range
   *  (default 0.14). Smaller = the god candle fills more of the frame. */
  yPad?: number;
}
