import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT_UI } from "../vibe-screen/theme";

/**
 * Token ticker strip — scrolls left at the real measured speed (~30 px/sec).
 * Real per-token logos scraped from the live site; #9 SYM and #12 URANUS use
 * letter-avatars (that's what the site does). The full set is rendered several
 * times contiguously, so the scroll is seamless and the set only repeats AFTER
 * it has fully passed — never a mid-set repeat or a jump.
 */

const SPEED = 180; // px/sec — 6× the real ~30 so the ticker reads as a sped-up timelapse (matching the fast chart)
// Real strip track box (scraped): starts at x120, AFTER the pink "star"
// buttons (x72–108), so we never cover them. Width spans to the Up/Down
// controls. Background is the strip panel #0D1435 (C.panel) — transparent on
// the live site over that panel — so the cover is seamless, not a black box.
const BAND = { left: 120, top: 67, width: 1438, height: 40 };

type Tok = { rank: number; name: string; age: string; file?: string };
const TOKENS: Tok[] = [
  { rank: 1, name: "RIVERBOAT", age: "1d 9h", file: "tok-1-RIVERBOAT.png" },
  { rank: 2, name: "TROLL", age: "1d 18h", file: "tok-2-TROLL.png" },
  { rank: 3, name: "AIRCOIN", age: "1d 18h", file: "tok-3-AIRCOIN.png" },
  { rank: 4, name: "SPETTRO", age: "2d", file: "tok-4-SPETTRO.png" },
  { rank: 5, name: "BEAT", age: "5d 15h", file: "tok-5-BEAT.png" },
  { rank: 6, name: "BIRD", age: "5d 17h", file: "tok-6-BIRD.png" },
  { rank: 7, name: "ASTEROID", age: "5d 17h", file: "tok-7-ASTEROID.png" },
  { rank: 8, name: "METHEREUM", age: "5d 23h", file: "tok-8-METHEREUM.png" },
  { rank: 9, name: "SYM", age: "6d" }, // letter-avatar on the site
  { rank: 10, name: "英伟达", age: "6d 14h", file: "tok-10-x.png" },
  { rank: 11, name: "PIPPIN", age: "6d 18h", file: "tok-11-PIPPIN.png" },
  { rank: 12, name: "URANUS", age: "7d 19h" }, // letter-avatar
  { rank: 13, name: "JOTCHUA", age: "7d 20h", file: "tok-13-JOTCHUA.png" },
  { rank: 14, name: "DOGIUS", age: "7d 20h", file: "tok-14-DOGIUS.png" },
  { rank: 15, name: "LOA", age: "7d 22h", file: "tok-15-LOA.png" },
  { rank: 16, name: "BACKROOMS", age: "7d 22h", file: "tok-16-BACKROOMS.png" },
  { rank: 17, name: "NO", age: "7d 23h", file: "tok-17-NO.png" },
  { rank: 18, name: "LIT", age: "8d 10h", file: "tok-18-LIT.png" },
  { rank: 19, name: "BARRY", age: "8d 14h", file: "tok-19-BARRY.png" },
  { rank: 20, name: "KINS", age: "8d 17h", file: "tok-20-KINS.png" },
];

const Icon: React.FC<{ tk: Tok; i: number }> = ({ tk, i }) => {
  if (tk.file) {
    return (
      <Img
        src={staticFile(`vibe-desktop/tokens/${tk.file}`)}
        style={{ width: 20, height: 20, borderRadius: 10, objectFit: "cover", flexShrink: 0 }}
      />
    );
  }
  // letter-avatar fallback (matches the site for SYM / URANUS)
  const grad = i % 2 === 0 ? `linear-gradient(135deg, ${C.blue}, ${C.pink})` : `linear-gradient(135deg, ${C.pink}, ${C.blue})`;
  return (
    <div style={{ width: 20, height: 20, borderRadius: 10, background: grad, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: FONT_UI, fontSize: 12, fontWeight: 800 }}>
      {tk.name[0]}
    </div>
  );
};

// Solana chain logomark — every chip shows it before the token avatar (the
// official three-bar gradient mark, teal→purple), matching the live strip.
const SolBadge: React.FC = () => (
  <svg width={16} height={13} viewBox="0 0 398 312" style={{ flexShrink: 0, display: "block" }}>
    <defs>
      <linearGradient id="solg" x1="360" y1="-37" x2="141" y2="383" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#00FFA3" />
        <stop offset="1" stopColor="#DC1FFF" />
      </linearGradient>
    </defs>
    <g fill="url(#solg)">
      <path d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z" />
      <path d="M64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z" />
      <path d="M333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z" />
    </g>
  </svg>
);

const Chip: React.FC<{ tk: Tok; i: number }> = ({ tk, i }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
    <span style={{ color: C.textMute, fontFamily: FONT_UI, fontSize: 15, fontWeight: 600 }}>#{tk.rank}</span>
    <SolBadge />
    <Icon tk={tk} i={i} />
    <span style={{ color: C.text, fontFamily: FONT_UI, fontSize: 15, fontWeight: 700 }}>{tk.name}</span>
    <span style={{ color: C.textMute, fontFamily: FONT_UI, fontSize: 14, fontWeight: 500 }}>{tk.age}</span>
  </div>
);

export const TokenMarquee: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const x = -SPEED * (frame / fps); // continuous left scroll at the real speed

  // Render the full set enough times to cover the visible band + total travel,
  // contiguously — seamless, and the set only repeats once it has fully passed.
  const travel = (SPEED * durationInFrames) / fps;
  const copies = Math.max(2, Math.ceil((BAND.width + travel) / 2600) + 1);

  return (
    <div style={{ position: "absolute", ...BAND, overflow: "hidden", background: C.panel }}>
      <div style={{ position: "absolute", left: 0, top: 0, height: BAND.height, display: "flex", alignItems: "center", gap: 26, transform: `translateX(${x}px)`, whiteSpace: "nowrap" }}>
        {Array.from({ length: copies }).flatMap((_, c) =>
          TOKENS.map((tk, i) => <Chip key={`${c}-${tk.rank}`} tk={tk} i={i} />),
        )}
      </div>
    </div>
  );
};
