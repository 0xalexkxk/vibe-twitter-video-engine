---
name: pump-video
description: Make a pump video from a DEX link/pool/ticker end-to-end (fetch → analyze → window → render → verify) in ~1 minute. Use when the user drops a dexscreener/GeckoTerminal link or ticker and wants a video ("make a vid with this token", "сделай видео с этим токеном", "make a pump video", "памп видео"). Covers Solana, BSC, and any GeckoTerminal network.
---

# Pump video from a link — the 4-command pipeline

One token → one 12s 1080×1920 pump clip in the black pump.fun/Axiom UI (`PumpFunScreen`).
Everything below runs from the repo root: `vibe-twitter-video-engine/`.

## The pipeline (run these, in order)

```powershell
# 1. FETCH — real candles + avatar. Accepts pool address, mint, or symbol.
#    Auto-detects BSC for 0x… addresses; --net=eth etc. for other chains.
npm run fetch <pool-or-mint-or-symbol>

# 2. ANALYZE — the chart story in one screen. NEVER skip this.
node scripts/pumpfun/analyze.mjs <ticker> --at=500k
#    → arc (launch/min/peak/settle), giga pump idx, sharpest pops,
#      CLEAN rips (low-drawdown = no dumps to hide), level crossings.

# 3. WINDOW — slice the story + solve pump timing, writes active.json.
node scripts/pumpfun/window.mjs <ticker> --start=<…> --end=peak --pump-at=1
#    → prints a post-warp per-second STORYBOARD. Read it before rendering:
#      it is exactly what the video will do, second by second.

# 4. RENDER (PowerShell) — named output in out/.
$env:MAKE_COMPOSITION="PumpFunScreen"; $env:MAKE_LANG="en"; node scripts/render.mjs
```

Then verify with 2–3 stills (see the `pump-render` skill): 1s, mid, end.

## Mapping user asks → window.mjs flags

| User says | Flags |
|---|---|
| "pump in the first second" | `--pump-at=1` (add `--pop-x=3` for a violent 3x pop) |
| "start from $500K mcap" | `--start=500k` |
| "show the giga pump" | `--start=idx:<giga start from analyze> --end=peak` |
| "no dumps / mesmerizing / only up" | use a **clean rip** from analyze: `--start=idx:A --end=idx:B`, add `--pure` |
| "continuous, with pullbacks, not one candle" | default timelapse mode already does this |
| "end at the top" | `--end=peak` (default) |
| "longer/shorter clip" | change `WINDOW_SEC` in `src/pumpfun-screen/engine.ts` (12 = 12s) |

## Critical knowledge (why steps exist)

- **fetch's "pump run-up" number lies for old pumps.** It measures the recent
  ~300 trades only. A token that did 2800x hours ago can show "1.1x". The real
  story is in the candles — that's what ANALYZE reads. Never judge a token by
  the fetch summary.
- **active.json is the single source.** `window.mjs` writes it with
  `mode:"timelapse"`; `PumpFunScreen` picks it up with zero code edits.
- **The storyboard table is the contract.** If sec-1 shows 3.5x and sec-12
  shows 60x, that's the video. Don't render to "see how it looks" — fix the
  window until the table reads right, then render once.
- **Multiples are relative to the window's first candle open** (header
  multiple, Peak badge). Choosing `--start` sets the whole multiple story.
- After rendering, `out/<TICKER>-en-<timestamp>.mp4` is the deliverable.

## When timelapse is the wrong tool

If the user wants the **single god-candle live-tick look** (one candle forming
tick-by-tick in real time, header counting up) — that's the config path:
`configs/<name>.json` + `npm run make <name> en`. See `remotion.md` §CORE
PRINCIPLE. Timelapse = many candles fast-forwarded; god-candle = one candle
live. "Continuous pump with dips" → timelapse. "Watch it rip live" → config.
