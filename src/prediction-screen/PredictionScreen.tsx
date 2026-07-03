import React, { useMemo } from "react";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { FONT_READY, P, W, H, FPS } from "./theme";
import { PredictionHeader } from "./PredictionHeader";
import { PredictionChart } from "./PredictionChart";
import { ChartToolbar } from "./ChartToolbar";
import { OutcomeList } from "./OutcomeList";
import { PredictButton } from "./PredictButton";
import { PREDICTION_DATA, CHART_WINDOW, SCROLL_SPEED } from "./data";
import { CHART_H } from "./PredictionChart";

const DURATION = FPS * 10;
const MAX_VISIBLE = 5;
const HEADER_H = 175;
const TOOLBAR_H = 55;
const ROW_H_MAX = 112;

export const PredictionScreen: React.FC = () => {
  const [handle] = React.useState(() => delayRender("inter-font"));
  React.useEffect(() => {
    FONT_READY().then(() => continueRender(handle));
  }, [handle]);

  const frame = useCurrentFrame();
  const data = PREDICTION_DATA;
  const showCount = Math.min(data.outcomes.length, MAX_VISIBLE);
  const rowH = ROW_H_MAX;
  const moreCount = (data.totalOutcomes ?? data.outcomes.length) - showCount;
  const hasMore = moreCount > 0;
  const listH = (showCount + (hasMore ? 1 : 0)) * rowH;

  const currentIdx = Math.min(
    frame * SCROLL_SPEED + CHART_WINDOW - 1,
    data.chart.length - 1,
  );
  const currentValues = data.chart[currentIdx].values;

  const smoothPositions = useMemo(() => {
    const n = data.outcomes.length;
    const LERP = 0.16;
    let pos = Array.from({ length: n }, (_, i) => i * rowH);
    const result: number[][] = [];

    for (let f = 0; f < DURATION; f++) {
      const idx = Math.min(f * SCROLL_SPEED + CHART_WINDOW - 1, data.chart.length - 1);
      const vals = data.chart[idx].values;
      const sorted = vals
        .map((v, i) => ({ v, i }))
        .sort((a, b) => b.v - a.v);
      const target = new Array(n).fill(0);
      sorted.forEach((item, rank) => {
        target[item.i] = Math.min(rank, showCount - 1) * rowH;
      });
      pos = pos.map((p, i) => p + (target[i] - p) * LERP);
      result.push([...pos]);
    }
    return result;
  }, [rowH, showCount]);

  const { visibleOutcomes, visibleValues, visiblePositions } = useMemo(() => {
    const ranked = currentValues
      .map((v, i) => ({ v, i }))
      .sort((a, b) => b.v - a.v);
    const topIndices = ranked.slice(0, showCount).map((r) => r.i);

    const fp = smoothPositions[frame] ?? smoothPositions[smoothPositions.length - 1];
    const maxY = (showCount - 1) * rowH;
    const items = topIndices.map((i) => ({ i, y: Math.min(fp[i], maxY) }));
    items.sort((a, b) => a.y - b.y);
    for (let k = 1; k < items.length; k++) {
      if (items[k].y - items[k - 1].y < rowH * 0.9) {
        items[k].y = items[k - 1].y + rowH;
      }
    }
    if (items.length > 0 && items[items.length - 1].y > maxY) {
      items[items.length - 1].y = maxY;
      for (let k = items.length - 2; k >= 0; k--) {
        if (items[k + 1].y - items[k].y < rowH * 0.9) {
          items[k].y = items[k + 1].y - rowH;
        }
      }
    }
    const posMap = new Map(items.map((p) => [p.i, p.y]));

    return {
      visibleOutcomes: topIndices.map((i) => data.outcomes[i]),
      visibleValues: topIndices.map((i) => currentValues[i]),
      visiblePositions: topIndices.map((i) => posMap.get(i)!),
    };
  }, [frame, currentValues, rowH, showCount, smoothPositions]);

  return (
    <AbsoluteFill style={{ background: P.bg }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: H,
          width: W,
        }}
      >
        <PredictionHeader data={data} />
        <PredictionChart
          chart={data.chart}
          outcomes={data.outcomes}
          width={W}
        />
        <ChartToolbar volume={data.volume} selectedTf={data.selectedTf} />
        <OutcomeList
          outcomes={visibleOutcomes}
          currentValues={visibleValues}
          rowPositions={visiblePositions}
          rowH={rowH}
          listH={listH}
          moreCount={hasMore ? moreCount : undefined}
          morePercent={hasMore ? Math.max(0, 100 - visibleValues.reduce((a, b) => a + b, 0)) : undefined}
        />
        <div style={{ flex: 1 }} />
        <PredictButton />
      </div>
    </AbsoluteFill>
  );
};

export const predictionScreenMeta = {
  id: "PredictionScreen",
  component: PredictionScreen,
  durationInFrames: DURATION,
  fps: FPS,
  width: W,
  height: H,
};
