import React from "react";
import { Composition, Folder, Still } from "remotion";
import { vibeScreenMeta } from "./vibe-screen/VibeScreen";
import { vibeDesktopMeta } from "./vibe-desktop/VibeDesktop";
import { pumpFunScreenMeta } from "./pumpfun-screen/PumpFunScreen";
import { predictionScreenMeta } from "./prediction-screen/PredictionScreen";
import { polymarketMatchMeta, polymarketMatchStackedMeta } from "./polymarket-match/PolymarketMatch";
import { CARD_H, CARD_W } from "./vibe-cards/shared";
import { LiquidationMapCard } from "./vibe-cards/LiquidationMapCard";
import { BigLiquidationCard } from "./vibe-cards/BigLiquidationCard";
import { FundingArbCard } from "./vibe-cards/FundingArbCard";
import { SpotFundingCardUS } from "./vibe-cards/markets/us/SpotFundingCard";
// CJK cards lazy-loaded so their large Noto Sans font bundles only load when
// the user actually renders one (not during pump-video renders).
const SpotFundingCardCN = React.lazy(() =>
  import("./vibe-cards/markets/cn/SpotFundingCard").then((m) => ({ default: m.SpotFundingCardCN })),
);
const SpotFundingCardKR = React.lazy(() =>
  import("./vibe-cards/markets/kr/SpotFundingCard").then((m) => ({ default: m.SpotFundingCardKR })),
);
const SpotFundingCardJP = React.lazy(() =>
  import("./vibe-cards/markets/jp/SpotFundingCard").then((m) => ({ default: m.SpotFundingCardJP })),
);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="videos">
        {/* Vibe Desktop — the perps DEX desktop screen (2048×1072) */}
        <Composition
          id={vibeDesktopMeta.id}
          component={vibeDesktopMeta.component}
          durationInFrames={vibeDesktopMeta.durationInFrames}
          fps={vibeDesktopMeta.fps}
          width={vibeDesktopMeta.width}
          height={vibeDesktopMeta.height}
        />
        {/* Vibe Mobile — the Vibe app mobile/portrait screen */}
        <Composition
          id={vibeScreenMeta.id}
          component={vibeScreenMeta.component}
          durationInFrames={vibeScreenMeta.durationInFrames}
          fps={vibeScreenMeta.fps}
          width={vibeScreenMeta.width}
          height={vibeScreenMeta.height}
        />
        {/* TradingView / pump.fun-style mobile chart (1080×1920) */}
        <Composition
          id={pumpFunScreenMeta.id}
          component={pumpFunScreenMeta.component}
          durationInFrames={pumpFunScreenMeta.durationInFrames}
          fps={pumpFunScreenMeta.fps}
          width={pumpFunScreenMeta.width}
          height={pumpFunScreenMeta.height}
        />
        {/* Prediction market mobile screen (1080×1920) */}
        <Composition
          id={predictionScreenMeta.id}
          component={predictionScreenMeta.component}
          durationInFrames={predictionScreenMeta.durationInFrames}
          fps={predictionScreenMeta.fps}
          width={predictionScreenMeta.width}
          height={predictionScreenMeta.height}
        />
        {/* Polymarket match graphic (landscape, configurable score/text/chart) */}
        <Composition
          id={polymarketMatchMeta.id}
          component={polymarketMatchMeta.component}
          durationInFrames={polymarketMatchMeta.durationInFrames}
          fps={polymarketMatchMeta.fps}
          width={polymarketMatchMeta.width}
          height={polymarketMatchMeta.height}
        />
        {/* Polymarket match + goal photo below, stacked in one canvas */}
        <Composition
          id={polymarketMatchStackedMeta.id}
          component={polymarketMatchStackedMeta.component}
          durationInFrames={polymarketMatchStackedMeta.durationInFrames}
          fps={polymarketMatchStackedMeta.fps}
          width={polymarketMatchStackedMeta.width}
          height={polymarketMatchStackedMeta.height}
        />
      </Folder>
      <Folder name="vibe-cards">
        <Still
          id="LiquidationMap"
          component={LiquidationMapCard}
          width={CARD_W}
          height={CARD_H}
        />
        <Still
          id="BigLiquidation"
          component={BigLiquidationCard}
          width={CARD_W}
          height={CARD_H}
        />
        <Still
          id="FundingArb"
          component={FundingArbCard}
          width={CARD_W}
          height={CARD_H}
        />
        <Folder name="markets">
          <Still
            id="SpotFundingUS"
            component={SpotFundingCardUS}
            width={CARD_W}
            height={CARD_H}
          />
          <Still
            id="SpotFundingCN"
            component={SpotFundingCardCN}
            width={CARD_W}
            height={CARD_H}
          />
          <Still
            id="SpotFundingKR"
            component={SpotFundingCardKR}
            width={CARD_W}
            height={CARD_H}
          />
          <Still
            id="SpotFundingJP"
            component={SpotFundingCardJP}
            width={CARD_W}
            height={CARD_H}
          />
        </Folder>
      </Folder>
    </>
  );
};
