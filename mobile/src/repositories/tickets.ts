import { getDatabase, withTransaction } from '../db/database';
import { createLocalId } from './ids';
import {
  canTransitionTicket,
  hasCapability,
  isOperatorRole,
  isTicketStatus,
  type OperatorRole,
  type TicketStatus,
} from '../domain/workflow';

export type RepairAuthorization =
  | { id: string; type: 'approved_quote'; quoteId: string }
  | { id: string; type: 'active_warranty'; warrantyId: string }
  | { id: string; type: 'no_charge'; note: string };

export interface TransitionTicketRequest {
  ticketId: string;
  expectedStatus: TicketStatus;
  nextStatus: TicketStatus;
  operatorId: string;
  note?: string;
  authorization?: RepairAuthorization;
}

export class TicketTransitionError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'ticket_not_found'
      | 'operator_not_found'
      | 'status_conflict'
      | 'authorization_invalid'
      | 'transition_denied',
  ) {
    super(message);
    this.name = 'TicketTransitionError';
  }
}

export function transitionTicket(request: TransitionTicketRequest): void {
  withTransaction((db) => {
    const ticket = db.getFirstSync<{ status: string; archived_at: string | null }>(
      'SELECT status, archived_at FROM repair_tickets WHERE id = ?',
      request.ticketId,
    );
    if (!ticket || ticket.archived_at) {
      throw new TicketTransitionError('Ticket not found or archived.', 'ticket_not_found');
    }
    if (!isTicketStatus(ticket.status)) {
      throw new Error(`Ticket ${request.ticketId} has an unsupported status: ${ticket.status}`);
    }
    if (ticket.status !== request.expectedStatus) {
      throw new TicketTransitionError('Ticket status changed; reload before continuing.', 'status_conflict');
    }

    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      request.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role)) {
      throw new TicketTransitionError('An active operator profile is required.', 'operator_not_found');
    }
    const role: OperatorRole = operator.role;

    let authorizationType: 'customer_approved' | 'warranty' | 'internal' | undefined;
    if (request.nextStatus === 'in_repair') {
      const authorization = request.authorization;
      if (!authorization) {
        throw new TicketTransitionError('A documented repair authorization is required.', 'authorization_invalid');
      }

      if (authorization.type === 'approved_quote') {
        const quote = db.getFirstSync<{ id: string }>(
          `SELECT id FROM ticket_quotes
           WHERE id = ? AND ticket_id = ? AND status = 'approved'`,
          authorization.quoteId,
          request.ticketId,
        );
        if (!quote) {
          throw new TicketTransitionError('The referenced customer quote is not approved.', 'authorization_invalid');
        }
        authorizationType = 'customer_approved';
        db.runSync(
          `INSERT INTO repair_authorizations
           (id, ticket_id, authorization_type, quote_id, recorded_by)
           VALUES (?, ?, 'quote_approved', ?, ?)`,
          authorization.id,
          request.ticketId,
          authorization.quoteId,
          request.operatorId,
        );
      } else if (authorization.type === 'active_warranty') {
        const warranty = db.getFirstSync<{ id: string }>(
          `SELECT id FROM warranties
           WHERE id = ? AND ticket_id = ? AND status = 'active'
             AND starts_on <= date('now') AND expires_on >= date('now')`,
          authorization.warrantyId,
          request.ticketId,
        );
        if (!warranty) {
          throw new TicketTransitionError('The referenced warranty is not active.', 'authorization_invalid');
        }
        authorizationType = 'warranty';
        db.runSync(
          `INSERT INTO repair_authorizations
           (id, ticket_id, authorization_type, warranty_id, recorded_by)
           VALUES (?, ?, 'warranty', ?, ?)`,
          authorization.id,
          request.ticketId,
          authorization.warrantyId,
          request.operatorId,
        );
      } else {
        if (role !== 'owner' || !authorization.note.trim()) {
          throw new TicketTransitionError(
            'No-charge work requires an owner and a recorded reason.',
            'authorization_invalid',
          );
        }
        authorizationType = 'internal';
        db.runSync(
          `INSERT INTO repair_authorizations
           (id, ticket_id, authorization_type, note, recorded_by)
           VALUES (?, ?, 'no_charge', ?, ?)`,
          authorization.id,
          request.ticketId,
          authorization.note.trim(),
          request.operatorId,
        );
      }
    }

    const qualityChecks = db
      .getAllSync<{ required: number; result: 'pass' | 'fail' | 'na' }>(
      `SELECT check_row.required, check_row.result
       FROM quality_checks AS check_row
       WHERE check_row.ticket_id = ?
         AND NOT EXISTS (
           SELECT 1 FROM quality_checks AS correction
           WHERE correction.supersedes_id = check_row.id
         )`,
      request.ticketId,
      )
      .map((check) => ({ required: check.required === 1, result: check.result }));
    const decision = canTransitionTicket(ticket.status, request.nextStatus, {
      role,
      authorization: authorizationType,
      cancellationReason: request.note,
      qualityChecks,
    });
    if (!decision.allowed) {
      throw new TicketTransitionError(`Ticket transition denied: ${decision.reason}.`, 'transition_denied');
    }

    const update = db.runSync(
      `UPDATE repair_tickets
       SET status = ?,
           updated_by = ?,
           transition_note = ?,
           updated_at = CURRENT_TIMESTAMP,
           delivered_at = CASE WHEN ? = 'delivered' THEN CURRENT_TIMESTAMP ELSE delivered_at END
       WHERE id = ? AND status = ? AND archived_at IS NULL`,
      request.nextStatus,
      request.operatorId,
      request.note?.trim() || null,
      request.nextStatus,
      request.ticketId,
      request.expectedStatus,
    );
    if (update.changes !== 1) {
      throw new TicketTransitionError('Ticket status changed; reload before continuing.', 'status_conflict');
    }

    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('repair_ticket', ?, ?, 'status_changed', ?)`,
      request.ticketId,
      request.operatorId,
      JSON.stringify({
        from: ticket.status,
        to: request.nextStatus,
        note: request.note?.trim() || null,
      }),
    );
  });
}

export interface TicketListItem {
  id: string;
  customerName: string;
  model: string;
  boardRevision: string | null;
  status: TicketStatus;
  receivedAt: string;
  intakeDescription: string | null;
}

export interface CreateTicketInput {
  customerName: string;
  customerPhone?: string;
  model: string;
  boardRevision: string;
  serialNumber?: string;
  intakeDescription: string;
  symptom: string;
}

export function listTickets(): TicketListItem[] {
  return getDatabase().getAllSync<TicketListItem>(`
    SELECT ticket.id, customer.name AS customerName, device.model,
      device.board_revision AS boardRevision, ticket.status,
      ticket.received_at AS receivedAt, ticket.intake_description AS intakeDescription
    FROM repair_tickets AS ticket
    JOIN customers AS customer ON customer.id = ticket.customer_id
    JOIN devices AS device ON device.id = ticket.device_id
    WHERE ticket.archived_at IS NULL
    ORDER BY ticket.received_at DESC
    LIMIT 100
  `);
}

export function createTicket(input: CreateTicketInput, operatorId: string): string {
  if (!operatorId.trim()) throw new Error('اختر ملف مشغل فعالًا قبل استقبال جهاز.');
  if (
    [input.customerName, input.model, input.boardRevision, input.intakeDescription, input.symptom]
      .some((value) => !value.trim())
  ) {
    throw new Error('اسم العميل والطراز ومراجعة اللوحة والوصف والعَرَض مطلوبة.');
  }

  const customerId = createLocalId('customer');
  const deviceId = createLocalId('device');
  const ticketId = createLocalId('ticket');
  const symptomId = createLocalId('symptom');

  return withTransaction((db) => {
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'tickets.intake')) {
      throw new Error('يتطلب الاستقبال ملف مشغل فعالًا.');
    }
    db.runSync(
      'INSERT INTO customers (id, name, phone) VALUES (?, ?, ?)',
      customerId,
      input.customerName.trim(),
      input.customerPhone?.trim() || null,
    );
    db.runSync(
      `INSERT INTO devices (id, customer_id, model, board_revision, serial_number)
       VALUES (?, ?, ?, ?, ?)`,
      deviceId,
      customerId,
      input.model.trim(),
      input.boardRevision.trim(),
      input.serialNumber?.trim() || null,
    );
    db.runSync(
      `INSERT INTO repair_tickets
       (id, customer_id, device_id, status, intake_description, created_by)
       VALUES (?, ?, ?, 'intake', ?, ?)`,
      ticketId,
      customerId,
      deviceId,
      input.intakeDescription.trim(),
      operatorId,
    );
    db.runSync(
      `INSERT INTO symptoms (id, ticket_id, description, severity)
       VALUES (?, ?, ?, 'medium')`,
      symptomId,
      ticketId,
      input.symptom.trim(),
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('repair_ticket', ?, ?, 'created', ?)`,
      ticketId,
      operatorId,
      JSON.stringify({ model: input.model.trim(), symptom: input.symptom.trim() }),
    );
    return ticketId;
  });
}
