import assert from 'node:assert/strict';
import test from 'node:test';
import { canParkCase, canTransitionTicket, hasCapability } from '../.test-build/workflow.js';

test('technicians can record repairs but only managers can release QC-passed work', () => {
  assert.equal(hasCapability('technician', 'measurements.record'), true);
  assert.equal(
    canTransitionTicket('qc', 'ready', {
      role: 'technician',
      qualityChecks: [{ required: true, result: 'pass' }],
    }).reason,
    'role_not_permitted',
  );
  assert.deepEqual(
    canTransitionTicket('qc', 'ready', {
      role: 'manager',
      qualityChecks: [{ required: true, result: 'pass' }],
    }),
    { allowed: true },
  );
});

test('repair cannot begin without recorded customer, warranty, or internal authorization', () => {
  assert.equal(
    canTransitionTicket('diagnosing', 'in_repair', { role: 'technician' }).reason,
    'repair_not_authorized',
  );
  assert.deepEqual(
    canTransitionTicket('diagnosing', 'in_repair', {
      role: 'technician',
      authorization: 'customer_approved',
    }),
    { allowed: true },
  );
});

test('failed or missing required QC checks block release', () => {
  assert.equal(
    canTransitionTicket('qc', 'ready', { role: 'owner' }).reason,
    'quality_checks_missing',
  );
  assert.equal(
    canTransitionTicket('qc', 'ready', {
      role: 'owner',
      qualityChecks: [{ required: true, result: 'fail' }],
    }).reason,
    'quality_checks_failed',
  );
});

test('cancellation is terminal, manager-owned, and requires a reason', () => {
  assert.equal(
    canTransitionTicket('diagnosing', 'cancelled', { role: 'manager' }).reason,
    'cancellation_reason_required',
  );
  assert.deepEqual(
    canTransitionTicket('diagnosing', 'cancelled', {
      role: 'manager',
      cancellationReason: 'Customer withdrew the repair',
    }),
    { allowed: true },
  );
  assert.equal(
    canTransitionTicket('delivered', 'in_repair', {
      role: 'owner',
      authorization: 'warranty',
    }).reason,
    'invalid_transition',
  );
});

test('parking a case requires a reviewable summary and next hypothesis', () => {
  assert.equal(
    canParkCase({ summary: 'Measured standby rail', exclusions: '', exclusionReasons: '', nextHypothesis: '' }),
    false,
  );
  assert.equal(
    canParkCase({
      summary: 'Measured standby rail',
      exclusions: 'Battery and connector',
      exclusionReasons: 'Both passed continuity checks',
      nextHypothesis: 'Inspect the enable path',
    }),
    true,
  );
});
