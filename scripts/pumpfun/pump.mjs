#!/usr/bin/env node
/* eslint-env node */
/**
 * pump.mjs — the whole change in ONE command.
 *   data prep (write active.json) → render → verify stills.
 *
 *   node scripts/pumpfun/pump.mjs <ticker> [flags]
 *
 * DEFAULT MODE IS REALTIME: the single god candle forming tick-by-tick, zoomed
 * in hard (engine.ts buildTimeline picks the god minute itself). active.json is
 * stamped mode:"live" straight from data/<ticker>.json - no slicing, no warp.
 *
 * TIMELAPSE (the fast-forward many-candles look) is opt-in via --timelapse;
 * only then does window.mjs run, and every window flag is forwarded
 * (--start --end --pump-at --pop-x --slots --pure --mode). Iterate that
 * storyboard first with `node scripts/pumpfun/window.mjs <t> ... --dry`.
 *
 * Extra flags:
 *   --comp=PumpFunScreen   composition (default PumpFunScreen; VibeScreen = blue UI)
 *   --lang=en              en | zh
 *   --no-verify            skip the 3 stills
 *   --window-only          just write active.json, don't render
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const node = process.execPath;
const run = (args, env) =>
  spawnSync(node, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });

const args = process.argv.slice(2);
if (!args[0] || args[0].startsWith("--")) {
  console.error("Usage: node scripts/pumpfun/pump.mjs <ticker> [--timelapse --start=... --end=peak --pump-at=1] [--comp=PumpFunScreen] [--no-verify] [--window-only]");
  process.exit(1);
}
const take = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : dflt;
};
const comp = take("comp", "PumpFunScreen");
const lang = take("lang", "en");
const skipVerify = args.includes("--no-verify");
const windowOnly = args.includes("--window-only");
const timelapse = args.includes("--timelapse");
// window.mjs gets everything except pump.mjs-only flags and any stray --dry.
const winArgs = args.filter(
  (a) => !/^--(comp|lang|no-verify|window-only|timelapse|dry)(=|$)/.test(a),
);

// 1. DATA PREP — write active.json
if (timelapse) {
  // Opt-in fast-forward look: window.mjs slices + solves + stamps mode:timelapse.
  console.log("── window (timelapse) ──────────────────");
  if (run([path.join(__dirname, "window.mjs"), ...winArgs]).status !== 0) process.exit(1);
} else {
  // DEFAULT: realtime god-candle mode. The engine picks the god minute itself;
  // active.json is the fetched snapshot stamped mode:"live".
  console.log("── realtime god candle ─────────────────");
  const windowish = winArgs.slice(1).filter((a) => a.startsWith("--"));
  if (windowish.length) {
    console.log(`note: ${windowish.join(" ")} are timelapse flags - realtime ignores them (add --timelapse to use them)`);
  }
  const ticker = String(args[0]).toLowerCase();
  const srcFile = ticker.endsWith(".json")
    ? path.resolve(process.cwd(), args[0])
    : path.join(ROOT, "src/pumpfun-screen/data", `${ticker}.json`);
  const d = JSON.parse(fs.readFileSync(srcFile, "utf8"));
  delete d.warp; // timelapse-only leftover
  const out = { ...d, mode: "live" };
  fs.writeFileSync(
    path.join(ROOT, "src/pumpfun-screen/data/active.json"),
    JSON.stringify(out),
  );
  console.log("wrote   src/pumpfun-screen/data/active.json (mode:live) → single god candle, real time");
}
if (windowOnly) process.exit(0);

// 2. RENDER
console.log("\n── render ──────────────────────────────");
if (run([path.join(ROOT, "scripts/render.mjs")], { MAKE_COMPOSITION: comp, MAKE_LANG: lang }).status !== 0) {
  process.exit(1);
}

// newest mp4 in out/ = what we just made
const outDir = path.join(ROOT, "out");
const mp4 = fs
  .readdirSync(outDir)
  .filter((f) => f.endsWith(".mp4"))
  .map((f) => ({ f, t: fs.statSync(path.join(outDir, f)).mtimeMs }))
  .sort((a, b) => b.t - a.t)[0];
const mp4Rel = mp4 ? path.join("out", mp4.f) : "(not found)";

// 3. VERIFY — 3 stills at 1s / mid / end (fps=60 for the mobile comps)
if (!skipVerify) {
  console.log("\n── verify stills ───────────────────────");
  const engSrc = fs.readFileSync(path.join(ROOT, "src/pumpfun-screen/engine.ts"), "utf8");
  const winSec = parseFloat((engSrc.match(/const WINDOW_SEC = ([\d.]+)/) || [])[1] || 12);
  const dur = Math.round(winSec * 60);
  const frames = { s1: 60, mid: Math.floor(dur / 2), end: Math.max(1, dur - 20) };
  const vDir = path.join(outDir, "verify");
  fs.mkdirSync(vDir, { recursive: true });
  const cli = path.join(ROOT, "node_modules/@remotion/cli/remotion-cli.js");
  const base = mp4 ? mp4.f.replace(/\.mp4$/, "") : comp;
  for (const [k, fr] of Object.entries(frames)) {
    run([cli, "still", "src/index.ts", comp, path.join(vDir, `${base}-${k}.png`), `--frame=${fr}`]);
  }
  console.log(`stills → out/verify/${base}-{s1,mid,end}.png  (READ these before shipping)`);
}

console.log(`\n✅ ${mp4Rel}`);
