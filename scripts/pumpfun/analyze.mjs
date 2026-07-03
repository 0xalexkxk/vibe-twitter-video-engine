#!/usr/bin/env node
/* eslint-env node */
/**
 * analyze.mjs — instant chart-story readout for a fetched token.
 *
 * Answers, in one command, every question we ask before building a pump video:
 *   - what's the real arc (launch → min → peak → settle, in mcap)?
 *   - where is the giga pump (steepest run)?
 *   - what are the sharpest short pops (good "pump at second 1" material)?
 *   - which stretches are CLEAN rips (low drawdown — no dumps to hide)?
 *   - where does mcap first cross a level like $500K (window start)?
 *
 *   node scripts/pumpfun/analyze.mjs <ticker|path.json> [--at=500k,1m] [--arc=15]
 *
 * <ticker> resolves to src/pumpfun-screen/data/<ticker>.json.
 * Prints candle INDICES you can feed straight into window.mjs (idx:N).
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const DATA_DIR = resolve(ROOT, "src/pumpfun-screen/data");

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flag = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : dflt;
};
if (!positional[0]) {
  console.error("Usage: node scripts/pumpfun/analyze.mjs <ticker|path.json> [--at=500k,1m] [--arc=15]");
  process.exit(1);
}

const file = positional[0].endsWith(".json")
  ? resolve(process.cwd(), positional[0])
  : resolve(DATA_DIR, `${positional[0].toLowerCase()}.json`);
const d = JSON.parse(fs.readFileSync(file, "utf8"));
const mp = d.token.mcapPerPrice || 1;
const c = d.candles;
const n = c.length;

const usd = (v) =>
  v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(0)}K` : `$${v.toFixed(0)}`;
const parseLevel = (s) => {
  const m = String(s).trim().toLowerCase().replace(/[$,\s]/g, "");
  if (m.endsWith("m")) return parseFloat(m) * 1e6;
  if (m.endsWith("k")) return parseFloat(m) * 1e3;
  return parseFloat(m);
};

// ---- headline arc ----------------------------------------------------------
let pk = 0;
c.forEach((k, i) => { if (k.h > c[pk].h) pk = i; });
const launch = c[0].o * mp;
const minLow = Math.min(...c.map((k) => k.l)) * mp;
const peak = c[pk].h * mp;
const settle = c[n - 1].c * mp;
console.log(`token   ${d.token.symbol} (${d.token.name ?? ""})  candles ${n}  mode ${d.mode ?? "live"}`);
console.log(`arc     launch ${usd(launch)} | min ${usd(minLow)} | peak ${usd(peak)} @idx:${pk} | settle ${usd(settle)} (${(peak / launch).toFixed(1)}x peak/launch)`);

// ---- giga pump: steepest run over ≤25 candles ------------------------------
let giga = { r: 0 };
for (let i = 0; i < n; i++)
  for (let w = 1; w <= 25 && i + w < n; w++) {
    const r = c[i + w].h / c[i].l;
    if (r > giga.r) giga = { r, i, end: i + w };
  }
console.log(`giga    idx:${giga.i} → idx:${giga.end}  ${usd(c[giga.i].l * mp)} → ${usd(c[giga.end].h * mp)}  (${giga.r.toFixed(1)}x in ${giga.end - giga.i} candles)`);

// ---- sharpest 4-candle pops -------------------------------------------------
const pops = [];
for (let i = 0; i + 4 < n; i++) {
  const r = c[i + 4].c / c[i].c;
  if (r > 1.15) pops.push({ i, r });
}
pops.sort((a, b) => b.r - a.r);
const shown = [];
for (const p of pops) {
  if (shown.some((s) => Math.abs(s.i - p.i) < 6)) continue;
  shown.push(p);
  if (shown.length >= 5) break;
}
console.log("pops    (4-candle, dedup):");
for (const p of shown)
  console.log(`        idx:${p.i}  ${usd(c[p.i].c * mp)} → ${usd(c[p.i + 4].c * mp)}  ${p.r.toFixed(2)}x`);

// ---- clean rips: low-drawdown climbs (nothing to hide) ----------------------
const rips = [];
for (let i = 0; i < n - 8; i++) {
  let hi = c[i].c, maxDD = 0;
  const base = c[i].c;
  for (let j = i + 1; j < Math.min(n, i + 60); j++) {
    const v = c[j].c;
    hi = Math.max(hi, v);
    maxDD = Math.max(maxDD, (hi - v) / hi);
    const net = v / base;
    if (maxDD < 0.13 && net >= 1.5) rips.push({ i, j, net, maxDD, score: net * (j - i) });
  }
}
rips.sort((a, b) => b.score - a.score);
const cleanShown = [];
for (const r of rips) {
  if (cleanShown.some((s) => Math.min(s.j, r.j) - Math.max(s.i, r.i) > (r.j - r.i) / 2)) continue;
  cleanShown.push(r);
  if (cleanShown.length >= 3) break;
}
console.log("clean   (maxDD <13% — pure-green material):");
for (const r of cleanShown)
  console.log(`        idx:${r.i} → idx:${r.j}  ${usd(c[r.i].c * mp)} → ${usd(c[r.j].c * mp)}  ${r.net.toFixed(2)}x  dd ${(r.maxDD * 100).toFixed(0)}%`);
if (!cleanShown.length) console.log("        none ≥1.5x — token is choppy; expect visible retraces");

// ---- level crossings ---------------------------------------------------------
const at = flag("at", "");
if (at) {
  for (const lvlRaw of at.split(",")) {
    const lvl = parseLevel(lvlRaw);
    const hit = c.findIndex((k) => k.c * mp >= lvl);
    console.log(`cross   ${usd(lvl)} first closed at ${hit < 0 ? "never" : `idx:${hit} (${usd(c[hit].c * mp)})`}`);
  }
}

// ---- arc table ---------------------------------------------------------------
const step = parseInt(flag("arc", String(Math.max(5, Math.round(n / 20)))), 10);
console.log(`arc-table (every ${step}):`);
for (let i = 0; i < n; i += step) console.log(`        idx:${i}  ${usd(c[i].c * mp)}`);
console.log(`        idx:${n - 1}  ${usd(c[n - 1].c * mp)}`);
