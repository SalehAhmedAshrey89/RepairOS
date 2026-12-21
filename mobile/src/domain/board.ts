export interface BoardSample {
  value: number;
  verifiedGood: boolean;
}

export function percentile(sortedValues: number[], percentileValue: number): number | null {
  if (!sortedValues.length) return null;
  const position = (sortedValues.length - 1) * percentileValue;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sortedValues[lower];
  const weight = position - lower;
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

export function boardStats(samples: BoardSample[]) {
  const values = samples
    .filter((sample) => sample.verifiedGood)
    .map((sample) => sample.value)
    .sort((a, b) => a - b);

  if (values.length < 5) {
    return { status: 'insufficient' as const, count: values.length, median: null, p10: null, p90: null };
  }

  return {
    status: 'field_data' as const,
    count: values.length,
    median: percentile(values, 0.5),
    p10: percentile(values, 0.1),
    p90: percentile(values, 0.9),
  };
}
