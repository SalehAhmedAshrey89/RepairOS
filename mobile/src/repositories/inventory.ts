import { withTransaction } from '../db/database';
import { calculateStockBalance, type StockMovement } from '../domain/inventory';
import {
  hasCapability,
  isOperatorRole,
  type OperatorRole,
} from '../domain/workflow';

export type StockOperation =
  | { direction: 'in'; quantity: number; unitCost: number }
  | { direction: 'out'; quantity: number; ticketId: string }
  | { direction: 'adjust'; countedQuantity: number };

export interface PostStockMovementRequest {
  movementId: string;
  itemId: string;
  operatorId: string;
  reason: string;
  operation: StockOperation;
  costItemId?: string;
  costKind?: 'part' | 'consumable';
}

export function postStockMovement(request: PostStockMovementRequest): number {
  return withTransaction((db) => {
    if (!request.movementId.trim() || !request.itemId.trim() || !request.operatorId.trim()) {
      throw new Error('Movement, item, and operator identifiers are required.');
    }
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      request.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role)) {
      throw new Error('An active operator profile is required for stock operations.');
    }
    const role: OperatorRole = operator.role;
    const capability = request.operation.direction === 'out' ? 'inventory.consume' : 'inventory.manage';
    if (!hasCapability(role, capability)) {
      throw new Error(`The ${role} role cannot perform this stock operation.`);
    }
    if (!request.reason.trim()) {
      throw new Error('A stock movement reason is required.');
    }

    const item = db.getFirstSync<{ quantity: number; unit: string; unit_cost: number }>(
      'SELECT quantity, unit, unit_cost FROM inventory_items WHERE id = ?',
      request.itemId,
    );
    if (!item) {
      throw new Error(`Inventory item ${request.itemId} was not found.`);
    }
    if (!item.unit.trim() || !Number.isFinite(item.unit_cost) || item.unit_cost < 0) {
      throw new Error(`Inventory item ${request.itemId} has invalid unit or cost data.`);
    }

    if (
      request.operation.direction === 'in' &&
      (!Number.isFinite(request.operation.unitCost) || request.operation.unitCost < 0)
    ) {
      throw new RangeError('Received unit cost must be finite and non-negative.');
    }
    const stockIssue = request.operation.direction === 'out' ? request.operation : null;
    if (stockIssue && (!stockIssue.ticketId || !request.costItemId || !request.costKind)) {
      throw new Error('Issuing stock requires a ticket and a linked recorded cost item.');
    }

    const movement: StockMovement =
      request.operation.direction === 'adjust'
        ? { direction: 'adjust', countedQuantity: request.operation.countedQuantity }
        : { direction: request.operation.direction, quantity: request.operation.quantity };
    const nextQuantity = calculateStockBalance(item.quantity, movement);
    const movementQuantity =
      movement.direction === 'adjust'
        ? Math.abs(nextQuantity - item.quantity)
        : movement.quantity;
    const unitCost =
      request.operation.direction === 'in' ? request.operation.unitCost : item.unit_cost;
    const ticketId = stockIssue?.ticketId ?? null;
    const countedQuantity = request.operation.direction === 'adjust' ? nextQuantity : null;

    db.runSync(
      `INSERT INTO stock_movements (
         id, item_id, ticket_id, direction, quantity, unit_cost, reason,
         counted_quantity, recorded_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      request.movementId,
      request.itemId,
      ticketId,
      movement.direction,
      movementQuantity,
      unitCost,
      request.reason.trim(),
      countedQuantity,
      request.operatorId,
    );

    if (stockIssue) {
      const ticket = db.getFirstSync<{ status: string; archived_at: string | null }>(
        'SELECT status, archived_at FROM repair_tickets WHERE id = ?',
        stockIssue.ticketId,
      );
      if (!ticket || ticket.archived_at || ticket.status !== 'in_repair') {
        throw new Error('Parts can only be issued against an active in-repair ticket.');
      }
      const costItemId = request.costItemId;
      const costKind = request.costKind;
      if (!costItemId || !costKind) {
        throw new Error('A cost record is required for every stock issue.');
      }

      db.runSync(
        `INSERT INTO ticket_cost_items (
           id, ticket_id, inventory_item_id, kind, description, quantity, unit,
           unit_cost, source_event_id, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        costItemId,
        stockIssue.ticketId,
        request.itemId,
        costKind,
        `${request.reason.trim()} (${request.movementId})`,
        stockIssue.quantity,
        item.unit,
        item.unit_cost,
        request.movementId,
        request.operatorId,
      );
    }

    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('inventory_item', ?, ?, 'stock_movement', ?)`,
      request.itemId,
      request.operatorId,
      JSON.stringify({
        movementId: request.movementId,
        direction: request.operation.direction,
        quantity: movementQuantity,
        countedQuantity,
        reason: request.reason.trim(),
      }),
    );

    const updated = db.getFirstSync<{ quantity: number }>(
      'SELECT quantity FROM inventory_items WHERE id = ?',
      request.itemId,
    );
    if (!updated || updated.quantity !== nextQuantity) {
      throw new Error('Stock ledger and inventory balance did not reconcile.');
    }
    return updated.quantity;
  });
}
