import { getDatabase } from '../db/database';

export interface DashboardSummary {
  openTickets: number;
  waitingForParts: number;
  qualityQueue: number;
  readyForDelivery: number;
  itemsToReorder: number;
}

export function getDashboardSummary(): DashboardSummary {
  const summary = getDatabase().getFirstSync<DashboardSummary>(`
    SELECT
      (SELECT COUNT(*) FROM v_ticket_work_queue) AS openTickets,
      (SELECT COUNT(*) FROM v_ticket_work_queue WHERE status = 'waiting_parts') AS waitingForParts,
      (SELECT COUNT(*) FROM v_ticket_work_queue WHERE status = 'qc') AS qualityQueue,
      (SELECT COUNT(*) FROM v_ticket_work_queue WHERE status = 'ready') AS readyForDelivery,
      (SELECT COUNT(*) FROM v_inventory_reorder) AS itemsToReorder
  `);

  if (!summary) {
    throw new Error('Unable to load the workshop dashboard summary.');
  }
  return summary;
}
