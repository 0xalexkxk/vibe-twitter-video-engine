import React from "react";
import { Img, staticFile } from "remotion";
import { C, FONT_UI } from "../vibe-screen/theme";

/** One open-position row — replicated 1:1 from the live Vibe Positions panel
 *  (inspected on a real open BONK position): 52px row, 20px avatar, 12px/700
 *  text throughout, 11px id, ~10.5px secondary. Columns are spread to match the
 *  real proportions on this wider (2048) composition; font sizes are the real
 *  fixed px (the panel scales with width, text does not). */
export interface PositionData {
  pair: string;
  coinIcon?: string | null;
  side: "long" | "short";
  leverage: number;
  sizeTokens: number;
  sizeUsd: number;
  marginUsd: number;
  openPrice: number;
  lastPrice: number;
  liqPrice: number;
  pnlUsd: number;
  pnlPct: number;
}

// The table (headers + row + cells) is INSET by this much so the Position
// column aligns with the chart's left edge / the "Positions" tab (~x80), instead
// of sticking out to the left. The bg box still covers the full empty-state area.
const INSET = 54;
// Column left-edges (px) RELATIVE TO THE INSET — proportions from the real row
// (live offsets ×1.44 to this wider panel). Position 12 → absolute ~x80.
const COL = {
  position: 12,
  size: 222,
  margin: 412,
  open: 572,
  last: 760,
  liq: 918,
  pnl: 1076,
  tpsl: 1266,
};

