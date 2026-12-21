import assert from 'node:assert/strict';
import test from 'node:test';
import { boardStats, percentile } from '../.test-build/board.js';

const key = {
  model: 'Phone X',
  boardRevision: 'A1',
  testPoint: 'PP_VBAT',
  mode: 'DC voltage',
  boardState: 'powered',
  unit: 'V',
};

const sample = (value, overrides = {}) => ({
  value,
  verifiedGood: true,
  key: { ...key, ...overrides },
});

test('BoardView uses only verified samples matching the complete board key', () => {
  const result = boardStats(
    [
      sample(4.0),
      sample(4.1),
      sample(4.2),
      sample(4.3),
      sample(4.4),
      sample(40, { mode: 'resistance' }),
      sample(4100, { unit: 'mV' }),
      { ...sample(50), verifiedGood: false },
    ],
    key,
  );

  assert.equal(result.status, 'field_data');
  assert.equal(result.count, 5);
  assert.equal(result.median, 4.2);
});

test('BoardView reports insufficient data below five valid samples', () => {
  const result = boardStats([sample(1), sample(2), sample(3), sample(4)], key);
  assert.deepEqual(result, { status: 'insufficient', count: 4, median: null, p10: null, p90: null });
});

test('percentile rejects out-of-range values', () => {
  assert.throws(() => percentile([1, 2], 1.1), RangeError);
});
