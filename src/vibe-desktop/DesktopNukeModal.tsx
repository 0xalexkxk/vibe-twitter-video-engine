import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT_UI } from "../vibe-screen/theme";

/**
 * "Nuke position" confirmation modal — replicated 1:1 from the live Vibe DEX
 * (inspected on a real open position: clicking the row's nuke icon opens this
 * dialog). Every value is a prop (see {@link NukeModalData}) so the content can
 * be re-skinned for any token / position later without touching layout.
 *
 * Ground-truth styling (live, fixed px): backdrop rgba(30,36,67,.75); panel
 * #090e25 r16 419×357 pad24; title 18/700; warning 15/700 + 13/700 muted; info
 * card #19203f r12 pad16 (13/700 rows, muted labels, Current Price + P&L
 * coloured); leverage badge #185dfd r4; buttons #212a50 / #185dfd 180×40 r10.
 */
export interface NukeModalData {
  symbol: string;
  avatar?: string | null;
  openPrice: number;
  currentPrice: number;
  /** signed: ≥0 profit (blue, "Estimated Profit"), <0 loss (pink, "Estimated Loss") */
  pnlUsd: number;
  priceImpactPct: number;
  leverage: number;
  feeUsd: number;
}

const fmtPrice = (v: number) => {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  if (v < 1) return `$${v.toFixed(6)}`;
  return `$${v.toFixed(4)}`;
};
const fmtUsd = (v: number) => {
  const a = Math.abs(v);
  return a >= 1
    ? `$${a.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `$${a.toFixed(4)}`;
};

const Row: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color = "#fff" }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
    <span style={{ color: C.textMute, fontSize: 13, fontWeight: 700 }}>{label}</span>
    <span style={{ color, fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{value}</span>
  </div>
);

export const DesktopNukeModal: React.FC<{ data: NukeModalData; openFrame: number }> = ({ data, openFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame - openFrame;
  if (t < 0) return null;

  const profit = data.pnlUsd >= 0;
  const pnlColor = profit ? C.blue : C.pink;

  // Entrance: backdrop fades, panel scales + fades in like a real dialog open.
  const back = interpolate(t, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const appear = spring({ frame: t, fps, config: { damping: 18, stiffness: 190, mass: 0.7 } });
  const scale = interpolate(appear, [0, 1], [0.92, 1]);
  const opacity = interpolate(t, [0, 7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `rgba(30,36,67,${0.75 * back})`,
        backdropFilter: `blur(${3 * back}px)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_UI,
      }}
    >
      <div
        style={{
          width: 419,
          background: "#090E25",
          borderRadius: 16,
          padding: 24,
          display: "flex",
          flexDirection: "column",
          color: C.text,
          opacity,
          transform: `scale(${scale})`,
        }}
      >
        {/* Title + close */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <span style={{ color: "#fff", fontSize: 18, fontWeight: 700 }}>Nuke {data.symbol} Position?</span>
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={C.textMute} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", marginTop: 3 }}>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </div>

        {/* Warning */}
        <span style={{ color: "#fff", fontSize: 15, fontWeight: 700, marginTop: 16 }}>
          This will instantly close 100% of your position
        </span>
        <span style={{ color: C.textMute, fontSize: 13, fontWeight: 700, marginTop: 4 }}>
          This action cannot be undone
        </span>

        {/* Info card */}
        <div style={{ marginTop: 19, background: "#19203F", borderRadius: 12, padding: 16, display: "flex", gap: 14 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
            <Row label="Open Price" value={fmtPrice(data.openPrice)} />
            <Row label="Current Price" value={fmtPrice(data.currentPrice)} color={C.blue} />
            <Row
              label={profit ? "Estimated Profit" : "Estimated Loss"}
              value={`${profit ? "+" : "-"}${fmtUsd(data.pnlUsd)}`}
              color={pnlColor}
            />
            <Row label="Price Impact" value={`${data.priceImpactPct.toFixed(2)}%`} />
          </div>

          {/* divider + token avatar / leverage badge */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, paddingLeft: 14, borderLeft: "1px solid rgba(255,255,255,0.08)" }}>
            {data.avatar ? (
              <Img src={staticFile(data.avatar)} style={{ width: 32, height: 32, borderRadius: 16, objectFit: "cover" }} />
            ) : (
              <div style={{ width: 32, height: 32, borderRadius: 16, background: "#E8A33D" }} />
            )}
            <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={pnlColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
                {profit ? (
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
              <span style={{ background: C.blueBtn, color: "#fff", fontSize: 12, fontWeight: 700, padding: "1px 5px", borderRadius: 4, fontVariantNumeric: "tabular-nums" }}>
                {data.leverage.toFixed(2)}x
              </span>
            </span>
          </div>
        </div>

        {/* Fee */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textMute, fontSize: 13, fontWeight: 700 }}>
            Fee
            <svg width={13} height={13} viewBox="0 0 16 16" fill={C.textMute} style={{ display: "block" }}>
              <path d="M8.00065 1.33325C4.31875 1.33325 1.33398 4.31802 1.33398 7.99992C1.33398 11.6818 4.31875 14.6666 8.00065 14.6666C11.6825 14.6666 14.6673 11.6818 14.6673 7.99992C14.6673 4.31802 11.6825 1.33325 8.00065 1.33325ZM6.66732 7.33325C6.66732 6.96505 6.96578 6.66658 7.33398 6.66658H8.00065C8.36885 6.66658 8.66732 6.96505 8.66732 7.33325V10.6666C8.66732 11.0348 8.36885 11.3333 8.00065 11.3333C7.63245 11.3333 7.33398 11.0348 7.33398 10.6666V7.99992C6.96578 7.99992 6.66732 7.70145 6.66732 7.33325ZM8.00065 4.66658C7.63245 4.66658 7.33398 4.96507 7.33398 5.33325C7.33398 5.70144 7.63245 5.99992 8.00065 5.99992C8.36885 5.99992 8.66732 5.70144 8.66732 5.33325C8.66732 4.96507 8.36885 4.66658 8.00065 4.66658Z" />
            </svg>
          </span>
          <span style={{ color: "#fff", fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>~{fmtUsd(data.feeUsd)}</span>
        </div>

        {/* Buttons */}
        <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
          <div style={{ flex: 1, height: 40, borderRadius: 10, background: "#212A50", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, fontWeight: 700 }}>
            Cancel
          </div>
          <div style={{ flex: 1, height: 40, borderRadius: 10, background: "#185DFD", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, fontWeight: 700 }}>
            Yes, Nuke it!
          </div>
        </div>
      </div>
    </div>
  );
};
