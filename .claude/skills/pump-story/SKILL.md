---
name: pump-story
description: Tune a pump video's motion — pump-and-dump wave shape ("add dips", "not a straight candle"), pump timing ("noticeable in the first second"), bigger/smaller candle, green first frame, "flat / no pump / same mcap", duration. Use whenever the user critiques WHEN or HOW the chart moves in an existing pump video.
---

# Tuning the pump story

The default video is a **real-time god candle** (`mode:"live"`): ONE candle
forming tick-by-tick that pumps and dumps its way to the all-time high. Its
whole shape is a synthetic price path in `pricePath.ts`, driven by a `walkShape`
passed from the historical branch of `buildTimeline` in `engine.ts`. Tune the
story by editing that `walkShape` — NOT the timelapse warp (that only applies to
the opt-in `--timelapse` path, covered at the bottom).

## The wave anchors — the main knob

`engine.ts`, historical branch, `walkShape.anchors`: an array of `[frac, level]`
the live price walks through. `frac` = fraction of the clip (0→1). `level` =
fraction of base→peak (0 = leg foot / open, 1 = the ATH). Smootherstep between
anchors gives organic rips and pullbacks. Current default:

```ts
anchors: [
  [0.0, 0.04],  // opens a touch green  → first frame is a GREEN candle, never red
  [0.13, 0.4],  // first pop            → noticeable pump by ~1s
  [0.26, 0.26], // dip
  [0.44, 0.62], // rip to a higher high
  [0.58, 0.47], // dip
  [0.78, 0.9],  // rip again
  [0.88, 0.75], // final shakeout dip
  [1.0, 1.0],   // rip into the ATH     → ends on the all-time high
]
```

Edit `npm run lint` then re-render (`node scripts/pumpfun/pump.mjs <ticker>`).
Anchors change the price path, so a real render is needed (dry storyboards are
a timelapse-only tool).

## Playbooks (real-time default)

| User says | Fix |
|---|---|
| "straight candle / add pump and dump / dips on the way up" | Give `anchors` a wave (rip, dip, rip). Keep the last anchor at `1.0` so it ends on the ATH. |
| "make the dips deeper / shallower" | Lower/raise the dip `level`s (e.g. `0.47` → `0.40` deeper). Keep dips above the previous dip for an uptrend. |
| "pump not noticeable early / pump from the first second" | Move the first pop anchor earlier and higher (`[0.13, 0.4]` → `[0.10, 0.5]`); the front-load `boomPow` is `0.8`. |
| "first frame is red" | Raise the first anchor `level` above 0 (it's `0.04`) so the candle opens with a small green body. |
| "bigger candle" | The leg already runs foot→ATH. Widen the foot: raise `GOD_LEG_LOOKBACK` in `engine.ts` so the leg starts lower/earlier (bigger multiple). |
| "flat / no pump / same marketcap" | `godPick` chose the recent tape chop over the historical leg. It compares them and takes the bigger; if a chop blip still wins, raise `GOD_TICK_MIN_MOVE`. Verify with the frame-extraction check in **pump-render**. |
| "ends on a dump / should end at the top" | Last anchor must be `[1.0, 1.0]`. |
| "longer / shorter clip (10s / 8s)" | `WINDOW_SEC` in `engine.ts` (× 60fps). Duration is derived, never hardcode frames. |

## Why "flat" happens (know this)

`godPick` runs on the fetched data: strongest net-up tape minute vs the
`historicalGodLeg` (foot→ATH). The live tape only wins if it is a real rip AND
≥ the leg. A token now consolidating at its ATH has a chop-y recent tape — if it
wrongly wins, the clip looks flat at the current price. The leg comparison fixes
this; confirm by extracting mp4 frames (header mcap must rip-and-dip, not sit flat).

## The timelapse warp (opt-in `--timelapse` only)

`--timelapse` routes through `window.mjs` (mode `"timelapse"`), a fast-forward of
many real candles with a directional warp (`WARP_*`/`DOWN_DAMP` in `timelapse.ts`,
parsed live by `window.mjs`). Iterate `window … --dry` (~1s) on `--start/--end/
--pump-at/--pure` until the per-second storyboard reads right, then render. This
look "feels timelapsed" and is NOT the house default — only tune it when the user
explicitly asked for the scrolling multi-candle timelapse.
