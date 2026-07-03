---
name: pump-story
description: Tune a pump video's story — pump timing ("pump at second 1"), window start ("from $500K"), removing dumps ("долго дампится", "too much dumping", "make it mesmerizing"), continuity ("not one straight candle"), duration, hold-then-rip pacing. Use whenever the user critiques WHEN/HOW the chart moves in an existing video.
---

# Tuning the pump story

The video's motion = **window** (which real candles) × **warp** (how playback
time is spent on them). Almost every story complaint is fixed by re-windowing;
only systemic pacing complaints are fixed by touching the warp.

## The warp (engine physics — read before touching anything)

`buildTimelapse` in `src/pumpfun-screen/timelapse.ts` does not play candles
evenly. Each step gets screen time by its **net directional move** over a
±`WARP_WIN` window:

- `WARP_FLOOR` (0.3) — minimum time any step gets (never freezes)
- `WARP_GAIN` (6.0) — extra time the steepest step earns
- `ACT_POW` (1.8) — contrast: >1 squashes slow grinds toward the floor,
  only real rips dwell
- `DOWN_DAMP` (0.12) — **directional**: dumps get 12% of the weight an equal
  pump would; retraces fast-forward, rips dwell. This is why videos feel
  "mesmerizing on pumps". Set to 1.0 for symmetric (old behavior).

`scripts/pumpfun/window.mjs` parses these constants **live from the source**,
so its storyboard always matches what will render. If you edit the constants,
window.mjs stays correct automatically.

## Solvers (window.mjs does this for you)

Landing "pump at second N" requires solving *against* the warp — the warp
dwells on the very pop you're featuring, pushing it later. Two modes, auto-picked:

- **SHIFT** (slice ≤ `--slots`): keeps candles raw, slides the window start so
  the breakout lands at `--pump-at` seconds post-warp.
- **BUCKET** (slice > `--slots`): true OHLC re-aggregation to `--slots` candles;
  solves how many slots the opening pop occupies. Wicks/dips survive
  aggregation, so it still looks organic.

The printed `lands at X.XXs` is honest: if the best achievable is 1.9s, it says
so — a longer runway physically can't land earlier without bucketing harder.

## Playbooks

**"Pump must hit in the first second (300%+)"**
`node scripts/pumpfun/window.mjs <t> --start=<base> --pump-at=1 --pop-x=3`
Check storyboard sec-1 shows ≥3x. If not: raise `--pop-x` (more candles
compressed into the pop) or move `--start` closer to the breakout.

**"It dumps for too long at second N / close on the dump"**
A dump **chronologically adjacent to the featured pop cannot be warped away** —
`DOWN_DAMP` already fast-forwards it; if it still dominates, the window is
wrong, not the warp. Re-window:
1. `analyze` → find a **clean rip** (maxDD <13%) — feature that instead.
2. Or open at the local bottom: `--pure` trims the start to the lowest close,
   so the clip only goes up.
3. Or end earlier: `--end=idx:<peak of the featured leg>` — end ON the top,
   nothing after it to dump.

**"Everything ~flat then one option explodes" / "hold then rip"**
Choose `--start` at a consolidation (analyze's arc-table shows flats), the
breakout lands per `--pump-at`. The warp fast-forwards the flat automatically.

**"Continuous pump, not one straight candle"**
That's timelapse mode (window.mjs writes it). The opposite complaint ("I want
ONE candle ripping live") → god-candle config path (`configs/` + `npm run make`).

**"Make the clip 15s / 8s"**
`WINDOW_SEC` in `src/pumpfun-screen/engine.ts` — duration is derived
(`WINDOW_SEC × 60fps`), never hardcode frames. Storyboard tables adapt
automatically (window.mjs parses WINDOW_SEC too).

## Iterate cheap, render once

`--dry` prints the storyboard without writing active.json. Loop on flags until
the per-second table tells the story the user asked for, THEN write + render.
A render is ~2 min; a dry storyboard is ~1 s. Never binary-search by rendering.

## Editing the warp itself (rare)

Only for systemic complaints across all videos ("everything feels slow/jumpy"):
edit the constants in `timelapse.ts`, run `npm run lint`, re-render. Raising
`ACT_POW` → only the steepest moves get time. Raising `DOWN_DAMP` → dumps get
more screen time. Keep `WARP_FLOOR ≥ 0.2` or flat stretches strobe.
