#!/usr/bin/env node
/* eslint-env node */
/**
 * window.mjs — slice a fetched token's REAL candles into the story window and
 * write active.json (mode:"timelapse") so PumpFunScreen replays exactly that.
 *
 * Encapsulates the two solvers we kept re-deriving by hand:
 *   SHIFT  (slice ≤ --slots): keep candles raw, move the window START so the
 *          breakout lands at --pump-at seconds *after* the engine's time-warp.
 *   BUCKET (slice > --slots): resample to --slots candles (true OHLC
 *          aggregation), solving how many slots the opening pop gets so it
 *          lands at --pump-at seconds post-warp.
 *
 * The warp replica reads WARP_* constants live from timelapse.ts and
 * WINDOW_SEC from engine.ts — change the engine and this stays in sync.
 *
 *   node scripts/pumpfun/window.mjs <ticker|path.json> [options]
 *
 * Options (all optional):
 *   --start=500k | idx:483   window start: first close ≥ level, or exact index (default idx:0)
 *   --end=peak | 1.2m | idx:601   window end (default: peak candle)
 *   --pump-at=1              solve so the first pop lands at this second (omit = no solve)
 *   --pop-x=1.8              what counts as "the pop": first close ≥ pop-x × open
 *   --slots=180              bucket target when the slice is long
 *   --pure                   trim start to the lowest close before the peak → only-up clip
 *   --mode=shift|bucket      force a solver (default: auto by slice length)
 *   --dry                    print the plan, don't write active.json
 *
 * Always prints the post-warp per-second mcap/multiple table — read it BEFORE
 * rendering: it is the video's storyboard.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const DATA_DIR = resolve(ROOT, "src/pumpfun-screen/data");

// ---- args -------------------------------------------------------------------
const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flag = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : dflt;
};
const has = (name) => args.includes(`--${name}`);
if (!positional[0]) {
  console.error("Usage: node scripts/pumpfun/window.mjs <ticker|path.json> [--start=500k|idx:N] [--end=peak|idx:N|1.2m] [--pump-at=1] [--pop-x=1.8] [--slots=180] [--pure] [--mode=shift|bucket] [--dry]");
  process.exit(1);
}

const file = positional[0].endsWith(".json")
  ? resolve(process.cwd(), positional[0])
  : resolve(DATA_DIR, `${positional[0].toLowerCase()}.json`);
const d = JSON.parse(fs.readFileSync(file, "utf8"));
const mp = d.token.mcapPerPrice || 1;
const all = d.candles;

const usd = (v) =>
  v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(0)}K` : `$${v.toFixed(0)}`;
const parseLevel = (s) => {
  const m = String(s).trim().toLowerCase().replace(/[$,\s]/g, "");
  if (m.endsWith("m")) return parseFloat(m) * 1e6;
  if (m.endsWith("k")) return parseFloat(m) * 1e3;
  return parseFloat(m);
};

// ---- engine constants, parsed live so this never drifts ----------------------
function grab(src, name, dflt) {
  const m = src.match(new RegExp(`const ${name} = ([\\d.]+)`));
  return m ? parseFloat(m[1]) : dflt;
}
const tlSrc = fs.readFileSync(resolve(ROOT, "src/pumpfun-screen/timelapse.ts"), "utf8");
const engSrc = fs.readFileSync(resolve(ROOT, "src/pumpfun-screen/engine.ts"), "utf8");
const WARP = {
  FLOOR: grab(tlSrc, "WARP_FLOOR", 0.3),
  GAIN: grab(tlSrc, "WARP_GAIN", 6.0),
  POW: grab(tlSrc, "ACT_POW", 1.8),
  WIN: grab(tlSrc, "WARP_WIN", 5),
  DOWN: grab(tlSrc, "DOWN_DAMP", 0.12),
};
const WINDOW_SEC = grab(engSrc, "WINDOW_SEC", 12);

// Cumulative warp weight — must mirror buildTimelapse() exactly.
function warpCum(cs) {
  const total = cs.length;
  const seg = Math.max(1, total - 1);
  const raw = new Array(seg).fill(0);
  for (let i = 0; i < seg; i++) {
    const a = cs[Math.max(0, i - WARP.WIN)].c;
    const b = cs[Math.min(total - 1, i + 1 + WARP.WIN)].c;
    const net = a > 0 && b > 0 ? Math.log(b / a) : 0;
    raw[i] = net >= 0 ? net : -net * WARP.DOWN;
  }
  const sm = raw.map((_, i) => {
    let s = 0, k = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(seg - 1, i + 2); j++) { s += raw[j]; k++; }
    return s / k;
  });
  const mx = Math.max(1e-9, ...sm);
  const w = sm.map((a) => WARP.FLOOR + WARP.GAIN * Math.pow(a / mx, WARP.POW));
  const cum = [0];
  for (let i = 0; i < seg; i++) cum.push(cum[i] + w[i]);
  return cum;
}
const pAt = (cs, idx) => { const cum = warpCum(cs); return cum[Math.min(idx, cs.length - 1)] / (cum[cs.length - 1] || 1); };
const idxAtP = (cs, p) => {
  const cum = warpCum(cs);
  const t = p * cum[cs.length - 1];
  let i = 0;
  while (i < cs.length - 1 && cum[i + 1] < t) i++;
  return i;
};

// ---- resolve window ----------------------------------------------------------
function resolveIdx(spec, dflt) {
  if (spec == null) return dflt;
  if (spec === "peak") { let pk = 0; all.forEach((k, i) => { if (k.h > all[pk].h) pk = i; }); return pk; }
  if (String(spec).startsWith("idx:")) return parseInt(spec.slice(4), 10);
  const lvl = parseLevel(spec);
  const hit = all.findIndex((k) => k.c * mp >= lvl);
  if (hit < 0) { console.error(`level ${usd(lvl)} never reached`); process.exit(1); }
  return hit;
}
let S = resolveIdx(flag("start", null), 0);
let E = resolveIdx(flag("end", "peak"), all.length - 1);
if (E <= S) { console.error(`end idx:${E} ≤ start idx:${S}`); process.exit(1); }

let slice = all.slice(S, E + 1);

// --pure: open at the lowest close so the clip only goes up
if (has("pure")) {
  let lo = 0;
  slice.forEach((k, i) => { if (k.c < slice[lo].c) lo = i; });
  if (lo > 0 && lo < slice.length - 3) { S += lo; slice = all.slice(S, E + 1); }
}

// ---- solve pump timing --------------------------------------------------------
const SLOTS = parseInt(flag("slots", "180"), 10);
const pumpAt = flag("pump-at", null);
const popX = parseFloat(flag("pop-x", "1.8"));
let mode = flag("mode", slice.length > SLOTS ? "bucket" : "shift");
let candles = slice;
let note = "no timing solve (raw slice)";

if (pumpAt != null) {
  const target = parseFloat(pumpAt) / WINDOW_SEC;
  if (mode === "shift") {
    // Breakout candle measured from the requested start, then slide the start.
    const openM = all[S].o * mp;
    let pump = -1;
    for (let i = S; i <= E; i++) if (all[i].c * mp >= popX * openM) { pump = i; break; }
    if (pump < 0) {
      note = `pop-x=${popX} never hit inside window — raw slice`;
    } else {
      let best = null;
      for (let s2 = S; s2 < pump - 1; s2++) {
        const cs = all.slice(s2, E + 1);
        const p = pAt(cs, pump - s2);
        const err = Math.abs(p - target);
        if (!best || err < best.err) best = { s2, p, err };
      }
      if (best) {
        S = best.s2;
        candles = all.slice(S, E + 1);
        note = `SHIFT: start → idx:${S}, breakout idx:${pump} lands at ${(best.p * WINDOW_SEC).toFixed(2)}s`;
      }
    }
  } else {
    // BUCKET: aggregate; solve how many slots the opening pop occupies.
    const openM = slice[0].o * mp;
    let kpop = slice.findIndex((k) => k.c * mp >= popX * openM);
    if (kpop < 1) kpop = Math.max(1, Math.floor(slice.length * 0.1));
    const agg = (ch) => ({
      t: ch[ch.length - 1].t, o: ch[0].o,
      h: Math.max(...ch.map((k) => k.h)), l: Math.min(...ch.map((k) => k.l)),
      c: ch[ch.length - 1].c, v: ch.reduce((s, k) => s + (k.v || 0), 0),
    });
    const build = (early) => {
      const a = slice.slice(0, kpop + 1), b = slice.slice(kpop + 1), out = [];
      for (let i = 0; i < early; i++) {
        const x = Math.round((i * a.length) / early), y = Math.round(((i + 1) * a.length) / early);
        if (y > x) out.push(agg(a.slice(x, y)));
      }
      const L = SLOTS - out.length;
      for (let i = 0; i < L; i++) {
        const x = Math.round((i * b.length) / L), y = Math.round(((i + 1) * b.length) / L);
        if (y > x) out.push(agg(b.slice(x, y)));
      }
      return out;
    };
    let best = null;
    for (let early = 2; early <= 40; early++) {
      const cs = build(early);
      const p = pAt(cs, early);
      const err = Math.abs(p - target);
      if (!best || err < best.err) best = { early, cs, p, err };
    }
    candles = best.cs;
    note = `BUCKET: pop gets ${best.early} slots, lands at ${(best.p * WINDOW_SEC).toFixed(2)}s`;
  }
}

// ---- report + write ------------------------------------------------------------
const openM = candles[0].o * mp;
const peakM = Math.max(...candles.map((k) => k.h)) * mp;
const lastM = candles[candles.length - 1].c * mp;
const sizeNote =
  candles.length === slice.length ? "" :
  note.startsWith("SHIFT") ? `, start shifted` : `, bucketed from ${slice.length}`;
console.log(`window  idx:${S} → idx:${E}  (${candles.length} candles${sizeNote})`);
console.log(`solve   ${note}   [warp F=${WARP.FLOOR} G=${WARP.GAIN} pow=${WARP.POW} down=${WARP.DOWN}, ${WINDOW_SEC}s]`);
console.log(`story   open ${usd(openM)} → peak ${usd(peakM)} (${(peakM / openM).toFixed(1)}x) → end ${usd(lastM)} (${(lastM / openM).toFixed(1)}x)`);
console.log("storyboard (post-warp):");
for (let s = 1; s <= WINDOW_SEC; s++) {
  const v = candles[idxAtP(candles, s / WINDOW_SEC)].c * mp;
  console.log(`  sec ${String(s).padStart(2)}: ${usd(v).padEnd(8)} ${(v / openM).toFixed(1)}x`);
}
if (has("dry")) {
  console.log("(dry run — active.json NOT written)");
} else {
  fs.writeFileSync(resolve(DATA_DIR, "active.json"), JSON.stringify({ ...d, candles, mode: "timelapse" }));
  console.log("wrote   src/pumpfun-screen/data/active.json (mode:timelapse) → render with PumpFunScreen");
}
