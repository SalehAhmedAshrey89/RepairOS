-- RepairOS Mobile V3 - schema version 2 read models.
-- Tables, constraints, indexes, triggers, and migrations are authoritative in
-- src/db/database.ts. These views are created by MIGRATION_V2.

CREATE VIEW v_ticket_work_queue AS
SELECT
  ticket.id AS ticket_id,
  ticket.status,
  ticket.received_at,
  customer.name AS customer_name,
  customer.phone AS customer_phone,
  device.model,
  device.board_revision,
  assignment.operator_id,
  operator.display_name AS assigned_operator,
  cell.name AS work_cell
FROM repair_tickets AS ticket
JOIN customers AS customer ON customer.id = ticket.customer_id
JOIN devices AS device ON device.id = ticket.device_id
LEFT JOIN ticket_assignments AS assignment
  ON assignment.ticket_id = ticket.id AND assignment.released_at IS NULL
LEFT JOIN operators AS operator ON operator.id = assignment.operator_id
LEFT JOIN work_cells AS cell ON cell.id = assignment.work_cell_id
WHERE ticket.archived_at IS NULL AND ticket.status NOT IN ('delivered','cancelled');

CREATE VIEW v_inventory_reorder AS
SELECT id, sku, name, quantity, min_quantity, unit, supplier_id
FROM inventory_items
WHERE quantity <= min_quantity;

CREATE VIEW v_ticket_margin AS
SELECT
  ticket.id AS ticket_id,
  COALESCE(quote.total_amount, 0) AS approved_revenue,
  COALESCE(cost.total_cost, 0) AS recorded_cost,
  COALESCE(quote.total_amount, 0) - COALESCE(cost.total_cost, 0) AS estimated_margin,
  quote.currency
FROM repair_tickets AS ticket
LEFT JOIN ticket_quotes AS quote
  ON quote.ticket_id = ticket.id AND quote.status = 'approved'
LEFT JOIN (
  SELECT ticket_id, SUM(quantity * unit_cost) AS total_cost
  FROM ticket_cost_items
  GROUP BY ticket_id
) AS cost ON cost.ticket_id = ticket.id;
