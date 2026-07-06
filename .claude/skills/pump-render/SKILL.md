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
# STANDARD deliverable — real-time pump-and-dump god candle, writes active.json
# (mode:live), renders out/<TICKER>-en-<stamp>.mp4 + 3 verify stills:
node scripts/pumpfun/pump.mjs <ticker>            # add --comp=VibeScreen for blue UI

# Lower-level: render whatever active.json holds, named output:
$env:MAKE_COMPOSITION="PumpFunScreen"; $env:MAKE_LANG="en"; node scripts/render.mjs

# Any composition directly (fixed filename):
node node_modules/@remotion/cli/remotion-cli.js render src/index.ts <CompositionId> out/<name>.mp4
```

Gate any **code** change with `npm run lint` (tsc) before rendering.
Data-only changes (active.json) don't need lint.

## Music — mastered file, quiet playback

Every post has music: `PumpFunScreen` plays `public/music/pump.mp3` at volume
`0.45` (≈ −21 LUFS — a quiet background bed). The mp3 must be **pre-mastered to
the track's DROP** (length = `WINDOW_SEC`, −14 LUFS, TP −2 dB) so it hits from
frame 0. Cut/replace it with the **audio-clip-mastering** skill. "Too loud/quiet"
= change ONLY the `volume` prop in `PumpFunScreen.tsx` (~1 dB per 0.05 step) —
don't re-master the file.

## Verification — read frames from the ACTUAL mp4

The pump-and-dump is ONE candle whose body pulses, so a single still lies. After
rendering, extract several frames straight from the delivered mp4 and **read
them** — this is what the user actually sees:

```powershell
ffmpeg -y -ss 0   -i out/<TICKER>-en-<stamp>.mp4 -frames:v 1 f0.png    # frame 0
ffmpeg -y -ss 2.5 -i out/<TICKER>-en-<stamp>.mp4 -frames:v 1 f25.png   # + 5.0, 7.5, 9.9
```

Confirm, in order:
1. **Frame 0** — a GREEN candle (never red), header already ticking up.
2. **Across the clip** — the header mcap RIPS and DIPS (not flat, not one
   straight climb); rejection wicks on the pullbacks.
3. **Last frame** — lands on the ATH / intended top.
4. **Audio** — `ffmpeg -i <mp4> -af ebur128 -f null -` reads ~ −21 LUFS.

Numbers wrong → data/`godPick` problem (see **pump-story** "flat"). Numbers
right but looks wrong → component problem. Fix the right layer.

## Common failures

- **Disk full** → renders die mid-encode. Free space: delete stale `out/*.mp4`
  iterations and `node_modules/.remotion` (Chrome shell re-downloads, ~460 MB).
- **Wrong token on screen** → active.json is the single source; re-run
  `pump.mjs <ticker>` (it overwrites active.json), no code edits needed.
- **Flat clip / no pump** → `godPick` featured the recent tape chop, not the
  historical run. See **pump-story** "flat"; verify by reading mp4 frames.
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
