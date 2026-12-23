export interface BoardSample {
  value: number;
  verifiedGood: boolean;
  key: BoardMatchKey;
}

export interface BoardMatchKey {
  model: string;
  boardRevision: string;
  testPoint: string;
  mode: string;
  boardState: string;
  unit: string;
}

export interface BoardGroupSummary {
  key: BoardMatchKey;
  stats: ReturnType<typeof boardStats>;
}

export function groupBoardSamples(samples: BoardSample[]): BoardGroupSummary[] {
  const groups = new Map<string, { key: BoardMatchKey; samples: BoardSample[] }>();

  for (const sample of samples) {
    const key = sample.key;
    const groupId = JSON.stringify([
      key.model,
      key.boardRevision,
      key.testPoint,
      key.mode,
      key.boardState,
      key.unit,
    ]);
    const group = groups.get(groupId);
    if (group) {
      group.samples.push(sample);
    } else {
      groups.set(groupId, { key, samples: [sample] });
    }
  }

  return [...groups.values()].map(({ key, samples: groupSamples }) => ({
    key,
    stats: boardStats(groupSamples, key),
  }));
}

export function percentile(sortedValues: number[], percentileValue: number): number | null {
  if (percentileValue < 0 || percentileValue > 1) {
    throw new RangeError('Percentile must be between 0 and 1.');
  }
  if (!sortedValues.length) return null;
  const position = (sortedValues.length - 1) * percentileValue;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sortedValues[lower];
  const weight = position - lower;
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

export function boardStats(samples: BoardSample[], key: BoardMatchKey) {
  const values = samples
    .filter(
      (sample) =>
        sample.verifiedGood &&
        Number.isFinite(sample.value) &&
        sample.key.model === key.model &&
        sample.key.boardRevision === key.boardRevision &&
        sample.key.testPoint === key.testPoint &&
        sample.key.mode === key.mode &&
        sample.key.boardState === key.boardState &&
        sample.key.unit === key.unit,
    )
    .map((sample) => sample.value)
    .sort((a, b) => a - b);

  if (values.length < 5) {
    return {
      status: 'insufficient' as const,
      count: values.length,
      median: null,
      p10: null,
      p90: null,
    };
  }

  return {
    status: 'field_data' as const,
    count: values.length,
    median: percentile(values, 0.5),
    p10: percentile(values, 0.1),
    p90: percentile(values, 0.9),
  };
}
