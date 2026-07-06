---
name: pump-video
description: Make a pump video from a DEX link/pool/ticker end-to-end. Use when the user drops a dexscreener/GeckoTerminal link or ticker and wants a video ("make a vid with this token", "сделай видео с этим токеном", "make a pump video", "памп видео"). Covers Solana, BSC, and any GeckoTerminal network.
---

# Pump video from a link — the default pipeline

One token → one 1080×1920 clip in the black pump.fun/Axiom UI (`PumpFunScreen`).
**The house style is a REAL-TIME god candle that pumps AND dumps** — it looks
like you hit RECORD on a live chart: one candle forming tick-by-tick, ripping,
pulling back, ripping to the all-time high. It is NOT a timelapse of many
candles scrolling by (that look was tried and rejected — "feels timelapsed").
Everything runs from the repo root: `vibe-twitter-video-engine/`.

## The pipeline

```powershell
# 1. FETCH — real candles + avatar. Pool address, mint, or symbol.
#    Auto-detects BSC for 0x… addresses; --net=eth etc. for other chains.
npm run fetch <pool-or-mint-or-symbol>

# 2. ANALYZE — understand the arc (launch/min/peak/settle, the ATH idx). NEVER skip.
node scripts/pumpfun/analyze.mjs <ticker> --at=500k

# 3. RENDER — DEFAULT is the real-time pump-and-dump god candle. ONE command,
#    NO flags: the engine picks the story itself and writes active.json (mode:live).
node scripts/pumpfun/pump.mjs <ticker>
#    → out/<TICKER>-en-<stamp>.mp4  +  out/verify/*-{s1,mid,end}.png
```

⚠️ Call the scripts with `node scripts/pumpfun/<x>.mjs …` **directly**, never
`npm run … -- <flags>` — PowerShell drops everything after `--`.

## What the default does automatically (`engine.ts`)

No flags needed — for a token that already pumped, `godPick` + `historicalGodLeg`
+ the `walkShape` anchors do all of this:

- **Bigger candle:** stylizes the whole run INTO the all-time high (leg foot →
  ATH high) as ONE big live candle, not a single 1-minute candle.
- **Pump AND dump:** the live price rips, pulls back, rips higher, pulls back,
  then rips to the ATH — dips on the way up, not a straight vertical bar.
- **Front-loaded:** the first pop lands by ~1s so it grabs attention immediately.
- **Opens green:** the first frame is always a green candle (never red).
- **Tick vs leg:** `godPick` compares the live tape against the historical leg
  and features whichever pump is BIGGER (a token consolidating at its ATH still
  shows its real run, not the recent chop).

To tune WHEN/HOW it moves (wave shape, timing, duration), see **pump-story**.

## Music (every post gets it)

`PumpFunScreen` plays `public/music/pump.mp3` at a quiet background level
(volume `0.45` ≈ −21 LUFS). The file must be **pre-mastered to the track's
DROP** so it hits from frame 0. To cut/replace it, see the **audio-clip-mastering**
skill: slice from the drop onset, two-pass `loudnorm` to −14 LUFS TP −2, length
= `WINDOW_SEC`. "Too loud/quiet" → change only the `volume` in `PumpFunScreen.tsx`.

## Verify from the ACTUAL mp4, not just stills

The pump-and-dump is a single candle whose body pulses — you must read MULTIPLE
timepoints to see the rips and dips. Extract frames straight from the delivered
mp4 and read them:

```powershell
ffmpeg -y -ss 2.5 -i out/<TICKER>-en-<stamp>.mp4 -frames:v 1 f.png   # repeat at 0, 4, 6, 9.9
```

Confirm: frame 0 is a green candle, the header mcap rips-and-dips (not flat), and
the last frame lands on the ATH. Also verify audio: `ffmpeg -i <mp4> -af ebur128 -f null -`.

## Critical knowledge

- **fetch's "pump run-up" number lies for old pumps** (recent ~300 trades only).
  A token that did 2800x hours ago can show "1.1x". The real story is in the
  candles — ANALYZE reads them. Never judge a token by the fetch summary.
- **active.json is the single source.** `pump.mjs` writes it (`mode:"live"`);
  `PumpFunScreen` picks it up with zero code edits.
- **Duration is `WINDOW_SEC`** in `engine.ts` (× 60fps). Change it there.
- **Blue Vibe UI:** add `--comp=VibeScreen`. See **pump-render** for the UI map.
- Deliverable = `out/<TICKER>-en-<timestamp>.mp4` (mention size + duration).

## The opt-in timelapse path (rarely wanted)

`--timelapse --start=idx:A --end=peak` routes through `window.mjs` for the
fast-forward many-candles look. It "feels timelapsed" and was rejected as the
default — only use it if the user explicitly asks for a scrolling multi-candle
timelapse. Tuning lives in **pump-story**.
