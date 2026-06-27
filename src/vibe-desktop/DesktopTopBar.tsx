import React from "react";
import { C, FONT_UI } from "../vibe-screen/theme";

/**
 * Connected top-bar right cluster — covers the baked disconnected icons +
 * "Connect" button with the real connected set (scraped from the live site):
 * Deposit button, wallet chip (2-line address + "dqwd12 / Vibecaps" tag),
 * three tool icons, and the profile avatar. An opaque nav-bg backing erases
 * whatever was baked behind it. Right-aligned to the nav (composition px).
 */

const NAV_BG = "#090E25"; // top-nav background (scraped)

const IconBtn: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ width: 40, height: 40, borderRadius: 10, background: C.panel2, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
    {children}
  </div>
);

export const DesktopTopBar: React.FC = () => (
  <>
    {/* opaque backing to hide the baked top-right cluster */}
    <div style={{ position: "absolute", left: 1556, top: 6, width: 486, height: 50, background: NAV_BG }} />

    <div style={{ position: "absolute", right: 16, top: 10, height: 44, display: "flex", alignItems: "center", gap: 9, fontFamily: FONT_UI }}>
      {/* Deposit */}
      <div style={{ height: 32, padding: "0 13px", borderRadius: 8, background: C.blueBtn, color: "#fff", display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700 }}>
        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
        Deposit
      </div>

      {/* wallet chip (2-line) */}
      <div style={{ height: 44, paddingLeft: 11, paddingRight: 10, borderRadius: 11, background: C.panel2, display: "flex", alignItems: "center", gap: 9 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ color: C.text, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>0xf6FE…0Fe4</span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ color: C.textMute, fontSize: 11 }}>Kai</span>
            <span style={{ background: "rgba(251,136,255,0.16)", color: C.pink, fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 5 }}>Vibecaps</span>
          </span>
        </div>
        <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={C.textMute} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </div>

      {/* tool icons: WHITE, exact lucide glyphs pulled from the live site —
          monitor-smartphone / list-ordered / translate. */}
      <IconBtn>
        <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8" /><path d="M10 19v-3.96 3.15" /><path d="M7 19h5" /><rect width="6" height="10" x="16" y="12" rx="2" /></svg>
      </IconBtn>
      <IconBtn>
        <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10 12h11" /><path d="M10 18h11" /><path d="M10 6h11" /><path d="M4 10h2" /><path d="M4 6h1v4" /><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></svg>
      </IconBtn>
      <IconBtn>
        <span style={{ color: "#fff", fontSize: 14, fontWeight: 700, lineHeight: 1 }}>文<span style={{ fontSize: 10 }}>A</span></span>
      </IconBtn>

      {/* profile avatar */}
      <div style={{ width: 40, height: 40, borderRadius: 10, background: "linear-gradient(135deg, #B07CFF, #7C4DFF)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 19, fontWeight: 700, flexShrink: 0 }}>B</div>
    </div>
  </>
);
