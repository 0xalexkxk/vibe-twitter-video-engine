---
name: pump-render
description: Render and verify engine videos — which composition/UI to use (pump.fun black, Vibe blue mobile/desktop, Polymarket), render one-liners, still-frame verification loop, language variants, common failures (disk full, wrong UI, font gate). Use for "render it", "wrong UI", "make it in the black/blue interface", "verify the video", "какой интерфейс".
---

# Render & verify

## Composition map — UI is chosen by COMPOSITION, never by re-theming

| Composition id | Look | Frame | Data source |
|---|---|---|---|
| `PumpFunScreen` | **black** pump.fun/Axiom mobile token screen (mint-green Buy, Peak badge, trade tape) | 1080×1920@60 | `data/active.json` (live or timelapse mode) |
| `VibeScreen` | **blue** Vibe perp-DEX mobile (Connect, Chart/Positions/Orderbook, Buy/Sell) | 1080×1920@60 | same active.json |
| `VibeDesktop` | blue Vibe desktop | 2048×1072 | same active.json |
| `PolymarketMatch` | white Polymarket sports match (odds lines + endpoint dots) | 1107×625@30 | `src/polymarket-match/matchConfig.ts` |

⚠️ **Hard rule:** "I want the black/blue/other interface" = render a different
composition. NEVER repaint another skin's `theme.ts` to fake a look — that
corrupts a product surface the user may need intact. (This mistake has been
made once; don't repeat it.)

All Vibe/PumpFun compositions read the same `active.json`, so one windowed
token can be rendered in any of them without data changes.

## Render commands (PowerShell)

```powershell
# Named output out/<TICKER>-<lang>-<timestamp>.mp4 — the standard deliverable:
$env:MAKE_COMPOSITION="PumpFunScreen"; $env:MAKE_LANG="en"; node scripts/render.mjs

# Any composition directly (fixed filename):
node node_modules/@remotion/cli/remotion-cli.js render src/index.ts <CompositionId> out/<name>.mp4

# Config-driven god-candle video (synthetic pump per configs/<name>.json):
npm run make <config-name> en     # or: zh | all
```

Gate any **code** change with `npm run lint` (tsc) before rendering.
Data-only changes (active.json) don't need lint.

## Verification loop — stills, not vibes

Never ship a render unwatched. Frames = seconds × fps (60 for mobile comps):

```powershell
node node_modules/@remotion/cli/remotion-cli.js still src/index.ts PumpFunScreen "$env:TEMP\v-60.png" --frame=60
```

Check three moments, **read the images**:
1. **~1 s** (frame 60) — did the promised pop land? Header multiple / Peak badge right?
2. **mid** — is the climb organic (wicks, red candles present), tape moving, avatar loaded?
3. **last second** — does it end on the intended peak/settle?

What you're comparing: the window.mjs **storyboard table** vs what the frame
actually shows. Numbers off → window/data problem. Numbers right but looks
wrong → component problem. Fix the right layer.

## Common failures

- **Disk full** → renders die mid-encode. Free space: delete stale `out/*.mp4`
  iterations and `node_modules/.remotion` (Chrome shell re-downloads, ~460 MB).
- **Wrong token on screen** → active.json is the single source; re-run
  window.mjs (it overwrites active.json), no code edits needed.
- **Text reflows on frame 1** → a font wasn't gated; every composition must
  await its fonts via `delayRender`/`continueRender` (see `theme.ts` FONT_READY).
- **"Bitcoin 40x" subtitle in Vibe comps** → hardcoded placeholder in
  `VibeScreen.tsx` LABELS; edit if the user notices.
- **Studio preview**: `npm run studio` → http://localhost:3333 (use for
  frame-stepping transitions; stills for spot checks).

## Housekeeping

- Deliverable = clickable path in `out/`. Mention size + duration.
- `out/` and `node_modules` are gitignored; code/config/data changes are not —
  commit granularly when the user asks to save/push.
