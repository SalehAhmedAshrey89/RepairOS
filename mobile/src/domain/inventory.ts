export type StockMovement =
  | { direction: 'in'; quantity: number }
  | { direction: 'out'; quantity: number }
  | { direction: 'adjust'; countedQuantity: number };

export function calculateStockBalance(currentQuantity: number, movement: StockMovement): number {
  if (!Number.isFinite(currentQuantity) || currentQuantity < 0) {
    throw new RangeError('Current stock must be a finite non-negative quantity.');
  }

  if (movement.direction === 'adjust') {
    if (!Number.isFinite(movement.countedQuantity) || movement.countedQuantity < 0) {
      throw new RangeError('Counted stock must be a finite non-negative quantity.');
    }
    return movement.countedQuantity;
  }

  if (!Number.isFinite(movement.quantity) || movement.quantity <= 0) {
    throw new RangeError('Stock movement quantity must be finite and greater than zero.');
  }
  if (movement.direction === 'out' && movement.quantity > currentQuantity) {
    throw new RangeError('Stock issue exceeds the available quantity.');
  }

  const nextQuantity = movement.direction === 'in'
    ? currentQuantity + movement.quantity
    : currentQuantity - movement.quantity;
  if (!Number.isFinite(nextQuantity) || nextQuantity < 0) {
    throw new RangeError('Calculated stock balance is outside the supported numeric range.');
  }
  return nextQuantity;
}
