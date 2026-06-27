import React from "react";
import { Img, staticFile } from "remotion";
import { C, FONT_UI } from "../vibe-screen/theme";

/**
 * Connected trading panel — covers the baked "Connect wallet / Get started"
 * card on the right with the live, funded state: a Smash button, the Est.
 * price rows, Deposit/Withdraw, and a Perps Overview (Balance + Unrealized PNL).
 * Background is C.panel (#0D1435, the right-panel fill) so it hides the card
 * seamlessly. Coordinates are composition px on the 2048-wide baseplate.
 */

const fmtUsd = (v: number, dp = 2) =>
  `$${v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
const fmtPrice = (v: number) =>
  v >= 1e6
    ? `$${(v / 1e6).toFixed(2)}M`
    : v >= 1e3
      ? `$${(v / 1e3).toFixed(1)}K`
      : v < 1
        ? `$${v.toFixed(6)}`
        : `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const DesktopTradePanel: React.FC<{
  box: { left: number; top: number; width: number };
  symbol: string;
  avatar: string;
  price: number;
  balance: number;
  pnlUsd: number;
}> = ({ box, symbol, avatar, price, balance, pnlUsd }) => {
  const pnlColor = pnlUsd >= 0 ? C.blue : C.pink;
  const PAD = 0; // content already aligned to the baked order-entry column
  const W = box.width;
  const rows: [string, string, string?][] = [
    ["Est. Market Price", fmtPrice(price), C.blue],
    ["Est. Open Price", fmtPrice(price)],
    ["Price Impact", "0.04%"],
    ["Est. Liquidation Price", fmtPrice(price * 0.9525)],
    ["Maintenance Margin (CVA)", fmtUsd(balance * 0.05)],
    ["Fee", fmtUsd(balance * 0.0008)],
  ];

  return (
    <div
      style={{
        position: "absolute",
        left: box.left,
        top: box.top,
        width: W,
        height: 470,
        background: C.panel,
        fontFamily: FONT_UI,
        paddingLeft: PAD,
        paddingRight: PAD,
      }}
    >
      {/* Smash {token} Up! */}
      <div style={{ width: W, height: 44, borderRadius: 10, background: C.blueBtn, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        <span style={{ color: "#fff", fontSize: 14, fontWeight: 700 }}>Smash</span>
        {/* the live site puts the token's own icon here (/api/token-icon), 20px round */}
        <Img src={staticFile(avatar)} style={{ width: 20, height: 20, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
        <span style={{ color: "#fff", fontSize: 14, fontWeight: 700 }}>{symbol} Up!</span>
      </div>

      {/* Est. price rows */}
      <div style={{ marginTop: 16 }}>
        {rows.map(([label, val, color], i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 27 }}>
            <span style={{ color: C.textMute, fontSize: 13, fontWeight: 700 }}>{label}</span>
            <span style={{ color: color ?? C.text, fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{val}</span>
          </div>
        ))}
      </div>

      {/* Deposit / Withdraw */}
      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        <div style={{ flex: 1, height: 42, borderRadius: 10, background: C.blueBtn, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 14, fontWeight: 600 }}>
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
          Deposit
        </div>
        <div style={{ flex: 1, height: 42, borderRadius: 10, background: C.panel2, color: C.text, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 14, fontWeight: 600 }}>
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
          Withdraw
        </div>
      </div>

      {/* Perps Overview */}
      <div style={{ marginTop: 20 }}>
        <span style={{ color: "#fff", fontSize: 14, fontWeight: 700 }}>Perps Overview</span>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 13, height: 22 }}>
          <span style={{ color: C.textMute, fontSize: 13, fontWeight: 700 }}>Balance</span>
          <span style={{ color: "#fff", fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmtUsd(balance)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 7, height: 22 }}>
          <span style={{ color: C.textMute, fontSize: 13, fontWeight: 700 }}>Unrealized PNL</span>
          <span style={{ color: pnlColor, fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
            {pnlUsd >= 0 ? "+" : "-"}{fmtUsd(Math.abs(pnlUsd))}
          </span>
        </div>
      </div>
    </div>
  );
};
