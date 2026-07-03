import type { PredictionData } from "./types";
import { P } from "./theme";

export const CHART_WINDOW = 200;
export const SCROLL_SPEED = 2;
const PREROLL = CHART_WINDOW;
const VIDEO_FRAMES = 600;
const TOTAL = PREROLL + VIDEO_FRAMES * SCROLL_SPEED;

function hash(i: number, seed: number): number {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function hashRange(i: number, seed: number, lo: number, hi: number): number {
  return lo + hash(i, seed) * (hi - lo);
}

interface SeriesConfig {
  base: number;
  target: number;
  floor: number;
  ceiling: number;
  seed: number;
  tradeRate: number;
  burstChance: number;
}

function generateTimeline(): { t: number; values: number[] }[] {
  const configs: SeriesConfig[] = [
    // July 17 — THE PUMP: ~20 → ~90. Quiet pre-roll, explosive breakout
    { base: 16, target: 98, floor: 12, ceiling: 99, seed: 1, tradeRate: 8, burstChance: 0.08 },
    // July 1 — fades hard: 30 → 4
    { base: 30, target: 4, floor: 2, ceiling: 35, seed: 2, tradeRate: 28, burstChance: 0.18 },
    // June 30 — fades: 25 → 3
    { base: 25, target: 3, floor: 1, ceiling: 30, seed: 3, tradeRate: 22, burstChance: 0.12 },
    // June 29 — fades: 18 → 2
    { base: 18, target: 2, floor: 1, ceiling: 22, seed: 4, tradeRate: 16, burstChance: 0.08 },
    // June 26 — fades: 7 → 1
    { base: 7, target: 1, floor: 0.5, ceiling: 10, seed: 5, tradeRate: 8, burstChance: 0.04 },
  ];

  const seriesCount = configs.length;
  const rawLevels = configs.map((c) => c.base);
  const smoothed = configs.map((c) => c.base);

  // Pre-generate trade schedules
  const tradeSchedules: { frame: number; steps: number }[][] = [];
  for (let s = 0; s < seriesCount; s++) {
    const c = configs[s];
    const trades: { frame: number; steps: number }[] = [];
    let nextTrade = Math.floor(hashRange(0, c.seed * 100, 5, 25));

    for (let i = 0; i < TOTAL; i++) {
      if (i === nextTrade) {
        const isBurst = hash(i, c.seed * 200) < c.burstChance;
        const steps = isBurst
          ? Math.floor(hashRange(i, c.seed * 300, 2, 4))
          : 1;
        trades.push({ frame: i, steps });

        const frac = i / TOTAL;
        let rateMultiplier = 1;
        if (s === 0 && frac > 0.16 && frac < 0.95) {
          rateMultiplier = 7.0;
        }
        const isQuiet = hash(i + 1, c.seed * 400) < 0.15;
        const gap = isQuiet
          ? Math.floor(hashRange(i, c.seed * 500, 35, 80))
          : Math.floor(
              hashRange(
                i,
                c.seed * 600,
                5,
                Math.max(6, 110 / (c.tradeRate * rateMultiplier)),
              ),
            );
        nextTrade = i + Math.max(3, gap);
      }
    }
    tradeSchedules.push(trades);
  }

  const pts: { t: number; values: number[] }[] = [];
  const tradeIdx = new Array(seriesCount).fill(0);
  const EMA_ALPHA = 0.09;

  for (let i = 0; i < TOTAL; i++) {
    const frac = i / (TOTAL - 1);

    for (let s = 0; s < seriesCount; s++) {
      const c = configs[s];
      const schedule = tradeSchedules[s];

      while (tradeIdx[s] < schedule.length && schedule[tradeIdx[s]].frame <= i) {
        const trade = schedule[tradeIdx[s]];

        // Target-seeking: how far are we from where we should be at this frac?
        const expectedNow = c.base + (c.target - c.base) * frac;
        const deviation = rawLevels[s] - expectedNow;

        // Bias toward the expected value — stronger when further away
        const correctionStrength = Math.min(0.9, 0.55 + Math.abs(deviation) * 0.03);
        const dirBias = deviation > 0
          ? 1 - correctionStrength  // too high → more likely to go down
          : correctionStrength;     // too low → more likely to go up

        for (let step = 0; step < trade.steps; step++) {
          const r = hash(i * 100 + step, c.seed * 700 + step);
          const dir = r < dirBias ? 1 : -1;
          rawLevels[s] = Math.max(c.floor, Math.min(c.ceiling, rawLevels[s] + dir));
        }
        tradeIdx[s]++;
      }

      smoothed[s] = smoothed[s] + EMA_ALPHA * (rawLevels[s] - smoothed[s]);
    }

    pts.push({ t: i, values: [...smoothed] });
  }
  return pts;
}

export function formatProb(p: number): string {
  if (p >= 1) return Math.round(p).toString();
  return p.toFixed(1).replace(".", ",");
}

export const PREDICTION_DATA: PredictionData = {
  question: "Claude Fable 5 restored\nfor US customers by…?",
  endDate: "Jun 26, 2026",
  category: "Tech",
  volume: "$2,630,045",
  icon: "prediction/market-claude.png",
  outcomes: [
    {
      name: "July 17",
      probability: 20,
      color: P.chartOrange,
      image: "prediction/icon-claude.png",
    },
    {
      name: "July 1",
      probability: 30,
      color: P.chartBlue,
      image: "prediction/icon-claude.png",
    },
    {
      name: "June 30",
      probability: 25,
      color: P.chartTeal,
      image: "prediction/icon-claude.png",
    },
    {
      name: "June 29",
      probability: 18,
      color: P.chartPink,
      image: "prediction/icon-claude.png",
    },
    {
      name: "June 26",
      probability: 7,
      color: P.chartGreen,
      image: "prediction/icon-claude.png",
    },
  ],
  chart: generateTimeline(),
  selectedTf: "1H",
  totalOutcomes: 9,
};
