#!/usr/bin/env node
/* eslint-env node */
/**
 * pump.mjs — the whole change in ONE command.
 *   window (slice + solve + write active.json) → render → verify stills.
 *
 *   npm run pump <ticker> -- --start=idx:106 --end=peak [--pump-at=1] [flags]
 *
 * Forwards every window.mjs flag (--start --end --pump-at --pop-x --slots
 * --pure --mode). Then renders the chosen composition and drops 3 verify
 * stills (1s / mid / end) next to the mp4 so you can eyeball the storyboard
 * without extra commands.
 *
 * Extra flags:
 *   --comp=PumpFunScreen   composition (default PumpFunScreen; VibeScreen = blue UI)
 *   --lang=en              en | zh
 *   --no-verify            skip the 3 stills
 *   --window-only          just write active.json + print storyboard, don't render
 *
 * Use `node scripts/pumpfun/window.mjs <t> … --dry` first to iterate on the
 * storyboard for free; run pump.mjs once the table reads right.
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
  console.error("Usage: npm run pump <ticker> -- --start=… [--end=peak] [--pump-at=1] [--comp=PumpFunScreen] [--no-verify] [--window-only]");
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
// window.mjs gets everything except pump.mjs-only flags and any stray --dry.
const winArgs = args.filter(
  (a) => !/^--(comp|lang|no-verify|window-only|dry)(=|$)/.test(a),
);

// 1. WINDOW — write active.json (+ storyboard)
console.log("── window ──────────────────────────────");
if (run([path.join(__dirname, "window.mjs"), ...winArgs]).status !== 0) process.exit(1);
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
