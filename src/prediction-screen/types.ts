export interface PredictionOutcome {
  name: string;
  probability: number;
  color: string;
  image?: string;
}

export interface ChartPoint {
  t: number;
  values: number[];
}

export interface PredictionData {
  question: string;
  endDate: string;
  category: string;
  volume: string;
  icon: string;
  outcomes: PredictionOutcome[];
  chart: ChartPoint[];
  selectedTf: string;
  totalOutcomes?: number;
}
