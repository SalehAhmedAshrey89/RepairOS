import { getDatabase, withTransaction } from '../db/database';
import { hasCapability, isOperatorRole, type OperatorRole } from '../domain/workflow';
import { createLocalId } from './ids';

export interface TicketQuote {
  id: string;
  ticketId: string;
  revision: number;
  totalAmount: number;
  status: string;
  customerResponse: string | null;
}

export interface TicketWarranty {
  id: string;
  ticketId: string;
  startsOn: string;
  expiresOn: string;
  status: string;
  terms: string;
}

export function listTicketQuotes(ticketId: string): TicketQuote[] {
  return getDatabase().getAllSync<TicketQuote>(
    `SELECT id, ticket_id AS ticketId, revision, total_amount AS totalAmount,
      status, customer_response AS customerResponse
     FROM ticket_quotes WHERE ticket_id = ? ORDER BY revision DESC`,
    ticketId,
  );
}

export function createTicketQuote(input: {
  ticketId: string;
  operatorId: string;
  laborAmount: number;
  partsAmount: number;
  currency: string;
}): string {
  if (!input.ticketId.trim() || !input.operatorId.trim() || !input.currency.trim()) {
    throw new Error('التذكرة والمشغل والعملة مطلوبة لإنشاء عرض السعر.');
  }
  for (const amount of [input.laborAmount, input.partsAmount]) {
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError('يجب أن تكون مبالغ العرض أرقامًا غير سالبة.');
  }
  if (!Number.isFinite(input.laborAmount + input.partsAmount)) {
    throw new RangeError('إجمالي عرض السعر تجاوز النطاق الرقمي المسموح.');
  }
  const operator = getDatabase().getFirstSync<{ role: string; active: number }>(
    'SELECT role, active FROM operators WHERE id = ?',
    input.operatorId,
  );
  if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'quotes.manage')) {
    throw new Error('يتطلب إنشاء عرض السعر مشغلًا إداريًا فعالًا.');
  }
  const revision = (getDatabase().getFirstSync<{ revision: number }>(
    'SELECT COALESCE(MAX(revision), 0) + 1 AS revision FROM ticket_quotes WHERE ticket_id = ?',
    input.ticketId,
  )?.revision ?? 1);
  const id = createLocalId('quote');
  getDatabase().runSync(
    `INSERT INTO ticket_quotes
     (id, ticket_id, revision, currency, labor_amount, parts_amount,
      total_amount, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
    id,
    input.ticketId,
    revision,
    input.currency.trim().toUpperCase(),
    input.laborAmount,
    input.partsAmount,
    input.laborAmount + input.partsAmount,
    input.operatorId,
  );
  return id;
}

export function sendTicketQuote(quoteId: string, operatorId: string): void {
  const operator = getDatabase().getFirstSync<{ role: string; active: number }>(
    'SELECT role, active FROM operators WHERE id = ?',
    operatorId,
  );
  if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'quotes.manage')) {
    throw new Error('يتطلب إرسال عرض السعر مشغلًا إداريًا فعالًا.');
  }
  const update = getDatabase().runSync(
    `UPDATE ticket_quotes SET status = 'sent'
     WHERE id = ? AND status = 'draft' AND created_by = ?`,
    quoteId,
    operatorId,
  );
  if (update.changes !== 1) throw new Error('تعذر إرسال العرض؛ يجب أن يكون مسودة أنشأها المشغل الحالي.');
}

export function listTicketWarranties(ticketId: string): TicketWarranty[] {
  return getDatabase().getAllSync<TicketWarranty>(
    `SELECT id, ticket_id AS ticketId, starts_on AS startsOn,
      expires_on AS expiresOn, status, terms
     FROM warranties WHERE ticket_id = ? ORDER BY created_at DESC`,
    ticketId,
  );
}

export function createTicketWarranty(input: {
  ticketId: string;
  operatorId: string;
  durationDays: number;
  terms: string;
}): string {
  if (!input.ticketId.trim() || !input.operatorId.trim() || !input.terms.trim()) {
    throw new Error('التذكرة والمشغل وشروط الضمان مطلوبة.');
  }
  if (!Number.isInteger(input.durationDays) || input.durationDays < 1) {
    throw new RangeError('مدة الضمان يجب أن تكون يومًا واحدًا أو أكثر.');
  }
  const operator = getDatabase().getFirstSync<{ role: string; active: number }>(
    'SELECT role, active FROM operators WHERE id = ?',
    input.operatorId,
  );
  if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'warranty.manage')) {
    throw new Error('يتطلب تسجيل الضمان مشغلًا إداريًا فعالًا.');
  }
  const startsOn = new Date();
  startsOn.setUTCHours(0, 0, 0, 0);
  const expiresOn = new Date(startsOn);
  expiresOn.setUTCDate(expiresOn.getUTCDate() + input.durationDays);
  const formatDate = (date: Date) => date.toISOString().slice(0, 10);
  const id = createLocalId('warranty');
  getDatabase().runSync(
    `INSERT INTO warranties
     (id, ticket_id, duration_days, starts_on, expires_on, terms, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`,
    id,
    input.ticketId,
    input.durationDays,
    formatDate(startsOn),
    formatDate(expiresOn),
    input.terms.trim(),
    input.operatorId,
  );
  return id;
}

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
