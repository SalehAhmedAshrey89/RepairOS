import assert from 'node:assert/strict';
import test from 'node:test';
import { validateMeasurement } from '../.test-build/measurements.js';

const validMeasurement = {
  model: 'Phone X',
  boardRevision: 'A1',
  testPoint: 'PP_VBAT',
  mode: 'DC voltage',
  boardState: 'powered',
  tool: 'DMM-01',
  conditions: 'Room temperature, battery isolated',
  value: 4.1,
  unit: 'V',
  measuredAt: '2026-12-21T00:00:00.000Z',
};

test('measurement validation accepts complete records and signed readings', () => {
  assert.equal(validateMeasurement(validMeasurement), null);
  assert.equal(validateMeasurement({ ...validMeasurement, value: -0.3 }), null);
});

test('measurement validation rejects missing context, non-finite values, and invalid timestamps', () => {
  assert.match(validateMeasurement({ ...validMeasurement, tool: '  ' }), /نموذج اللوحة/);
  assert.match(validateMeasurement({ ...validMeasurement, value: Number.POSITIVE_INFINITY }), /محدود/);
  assert.match(validateMeasurement({ ...validMeasurement, measuredAt: 'not-a-date' }), /وقت القياس/);
});