const fmtPrice = (v: number) => {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  if (v < 1) return `$${v.toFixed(6)}`;
  return `$${v.toFixed(4)}`;
};
const fmtNum = (v: number, dp = 4) => {
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
};
const fmtUsd = (v: number, dp = 2) =>
  `$${v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;

// Exact Vibe row icons (16×16 viewBox, filled) pulled from the live DOM.
const NukeIcon: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} style={{ display: "block", flexShrink: 0 }}>
    <path d="M6.98013 5.71587C6.36663 6.06195 5.95764 6.70468 5.95764 7.42157H2.27669C1.81657 7.42157 1.43313 7.07549 1.50982 6.65524C1.71432 4.90009 2.66012 3.39215 4.04048 2.37861C4.39835 2.13141 4.90959 2.25501 5.13965 2.62581L6.98013 5.71587Z" />
    <path d="M8.00261 9.39921C8.36049 9.39921 8.71836 9.32505 9.0251 9.152L10.8656 12.2421C11.0701 12.6129 10.9423 13.1073 10.5333 13.2556C9.74084 13.577 8.89729 13.75 8.00261 13.75C7.08238 13.75 6.23882 13.577 5.4464 13.2556C5.0374 13.1073 4.90959 12.6129 5.13965 12.2421L6.98013 9.152C7.26131 9.32505 7.61918 9.39921 8.00261 9.39921Z" />
    <path d="M13.7285 7.42157H10.0476C10.0476 6.70468 9.61303 6.06195 9.0251 5.71587L10.8656 2.62581C11.0701 2.25501 11.5813 2.13141 11.9392 2.37861C13.3195 3.39215 14.2653 4.90009 14.4954 6.65524C14.5465 7.07549 14.1631 7.42157 13.7285 7.42157Z" />
    <circle cx="8" cy="7.42" r="1.18" />
  </svg>
);
// SettingsGear1 from the live DOM — the TP/SL "settings" glyph (a hexagon with a
// centre hole). Sits in a #212A50 button to the RIGHT of the two TP/SL dashes.
const GearIcon: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} style={{ display: "block", flexShrink: 0 }}>
    <path fillRule="evenodd" clipRule="evenodd" d="M2 5.77999C2 5.05744 2.38973 4.39107 3.01949 4.03683L7.01947 1.78687C7.62833 1.44442 8.37167 1.44442 8.98053 1.78688L12.9805 4.03685C13.6103 4.39108 14 5.05746 14 5.78001V10.2204C14 10.9429 13.6103 11.6093 12.9805 11.9635L8.98047 14.2135C8.37167 14.5559 7.62833 14.5559 7.01953 14.2135L3.01954 11.9637C2.38975 11.6095 2 10.9431 2 10.2205V5.77999ZM5.66669 8.00008C5.66669 6.71142 6.71133 5.66675 8 5.66675C9.28867 5.66675 10.3333 6.71142 10.3333 8.00008C10.3333 9.28875 9.28867 10.3334 8 10.3334C6.71133 10.3334 5.66669 9.28875 5.66669 8.00008Z" />
  </svg>
);
const InfoIcon: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} style={{ display: "block", flexShrink: 0 }}>
    <path d="M8.00065 1.33325C4.31875 1.33325 1.33398 4.31802 1.33398 7.99992C1.33398 11.6818 4.31875 14.6666 8.00065 14.6666C11.6825 14.6666 14.6673 11.6818 14.6673 7.99992C14.6673 4.31802 11.6825 1.33325 8.00065 1.33325ZM6.66732 7.33325C6.66732 6.96505 6.96578 6.66658 7.33398 6.66658H8.00065C8.36885 6.66658 8.66732 6.96505 8.66732 7.33325V10.6666C8.66732 11.0348 8.36885 11.3333 8.00065 11.3333C7.63245 11.3333 7.33398 11.0348 7.33398 10.6666V7.99992C6.96578 7.99992 6.66732 7.70145 6.66732 7.33325ZM8.00065 4.66658C7.63245 4.66658 7.33398 4.96507 7.33398 5.33325C7.33398 5.70144 7.63245 5.99992 8.00065 5.99992C8.36885 5.99992 8.66732 5.70144 8.66732 5.33325C8.66732 4.96507 8.36885 4.66658 8.00065 4.66658Z" />
  </svg>
);
const CloseIcon: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} style={{ display: "block", flexShrink: 0 }}>
    <path d="M2.74408 2.74408C3.06951 2.41864 3.59715 2.41864 3.92259 2.74408L8 6.82147L12.0774 2.74408C12.4029 2.41864 12.9305 2.41864 13.2559 2.74408C13.5813 3.06951 13.5813 3.59715 13.2559 3.92259L9.17853 8L13.2559 12.0774C13.5813 12.4029 13.5813 12.9305 13.2559 13.2559C12.9305 13.5813 12.4029 13.5813 12.0774 13.2559L8 9.17853L3.92259 13.2559C3.59715 13.5813 3.06951 13.5813 2.74408 13.2559C2.41864 12.9305 2.41864 12.4029 2.74408 12.0774L6.82147 8L2.74408 3.92259C2.41864 3.59715 2.41864 3.06951 2.74408 2.74408Z" />
  </svg>
);

// The live row's action button ("VibecapsPositionActionButton") — a 24×24
// #212A50 rounded square holding a 14px white icon. Shared by the TP/SL gear and
// the info / close / nuke actions.
const ACTION_BTN: React.CSSProperties = {
  width: 24,
  height: 24,
  borderRadius: 6,
  background: C.panelLine,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

// Real values: headers 12px/700 muted; cell values 12px/700 white.
const HeadCell: React.FC<{ x: number; children: React.ReactNode }> = ({ x, children }) => (
  <span style={{ position: "absolute", left: x, whiteSpace: "nowrap", color: C.textMute, fontFamily: FONT_UI, fontSize: 12, fontWeight: 700 }}>
    {children}
  </span>
);
const Cell: React.FC<{ x: number; top: number; children: React.ReactNode; color?: string }> = ({
  x,
  top,
  children,
  color = C.text,
}) => (
  <span style={{ position: "absolute", left: x, top, whiteSpace: "nowrap", color, fontFamily: FONT_UI, fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
    {children}
  </span>
);

export const DesktopPositions: React.FC<{
  box: { left: number; top: number; width: number; height: number };
  pos: PositionData;
}> = ({ box, pos }) => {
  const profit = pos.pnlUsd >= 0;
  const pnlColor = profit ? C.blue : C.pink;
  const sideColor = pos.side === "long" ? C.blue : C.pink;
  const ROW_TOP = 44;
  const ROW_H = 52; // real row height
  const cellTop = 20; // single-line cell y (≈ vertical center of 12px text in 52px row)

  return (
    <div style={{ position: "absolute", ...box, background: "#080D28", fontFamily: FONT_UI }}>
      {/* column headers (inset to align with the chart/tab) */}
      <div style={{ position: "absolute", left: INSET, top: 14, height: 14, width: 1585 }}>
        <HeadCell x={COL.position}>Position</HeadCell>
        <HeadCell x={COL.size}>Position Size</HeadCell>
        <HeadCell x={COL.margin}>Margin</HeadCell>
        <HeadCell x={COL.open}>Open Price</HeadCell>
        <HeadCell x={COL.last}>Last Price</HeadCell>
        <HeadCell x={COL.liq}>Liquidation Price</HeadCell>
        <HeadCell x={COL.pnl}>Unrealized P&amp;L</HeadCell>
        <HeadCell x={COL.tpsl}>TP/SL</HeadCell>
      </div>

      {/* Nuke All button (top-right) — nuke (radiation) icon + text (the live
          button DOES have this icon). */}
      <div style={{ position: "absolute", right: 10, top: 6, background: "#212A50", border: `1px solid ${C.panelLine}`, borderRadius: 6, padding: "5px 9px", color: C.text, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
        <NukeIcon size={12} color="#fff" />
        Nuke All
      </div>

      {/* position row (inset so the bar + content align with the chart/tab) */}
      <div style={{ position: "absolute", left: INSET, top: ROW_TOP, height: ROW_H, width: 1585, background: "#181F46", borderRadius: 10, border: `1px solid ${C.panelLine}` }}>
        {/* Position: icon + pair + side/leverage */}
        <div style={{ position: "absolute", left: COL.position, top: 9, display: "flex", alignItems: "center", gap: 7 }}>
          {pos.coinIcon ? (
            <Img src={staticFile(pos.coinIcon)} style={{ width: 20, height: 20, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
          ) : (
            <div style={{ width: 20, height: 20, borderRadius: 10, background: "#E8A33D" }} />
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ color: C.text, fontSize: 12, fontWeight: 700 }}>{pos.pair}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke={sideColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, display: "block" }}>
                {pos.side === "long" ? (
                  <>
                    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                    <polyline points="16 7 22 7 22 13" />
                  </>
                ) : (
                  <>
                    <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
                    <polyline points="16 17 22 17 22 11" />
                  </>
                )}
              </svg>
              <span style={{ background: C.blueBtn, color: "#fff", fontSize: 10.5, fontWeight: 700, padding: "1px 5px", borderRadius: 3 }}>{pos.leverage}x</span>
              <span style={{ color: C.textMute, fontSize: 11, fontWeight: 700 }}>7712</span>
            </span>
          </div>
        </div>

        {/* Size */}
        <div style={{ position: "absolute", left: COL.size, top: 11, display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ color: C.text, fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmtNum(pos.sizeTokens, pos.sizeTokens >= 1000 ? 2 : 4)} {pos.pair.split("/")[0]}</span>
          <span style={{ color: C.textMute, fontSize: 10.5, fontVariantNumeric: "tabular-nums" }}>{fmtUsd(pos.sizeUsd)}</span>
        </div>

        {/* Margin + edit pencil */}
        <div style={{ position: "absolute", left: COL.margin, top: 9, display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ color: C.text, fontSize: 12, fontWeight: 700 }}>{fmtUsd(pos.marginUsd)}</span>
            <span style={{ color: C.textMute, fontSize: 10.5 }}>Isolated</span>
          </div>
          <div style={{ width: 17, height: 17, borderRadius: 4, background: C.panel2, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke="#C4CAEA" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          </div>
        </div>

        <Cell x={COL.open} top={cellTop}>{fmtPrice(pos.openPrice)}</Cell>
        <Cell x={COL.last} top={cellTop}>{fmtPrice(pos.lastPrice)}</Cell>
        <Cell x={COL.liq} top={cellTop}>{fmtPrice(pos.liqPrice)}</Cell>

        {/* PnL (live) */}
        <div style={{ position: "absolute", left: COL.pnl, top: 11, display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ color: pnlColor, fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {profit ? "+" : "-"}{Math.abs(pos.pnlUsd) >= 1 ? fmtUsd(Math.abs(pos.pnlUsd)) : `$${Math.abs(pos.pnlUsd).toFixed(4)}`}
            </span>
            <svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke={C.textMute} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
          </span>
          <span style={{ color: pnlColor, fontSize: 10.5, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
            ({profit ? "+" : ""}{pos.pnlPct.toFixed(2)}%)
          </span>
        </div>

        {/* TP/SL — two stacked em-dashes (TP blue, SL pink) = "not set", then the
            settings/gear button to their RIGHT. Exact from the live row. */}
        <div style={{ position: "absolute", left: COL.tpsl, top: 0, height: ROW_H, display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ color: C.blue, fontSize: 12, fontWeight: 700, lineHeight: "16px" }}>—</span>
            <span style={{ color: C.pink, fontSize: 12, fontWeight: 700, lineHeight: "16px" }}>—</span>
          </div>
          <div style={ACTION_BTN}>
            <GearIcon size={14} color="#fff" />
          </div>
        </div>

        {/* row actions — info / close / nuke. Same #212A50 24×24 r6 button as the
            gear (all are the live "VibecapsPositionActionButton"), white icons. */}
        <div style={{ position: "absolute", left: 1410, top: cellTop - 9, display: "flex", alignItems: "center", gap: 6 }}>
          <div style={ACTION_BTN}><InfoIcon size={14} color="#fff" /></div>
          <div style={ACTION_BTN}><CloseIcon size={13} color="#fff" /></div>
          <div style={ACTION_BTN}><NukeIcon size={14} color="#fff" /></div>
        </div>
      </div>
    </div>
  );
};
