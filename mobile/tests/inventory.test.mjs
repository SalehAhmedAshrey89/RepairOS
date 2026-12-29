import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateStockBalance } from '../.test-build/inventory.js';

test('stock receipts and issues produce non-negative balances', () => {
  assert.equal(calculateStockBalance(4, { direction: 'in', quantity: 3 }), 7);
  assert.equal(calculateStockBalance(4, { direction: 'out', quantity: 3 }), 1);
  assert.throws(
    () => calculateStockBalance(2, { direction: 'out', quantity: 3 }),
    /exceeds the available quantity/,
  );
});

test('stock count adjustments support a verified zero balance', () => {
  assert.equal(calculateStockBalance(5, { direction: 'adjust', countedQuantity: 0 }), 0);
  assert.throws(
    () => calculateStockBalance(5, { direction: 'adjust', countedQuantity: -1 }),
    RangeError,
  );
});
