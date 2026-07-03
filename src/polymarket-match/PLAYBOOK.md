# PolymarketMatch — video recipe

Two compositions, both driven ENTIRELY by [`matchConfig.ts`](matchConfig.ts):

| id | what | size |
|---|---|---|
| `PolymarketMatch` | live match chart only | 594 × 440 |
| `PolymarketMatchStacked` | chart on top + photo below | 594 × (442 + photoHeight) |

**Golden rule: to make a new video you edit `matchConfig.ts` and drop
assets into `public/polymarket-match/`. You should not need to touch
`PolymarketMatch.tsx` at all.** If you think you need to edit the
component, re-read this file first.

## Step 1 — flags

Scrape them from the real Polymarket event page (they're on Polymarket's
CDN, named after the country):

```bash
curl -sL "https://polymarket.com/sports/world-cup/<event-slug>" \
  -H "User-Agent: Mozilla/5.0" -o /tmp/page.html
grep -oE 'https://polymarket-upload[^"\\]*\.png' /tmp/page.html | sort -u
# look for e.g. .../Spain-5cfe661c09.png and .../Austria-b4437b99a6.png
curl -sL "<url>" -o public/polymarket-match/<country>-flag.png
```

Set `home.flag` / `away.flag` to `"polymarket-match/<country>-flag.png"`.
The images are 96×96 pre-styled emoji-flag renders; the component shows
them at 46px, nothing else needed.

## Step 2 — teams, score, clock

- `title`, `home.name`, `away.name` — displayed as-is.
- `score` — the scoreboard. If the move is a goal reaction, show the score
  AFTER the goal (a 87% jump with the old score reads wrong).
- `clock` — e.g. `"1H - 29"`. The trailing number automatically ticks +1
  with a rolling digit ~1 second before the clip ends. No trailing number
  = static clock.

## Step 3 — the photo (stacked format)

1. Copy the image to `public/polymarket-match/<name>.png`.
2. `sips -g pixelWidth -g pixelHeight <file>` to get its size.
3. Set `stacked.photo` and `stacked.photoHeight = round(594 * height / width)`.
4. **Check `440 + 2 + photoHeight` is EVEN** — h264 rejects odd heights.
   If odd, add or subtract 1 from photoHeight.

## Step 4 — the odds move

Each outcome in `outcomes` carries its own line: `startPercent` (before),
`percent` (after, settled), `color`, and `anchors` (the shape).

Colors used so far: green `#3db468`, gray `#7b8996`, red `#e43f4a`.

### Anchor rules (all series)

The x axis is series position `0..80`. The clip shows a sliding window of
`chart.scroll.windowSpan` units; the live tick moves `startX → endX`
linearly over the whole clip.

1. **Flat history** from `x: 0` to the pump start (use 2–4 anchors drifting
   ±0.5 around `startPercent`).
2. **Pump in waves**: each leg up is followed by a smaller pullback —
   `75 → 73 → 80 → 78 → 84 → 82.5 …`. 5–6 leg/pullback pairs reads great.
   The FIRST leg should be the sharpest (that's the hook).
3. **Losers mirror the winner** with their own wave rhythm (their pullbacks
   bounce up while the winner's dip down).
4. **Settle by x ≈ 75.5** — synthetic noise dies between x 75.5 and 77.5,
   so any movement after 75.5 won't wiggle.
5. **Last anchor must be `{ x: 80, y: <percent> }` with y EXACTLY equal to
   the outcome's `percent`**, and `percent` should be an integer (or 0.1 for
   the "lost completely" look) — otherwise the odometer digits never settle.
6. Sub-1% values display as "0.1%"-style tenths automatically.
7. Percents across outcomes should sum to ~100 at start and end (±2 is fine).

### Timing

```
rate            = (endX - startX) / durationInFrames
pumpStartSecond = (pumpStartX - startX) / rate / 30
```

Current config: `startX 62.5, endX 80, 180 frames` → pump at x 63.9 hits at
~0.5s. To make a longer clip, raise `durationInFrames` (e.g. 390 = 13s) —
everything (feed, clock tick, hold) adapts automatically.

The trade feed self-calibrates: its burst intensity is normalized to the
steepest leg of the winning line, so small moves and huge moves both erupt.

## Step 5 — verify (do not skip)

```bash
npm run lint     # tsc must pass
npx remotion still PolymarketMatchStacked /tmp/f15.png  --frame=15
npx remotion still PolymarketMatchStacked /tmp/f90.png  --frame=90
npx remotion still PolymarketMatchStacked /tmp/fEnd.png --frame=<DURATION-10>
```

Look at the stills for:
- frame 15 (~0.5s): the pump's first leg already visibly moving
- frame 90: waves + pullbacks on the lines, labels not overlapping,
  feed dense with big green prints
- last frames: **every percentage crisp and settled at its final value**
  (no half-rolled digits), clock ticked +1, dashed line on the leader

## Step 6 — render

```bash
npx remotion render PolymarketMatchStacked out/PolymarketMatchStacked.mp4 --overwrite
npx remotion render PolymarketMatch out/PolymarketMatch.mp4 --overwrite
```

## Do NOT touch (hard-won fixes live here)

- `Odometer` in PolymarketMatch.tsx — the carry logic makes digits settle
  crisply (values ending in 9 used to sit half-rolled forever).
- `displayValue` — finds the last quantized change and eases across it;
  this is why percentages roll AND settle.
- `TradeFeed` / `buildFeedEvents` — organic irregular margins, slope-driven
  cadence, smooth gliding at burst rate.
- `buildNoisySeries` — the stair-step "trades landing" texture; its settle
  window (x 75.5–77.5) is matched to the anchor rules above.
- The `smoothPathD` Catmull-Rom smoothing — the bezier momentum look.

## Troubleshooting

| symptom | cause |
|---|---|
| a percentage never settles / digits half-rolled | last anchor y ≠ `percent`, or `percent` not integer (and not the 0.1 case), or movement after x 75.5 |
| render fails on the stacked comp | 440 + 2 + photoHeight is odd |
| pump feels late | first leg too shallow — make the first anchor pair jump 6–14 points within ~1 x-unit, and/or lower `scroll.startX` toward the pump start |
| a line renders flat at 50% | its `label` doesn't match between `outcomes` and anything else that references it — labels must be unique and consistent |
| feed too calm during the move | the winner (highest `percent`) isn't the line that's actually moving |
