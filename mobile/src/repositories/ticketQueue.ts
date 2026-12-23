import { getDatabase } from '../db/database';
import { isTicketStatus, type TicketStatus } from '../domain/workflow';

interface TicketQueueRow {
  ticket_id: string;
  status: string;
  received_at: string;
  customer_name: string;
  customer_phone: string | null;
  model: string;
  board_revision: string | null;
  assigned_operator: string | null;
  work_cell: string | null;
}

export interface TicketQueueItem extends Omit<TicketQueueRow, 'status'> {
  status: TicketStatus;
}

export function getTicketWorkQueue(): TicketQueueItem[] {
  const rows = getDatabase().getAllSync<TicketQueueRow>(`
    SELECT ticket_id, status, received_at, customer_name, customer_phone,
           model, board_revision, assigned_operator, work_cell
    FROM v_ticket_work_queue
    ORDER BY received_at DESC, ticket_id
  `);

  return rows.map((row) => {
    if (!isTicketStatus(row.status)) {
      throw new Error(`Ticket ${row.ticket_id} has an unsupported status: ${row.status}`);
    }
    return { ...row, status: row.status };
  });
}
