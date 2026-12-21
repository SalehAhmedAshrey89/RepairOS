import { withTransaction } from '../db/database';
import { hasCapability, isOperatorRole, type OperatorRole } from '../domain/workflow';

export interface ApproveTicketQuoteRequest {
  quoteId: string;
  operatorId: string;
  customerResponse: string;
}

export function approveTicketQuote(request: ApproveTicketQuoteRequest): void {
  withTransaction((db) => {
    if (!request.quoteId.trim() || !request.operatorId.trim()) {
      throw new Error('Quote and operator identifiers are required.');
    }
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      request.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role)) {
      throw new Error('An active operator profile is required to approve a quote.');
    }
    const role: OperatorRole = operator.role;
    if (!hasCapability(role, 'quotes.manage')) {
      throw new Error(`The ${role} role cannot approve customer quotes.`);
    }
    if (!request.customerResponse.trim()) {
      throw new Error('Record the customer response before approving the quote.');
    }

    const quote = db.getFirstSync<{ id: string; ticket_id: string; status: string }>(
      'SELECT id, ticket_id, status FROM ticket_quotes WHERE id = ?',
      request.quoteId,
    );
    if (!quote || quote.status !== 'sent') {
      throw new Error('Only a quote sent to the customer can be approved.');
    }

    const update = db.runSync(
      `UPDATE ticket_quotes
       SET status = 'approved',
           customer_response = ?,
           responded_at = CURRENT_TIMESTAMP,
           approved_by = ?,
           approved_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'sent'`,
      request.customerResponse.trim(),
      request.operatorId,
      request.quoteId,
    );
    if (update.changes !== 1) {
      throw new Error('Quote status changed; reload before approving.');
    }

    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('ticket_quote', ?, ?, 'approved', ?)`,
      request.quoteId,
      request.operatorId,
      JSON.stringify({ ticketId: quote.ticket_id }),
    );
  });
}
