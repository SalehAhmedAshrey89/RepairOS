import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'repairos-v3.db';
export const SCHEMA_VERSION = 3;

const MIGRATION_V1 = `
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  model TEXT NOT NULL,
  board_revision TEXT,
  serial_number TEXT,
  photo_uri TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS repair_tickets (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  device_id TEXT NOT NULL REFERENCES devices(id),
  status TEXT NOT NULL CHECK (status IN ('intake','diagnosing','waiting_parts','in_repair','qc','ready','delivered','cancelled')),
  intake_description TEXT,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS symptoms (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low','medium','high')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS repair_stages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  note TEXT,
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  case_id TEXT REFERENCES cases(id),
  model TEXT NOT NULL,
  board_revision TEXT NOT NULL,
  test_point TEXT NOT NULL,
  mode TEXT NOT NULL,
  board_state TEXT NOT NULL,
  tool TEXT NOT NULL,
  conditions TEXT NOT NULL,
  value REAL NOT NULL CHECK (value >= 0),
  unit TEXT NOT NULL,
  verified_good INTEGER NOT NULL DEFAULT 0 CHECK (verified_good IN (0,1)),
  correction_of TEXT REFERENCES measurements(id),
  source TEXT NOT NULL DEFAULT 'technician',
  measured_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS risk_factors (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  factor_key TEXT NOT NULL,
  factor_label TEXT NOT NULL,
  points REAL NOT NULL,
  evidence TEXT NOT NULL,
  source_type TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS risk_assessments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  score REAL NOT NULL CHECK (score >= 0),
  level TEXT NOT NULL CHECK (level IN ('low','medium','high','critical')),
  confidence TEXT NOT NULL CHECK (confidence IN ('low_confidence','established')),
  sample_count INTEGER NOT NULL CHECK (sample_count >= 0),
  acknowledged INTEGER NOT NULL DEFAULT 0 CHECK (acknowledged IN (0,1)),
  acknowledged_at TEXT,
  photo_uri TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','parked','solved')),
  summary TEXT,
  exclusions TEXT,
  exclusion_reasons TEXT,
  next_hypothesis TEXT,
  parked_at TEXT,
  solved_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hypotheses (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  statement TEXT NOT NULL,
  test_plan TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('untested','confirmed','rejected')),
  evidence TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS datasheet_references (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  board_revision TEXT NOT NULL,
  test_point TEXT NOT NULL,
  mode TEXT NOT NULL,
  board_state TEXT NOT NULL,
  median REAL,
  p10 REAL,
  p90 REAL,
  unit TEXT,
  source_name TEXT NOT NULL,
  source_uri TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(model, board_revision, test_point, mode, board_state)
);

CREATE TABLE IF NOT EXISTS donor_boards (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  board_revision TEXT,
  serial_number TEXT,
  state TEXT NOT NULL CHECK (state IN ('untested','tested_good','used','dead')),
  reflow_count INTEGER NOT NULL DEFAULT 0 CHECK (reflow_count >= 0),
  location TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS harvested_parts (
  id TEXT PRIMARY KEY,
  donor_board_id TEXT NOT NULL REFERENCES donor_boards(id) ON DELETE CASCADE,
  reference TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('untested','tested_good','used','dead')),
  location TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS part_usages (
  id TEXT PRIMARY KEY,
  harvested_part_id TEXT NOT NULL REFERENCES harvested_parts(id),
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  operation TEXT NOT NULL,
  used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note TEXT
);

CREATE TABLE IF NOT EXISTS learning_notes (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('failure','unresolved')),
  assumption TEXT NOT NULL,
  truth TEXT NOT NULL,
  early_check TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  supplier_id TEXT REFERENCES suppliers(id),
  quantity REAL NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit TEXT NOT NULL,
  unit_cost REAL NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES inventory_items(id),
  ticket_id TEXT REFERENCES repair_tickets(id),
  direction TEXT NOT NULL CHECK (direction IN ('in','out','adjust')),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON repair_tickets(status);
CREATE INDEX IF NOT EXISTS idx_measurements_match ON measurements(model, board_revision, test_point, mode, board_state);
CREATE INDEX IF NOT EXISTS idx_measurements_verified ON measurements(verified_good);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE INDEX IF NOT EXISTS idx_hypotheses_status ON hypotheses(status);

CREATE TRIGGER IF NOT EXISTS prevent_measurement_update
BEFORE UPDATE ON measurements
BEGIN
  SELECT RAISE(ABORT, 'append-only: measurements cannot be updated');
END;

CREATE TRIGGER IF NOT EXISTS prevent_measurement_delete
BEFORE DELETE ON measurements
BEGIN
  SELECT RAISE(ABORT, 'append-only: measurements cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS prevent_reflow_count_lower
BEFORE UPDATE OF reflow_count ON donor_boards
WHEN NEW.reflow_count < OLD.reflow_count
BEGIN
  SELECT RAISE(ABORT, 'reflow_count cannot be decreased');
END;
`;

const MIGRATION_V2 = `
CREATE TABLE operators (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('technician','manager','owner','auditor')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DROP TRIGGER IF EXISTS prevent_measurement_update;
DROP TRIGGER IF EXISTS prevent_measurement_delete;
ALTER TABLE measurements RENAME TO measurements_legacy;

CREATE TABLE measurements (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  case_id TEXT REFERENCES cases(id),
  model TEXT NOT NULL,
  board_revision TEXT NOT NULL,
  test_point TEXT NOT NULL,
  mode TEXT NOT NULL,
  board_state TEXT NOT NULL,
  tool TEXT NOT NULL,
  conditions TEXT NOT NULL,
  value REAL NOT NULL CHECK (value > -1.0e308 AND value < 1.0e308),
  unit TEXT NOT NULL,
  verified_good INTEGER NOT NULL DEFAULT 0 CHECK (verified_good IN (0,1)),
  correction_of TEXT REFERENCES measurements(id),
  source TEXT NOT NULL DEFAULT 'technician',
  measured_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO measurements (
  id, ticket_id, case_id, model, board_revision, test_point, mode, board_state,
  tool, conditions, value, unit, verified_good, correction_of, source, measured_at, created_at
)
SELECT
  id, ticket_id, case_id, model, board_revision, test_point, mode, board_state,
  tool, conditions, value, unit, verified_good, correction_of, source, measured_at, created_at
FROM measurements_legacy;

DROP TABLE measurements_legacy;
CREATE INDEX idx_measurements_match
ON measurements(model, board_revision, test_point, mode, board_state, unit);
CREATE INDEX idx_measurements_verified ON measurements(verified_good);

ALTER TABLE datasheet_references RENAME TO datasheet_references_legacy;

CREATE TABLE datasheet_references (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  board_revision TEXT NOT NULL,
  test_point TEXT NOT NULL,
  mode TEXT NOT NULL,
  board_state TEXT NOT NULL,
  median REAL,
  p10 REAL,
  p90 REAL,
  unit TEXT,
  source_name TEXT NOT NULL,
  source_uri TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(model, board_revision, test_point, mode, board_state, unit)
);

INSERT INTO datasheet_references (
  id, model, board_revision, test_point, mode, board_state,
  median, p10, p90, unit, source_name, source_uri, created_at
)
SELECT
  id, model, board_revision, test_point, mode, board_state,
  median, p10, p90, unit, source_name, source_uri, created_at
FROM datasheet_references_legacy;

DROP TABLE datasheet_references_legacy;

ALTER TABLE stock_movements RENAME TO stock_movements_legacy;

CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES inventory_items(id),
  ticket_id TEXT REFERENCES repair_tickets(id),
  direction TEXT NOT NULL CHECK (direction IN ('in','out','adjust','legacy_adjust')),
  quantity REAL NOT NULL,
  unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
  reason TEXT NOT NULL,
  counted_quantity REAL,
  recorded_by TEXT REFERENCES operators(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (direction = 'adjust' AND quantity >= 0 AND counted_quantity IS NOT NULL) OR
    (direction IN ('in','out','legacy_adjust') AND quantity > 0 AND counted_quantity IS NULL)
  )
);

INSERT INTO stock_movements(
  id, item_id, ticket_id, direction, quantity, unit_cost, reason, created_at
)
SELECT
  id, item_id, ticket_id,
  CASE WHEN direction = 'adjust' THEN 'legacy_adjust' ELSE direction END,
  quantity, unit_cost, reason, created_at
FROM stock_movements_legacy;

DROP TABLE stock_movements_legacy;
CREATE INDEX idx_stock_movements_item_time ON stock_movements(item_id, created_at);

ALTER TABLE repair_tickets ADD COLUMN updated_by TEXT REFERENCES operators(id);
ALTER TABLE repair_tickets ADD COLUMN archived_at TEXT;
ALTER TABLE repair_tickets ADD COLUMN transition_note TEXT;
ALTER TABLE inventory_items ADD COLUMN min_quantity REAL NOT NULL DEFAULT 0 CHECK (min_quantity >= 0);
ALTER TABLE audit_log ADD COLUMN actor_id TEXT REFERENCES operators(id);

CREATE TABLE work_cells (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  area TEXT,
  safety_note TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ticket_assignments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  operator_id TEXT NOT NULL REFERENCES operators(id),
  work_cell_id TEXT REFERENCES work_cells(id),
  assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at TEXT,
  note TEXT,
  CHECK (released_at IS NULL OR released_at >= assigned_at)
);

CREATE UNIQUE INDEX one_active_assignment_per_ticket
ON ticket_assignments(ticket_id) WHERE released_at IS NULL;

CREATE TABLE ticket_events (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  actor_id TEXT REFERENCES operators(id),
  event_type TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ticket_events_ticket_time ON ticket_events(ticket_id, created_at);

CREATE TABLE quality_checks (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  supersedes_id TEXT UNIQUE REFERENCES quality_checks(id),
  check_key TEXT NOT NULL,
  label TEXT NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('pass','fail','na')),
  required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0,1)),
  evidence TEXT,
  inspector_id TEXT REFERENCES operators(id),
  checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_quality_checks_ticket ON quality_checks(ticket_id, required, result);

CREATE TABLE ticket_quotes (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  revision INTEGER NOT NULL CHECK (revision > 0),
  currency TEXT NOT NULL DEFAULT 'SAR',
  labor_amount REAL NOT NULL DEFAULT 0 CHECK (labor_amount >= 0),
  parts_amount REAL NOT NULL DEFAULT 0 CHECK (parts_amount >= 0),
  total_amount REAL NOT NULL CHECK (total_amount >= 0),
  status TEXT NOT NULL CHECK (status IN ('draft','sent','approved','rejected','superseded')),
  customer_response TEXT,
  responded_at TEXT,
  created_by TEXT NOT NULL REFERENCES operators(id),
  approved_by TEXT REFERENCES operators(id),
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    status <> 'approved' OR (
      approved_by IS NOT NULL AND approved_at IS NOT NULL AND
      customer_response IS NOT NULL AND length(trim(customer_response)) > 0
    )
  ),
  UNIQUE(ticket_id, revision)
);

CREATE UNIQUE INDEX one_approved_quote_per_ticket
ON ticket_quotes(ticket_id) WHERE status = 'approved';

CREATE TABLE ticket_cost_items (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  inventory_item_id TEXT REFERENCES inventory_items(id),
  kind TEXT NOT NULL CHECK (kind IN ('labor','part','consumable','other')),
  description TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
  source_event_id TEXT REFERENCES stock_movements(id),
  created_by TEXT REFERENCES operators(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE warranties (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL UNIQUE REFERENCES repair_tickets(id),
  duration_days INTEGER NOT NULL CHECK (duration_days >= 0),
  starts_on TEXT NOT NULL,
  expires_on TEXT NOT NULL,
  terms TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','expired','void')),
  created_by TEXT REFERENCES operators(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE repair_authorizations (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  authorization_type TEXT NOT NULL CHECK (authorization_type IN ('quote_approved','warranty','no_charge')),
  quote_id TEXT REFERENCES ticket_quotes(id),
  warranty_id TEXT REFERENCES warranties(id),
  note TEXT,
  recorded_by TEXT NOT NULL REFERENCES operators(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (authorization_type = 'quote_approved' AND quote_id IS NOT NULL AND warranty_id IS NULL) OR
    (authorization_type = 'warranty' AND warranty_id IS NOT NULL AND quote_id IS NULL) OR
    (authorization_type = 'no_charge' AND quote_id IS NULL AND warranty_id IS NULL AND note IS NOT NULL)
  )
);

CREATE TRIGGER validate_repair_authorization
BEFORE INSERT ON repair_authorizations
WHEN NOT (
  (
    NEW.authorization_type = 'quote_approved' AND EXISTS (
      SELECT 1 FROM ticket_quotes
      WHERE id = NEW.quote_id AND ticket_id = NEW.ticket_id AND status = 'approved'
    )
  ) OR (
    NEW.authorization_type = 'warranty' AND EXISTS (
      SELECT 1 FROM warranties
      WHERE id = NEW.warranty_id AND ticket_id = NEW.ticket_id AND status = 'active'
        AND starts_on <= date('now') AND expires_on >= date('now')
    )
  ) OR (
    NEW.authorization_type = 'no_charge' AND length(trim(NEW.note)) > 0 AND EXISTS (
      SELECT 1 FROM operators
      WHERE id = NEW.recorded_by AND active = 1 AND role = 'owner'
    )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'repair authorization is invalid or does not match the ticket');
END;

CREATE TRIGGER validate_quote_status_transition
BEFORE UPDATE OF status ON ticket_quotes
WHEN NEW.status <> OLD.status AND NOT (
  (OLD.status = 'draft' AND NEW.status IN ('sent','superseded')) OR
  (OLD.status = 'sent' AND NEW.status IN ('approved','rejected','superseded')) OR
  (OLD.status = 'rejected' AND NEW.status = 'superseded') OR
  (OLD.status = 'approved' AND NEW.status = 'superseded' AND NOT EXISTS (
    SELECT 1 FROM repair_authorizations
    WHERE quote_id = OLD.id AND authorization_type = 'quote_approved'
  ))
)
BEGIN
  SELECT RAISE(ABORT, 'invalid quote status transition');
END;

CREATE TRIGGER require_draft_quote_insert
BEFORE INSERT ON ticket_quotes
WHEN NEW.status <> 'draft'
BEGIN
  SELECT RAISE(ABORT, 'quotes must start as drafts');
END;

CREATE TRIGGER require_manager_quote_creation
BEFORE INSERT ON ticket_quotes
WHEN NOT EXISTS (
  SELECT 1 FROM operators
  WHERE id = NEW.created_by AND active = 1 AND role IN ('manager','owner')
)
BEGIN
  SELECT RAISE(ABORT, 'manager or owner is required to create customer quotes');
END;

CREATE TRIGGER prevent_sent_quote_edits
BEFORE UPDATE OF ticket_id, revision, currency, labor_amount, parts_amount,
  total_amount, created_by, created_at ON ticket_quotes
WHEN OLD.status <> 'draft'
BEGIN
  SELECT RAISE(ABORT, 'sent quote details are immutable; create a new revision');
END;

CREATE TRIGGER prevent_approved_quote_response_edit
BEFORE UPDATE OF customer_response, responded_at, approved_by, approved_at ON ticket_quotes
WHEN OLD.status = 'approved'
BEGIN
  SELECT RAISE(ABORT, 'approved quote response is immutable');
END;

CREATE TRIGGER prevent_quote_delete
BEFORE DELETE ON ticket_quotes
BEGIN
  SELECT RAISE(ABORT, 'quotes are retained as history');
END;

CREATE TRIGGER record_quote_status_event
AFTER UPDATE OF status ON ticket_quotes
WHEN NEW.status <> OLD.status
BEGIN
  INSERT INTO ticket_events (
    id, ticket_id, actor_id, event_type, from_status, to_status, detail
  ) VALUES (
    lower(hex(randomblob(16))), NEW.ticket_id, COALESCE(NEW.approved_by, NEW.created_by),
    'quote_status', OLD.status, NEW.status, 'quote:' || NEW.id
  );
END;

CREATE TRIGGER require_manager_quote_approval_update
BEFORE UPDATE OF status ON ticket_quotes
WHEN NEW.status = 'approved' AND NOT EXISTS (
  SELECT 1 FROM operators
  WHERE id = NEW.approved_by AND active = 1 AND role IN ('manager','owner')
)
BEGIN
  SELECT RAISE(ABORT, 'manager approval is required for customer quotes');
END;

CREATE TABLE attachments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES repair_tickets(id),
  category TEXT NOT NULL CHECK (category IN ('intake','diagnostic','repair','qc','other')),
  uri TEXT NOT NULL,
  mime_type TEXT,
  checksum TEXT,
  note TEXT,
  captured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by TEXT REFERENCES operators(id)
);

CREATE TABLE purchase_orders (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  status TEXT NOT NULL CHECK (status IN ('draft','ordered','partially_received','received','cancelled')),
  ordered_at TEXT,
  expected_at TEXT,
  received_at TEXT,
  note TEXT,
  created_by TEXT REFERENCES operators(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchase_order_items (
  id TEXT PRIMARY KEY,
  purchase_order_id TEXT NOT NULL REFERENCES purchase_orders(id),
  inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id),
  ordered_quantity REAL NOT NULL CHECK (ordered_quantity > 0),
  received_quantity REAL NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
  unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
  CHECK (received_quantity <= ordered_quantity)
);

CREATE TRIGGER validate_ticket_status_transition
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status <> OLD.status AND NOT (
  (OLD.status = 'intake' AND NEW.status IN ('diagnosing','cancelled')) OR
  (OLD.status = 'diagnosing' AND NEW.status IN ('waiting_parts','in_repair','qc','cancelled')) OR
  (OLD.status = 'waiting_parts' AND NEW.status IN ('diagnosing','in_repair','cancelled')) OR
  (OLD.status = 'in_repair' AND NEW.status IN ('diagnosing','waiting_parts','qc','cancelled')) OR
  (OLD.status = 'qc' AND NEW.status IN ('in_repair','ready','cancelled')) OR
  (OLD.status = 'ready' AND NEW.status = 'delivered')
)
BEGIN
  SELECT RAISE(ABORT, 'invalid ticket status transition');
END;

CREATE TRIGGER require_active_ticket_operator
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status <> OLD.status AND NOT EXISTS (
  SELECT 1 FROM operators
  WHERE id = NEW.updated_by AND active = 1
)
BEGIN
  SELECT RAISE(ABORT, 'an active operator is required for status changes');
END;

CREATE TRIGGER require_manager_ticket_release
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status IN ('ready','delivered','cancelled') AND NEW.status <> OLD.status
  AND NOT EXISTS (
    SELECT 1 FROM operators
    WHERE id = NEW.updated_by AND active = 1 AND role IN ('manager','owner')
  )
BEGIN
  SELECT RAISE(ABORT, 'manager approval is required for release, delivery, or cancellation');
END;

CREATE TRIGGER require_quality_checks_before_ready
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status = 'ready' AND (
  NOT EXISTS (
    SELECT 1 FROM quality_checks AS check_row
    WHERE check_row.ticket_id = NEW.id AND check_row.required = 1
      AND NOT EXISTS (
        SELECT 1 FROM quality_checks AS correction WHERE correction.supersedes_id = check_row.id
      )
  ) OR EXISTS (
    SELECT 1 FROM quality_checks AS check_row
    WHERE check_row.ticket_id = NEW.id AND check_row.required = 1 AND check_row.result <> 'pass'
      AND NOT EXISTS (
        SELECT 1 FROM quality_checks AS correction WHERE correction.supersedes_id = check_row.id
      )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'required quality checks must all pass before ready');
END;

CREATE TRIGGER require_qualified_quality_inspector
BEFORE INSERT ON quality_checks
WHEN NOT EXISTS (
  SELECT 1 FROM operators
  WHERE id = NEW.inspector_id AND active = 1 AND role IN ('technician','manager','owner')
)
BEGIN
  SELECT RAISE(ABORT, 'an active technician or manager must record quality checks');
END;

CREATE TRIGGER validate_quality_check_correction
BEFORE INSERT ON quality_checks
WHEN NEW.supersedes_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM quality_checks AS previous
  WHERE previous.id = NEW.supersedes_id
    AND previous.ticket_id = NEW.ticket_id
    AND previous.check_key = NEW.check_key
    AND previous.required = NEW.required
    AND NOT EXISTS (
      SELECT 1 FROM quality_checks AS newer WHERE newer.supersedes_id = previous.id
    )
)
BEGIN
  SELECT RAISE(ABORT, 'quality check correction must supersede the latest matching check');
END;

CREATE TRIGGER prevent_quality_check_update
BEFORE UPDATE ON quality_checks
BEGIN
  SELECT RAISE(ABORT, 'quality checks are append-only');
END;

CREATE TRIGGER prevent_quality_check_delete
BEFORE DELETE ON quality_checks
BEGIN
  SELECT RAISE(ABORT, 'quality checks are append-only');
END;

CREATE TRIGGER require_authorization_before_repair
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status = 'in_repair' AND OLD.status <> 'in_repair' AND NOT EXISTS (
  SELECT 1
  FROM repair_authorizations AS authorization
  LEFT JOIN ticket_quotes AS quote ON quote.id = authorization.quote_id
  LEFT JOIN warranties AS warranty ON warranty.id = authorization.warranty_id
  LEFT JOIN operators AS operator ON operator.id = authorization.recorded_by
  WHERE authorization.ticket_id = NEW.id
    AND (
      (authorization.authorization_type = 'quote_approved' AND quote.status = 'approved') OR
      (authorization.authorization_type = 'warranty' AND warranty.status = 'active'
        AND warranty.starts_on <= date('now') AND warranty.expires_on >= date('now')) OR
      (authorization.authorization_type = 'no_charge' AND operator.role = 'owner'
        AND length(trim(authorization.note)) > 0)
    )
)
BEGIN
  SELECT RAISE(ABORT, 'valid repair authorization is required');
END;

CREATE TRIGGER require_cancellation_reason
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status = 'cancelled' AND length(trim(COALESCE(NEW.transition_note, ''))) = 0
BEGIN
  SELECT RAISE(ABORT, 'cancellation reason is required');
END;

CREATE TRIGGER stamp_ticket_delivery
BEFORE UPDATE OF status ON repair_tickets
WHEN NEW.status = 'delivered' AND NEW.delivered_at IS NULL
BEGIN
  SELECT RAISE(ABORT, 'delivery timestamp is required');
END;

CREATE TRIGGER record_ticket_status_event
AFTER UPDATE OF status ON repair_tickets
WHEN NEW.status <> OLD.status
BEGIN
  INSERT INTO ticket_events (
    id, ticket_id, actor_id, event_type, from_status, to_status, detail
  ) VALUES (
    lower(hex(randomblob(16))), NEW.id, NEW.updated_by, 'status_transition',
    OLD.status, NEW.status, NEW.transition_note
  );
END;

CREATE TRIGGER prevent_ticket_delete
BEFORE DELETE ON repair_tickets
BEGIN
  SELECT RAISE(ABORT, 'tickets are archived, not deleted');
END;

CREATE TRIGGER require_case_park_summary_insert
BEFORE INSERT ON cases
WHEN NEW.status = 'parked' AND (
  NEW.summary IS NULL OR length(trim(NEW.summary)) = 0 OR
  NEW.exclusions IS NULL OR length(trim(NEW.exclusions)) = 0 OR
  NEW.exclusion_reasons IS NULL OR length(trim(NEW.exclusion_reasons)) = 0 OR
  NEW.next_hypothesis IS NULL OR length(trim(NEW.next_hypothesis)) = 0
)
BEGIN
  SELECT RAISE(ABORT, 'parked cases require summary, exclusions, reasons, and next hypothesis');
END;

CREATE TRIGGER require_case_park_summary_update
BEFORE UPDATE OF status ON cases
WHEN NEW.status = 'parked' AND (
  NEW.summary IS NULL OR length(trim(NEW.summary)) = 0 OR
  NEW.exclusions IS NULL OR length(trim(NEW.exclusions)) = 0 OR
  NEW.exclusion_reasons IS NULL OR length(trim(NEW.exclusion_reasons)) = 0 OR
  NEW.next_hypothesis IS NULL OR length(trim(NEW.next_hypothesis)) = 0
)
BEGIN
  SELECT RAISE(ABORT, 'parked cases require summary, exclusions, reasons, and next hypothesis');
END;

CREATE TRIGGER prevent_ticket_event_update
BEFORE UPDATE ON ticket_events
BEGIN
  SELECT RAISE(ABORT, 'ticket events are immutable');
END;

CREATE TRIGGER prevent_ticket_event_delete
BEFORE DELETE ON ticket_events
BEGIN
  SELECT RAISE(ABORT, 'ticket events are immutable');
END;

CREATE TRIGGER prevent_repair_authorization_update
BEFORE UPDATE ON repair_authorizations
BEGIN
  SELECT RAISE(ABORT, 'repair authorizations are immutable');
END;

CREATE TRIGGER prevent_repair_authorization_delete
BEFORE DELETE ON repair_authorizations
BEGIN
  SELECT RAISE(ABORT, 'repair authorizations are immutable');
END;

CREATE TRIGGER validate_stock_movement
BEFORE INSERT ON stock_movements
WHEN NEW.direction = 'legacy_adjust'
  OR length(trim(NEW.reason)) = 0
  OR NOT EXISTS (
    SELECT 1 FROM operators
    WHERE id = NEW.recorded_by AND active = 1
      AND (
        (NEW.direction = 'out' AND role IN ('technician','manager','owner')) OR
        (NEW.direction IN ('in','adjust') AND role IN ('manager','owner'))
      )
  )
  OR (NEW.direction = 'out' AND NEW.ticket_id IS NULL)
  OR (NEW.direction = 'out' AND NEW.quantity > (
    SELECT quantity FROM inventory_items WHERE id = NEW.item_id
  ))
  OR (NEW.direction = 'out' AND NOT EXISTS (
    SELECT 1 FROM repair_tickets
    WHERE id = NEW.ticket_id AND status = 'in_repair' AND archived_at IS NULL
  ))
BEGIN
  SELECT RAISE(ABORT, 'stock movement is invalid, unauthorized, or exceeds available quantity');
END;

CREATE TRIGGER apply_stock_receipt
AFTER INSERT ON stock_movements
WHEN NEW.direction = 'in'
BEGIN
  UPDATE inventory_items
  SET quantity = quantity + NEW.quantity,
      unit_cost = CASE
        WHEN quantity <= 0 THEN NEW.unit_cost
        ELSE (unit_cost * (quantity / (quantity + NEW.quantity)))
          + (NEW.unit_cost * (NEW.quantity / (quantity + NEW.quantity)))
      END,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = NEW.item_id;
END;

CREATE TRIGGER apply_stock_issue
AFTER INSERT ON stock_movements
WHEN NEW.direction = 'out'
BEGIN
  UPDATE inventory_items
  SET quantity = quantity - NEW.quantity,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = NEW.item_id;
END;

CREATE TRIGGER apply_stock_count
AFTER INSERT ON stock_movements
WHEN NEW.direction = 'adjust'
BEGIN
  UPDATE inventory_items
  SET quantity = NEW.counted_quantity,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = NEW.item_id;
END;

CREATE TRIGGER prevent_stock_movement_update
BEFORE UPDATE ON stock_movements
BEGIN
  SELECT RAISE(ABORT, 'stock movements are immutable');
END;

CREATE TRIGGER prevent_stock_movement_delete
BEFORE DELETE ON stock_movements
BEGIN
  SELECT RAISE(ABORT, 'stock movements are immutable');
END;

CREATE TRIGGER prevent_audit_log_update
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit log is immutable');
END;

CREATE TRIGGER prevent_audit_log_delete
BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit log is immutable');
END;

CREATE INDEX idx_open_tickets ON repair_tickets(status, received_at) WHERE archived_at IS NULL;
CREATE INDEX idx_inventory_reorder ON inventory_items(quantity, min_quantity);
CREATE INDEX idx_purchase_orders_supplier_status ON purchase_orders(supplier_id, status);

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

CREATE TRIGGER prevent_measurement_update
BEFORE UPDATE ON measurements
BEGIN
  SELECT RAISE(ABORT, 'append-only: measurements cannot be updated');
END;

CREATE TRIGGER prevent_measurement_delete
BEFORE DELETE ON measurements
BEGIN
  SELECT RAISE(ABORT, 'append-only: measurements cannot be deleted');
END;

`;

const MIGRATION_V3 = `
ALTER TABLE measurements ADD COLUMN recorded_by TEXT REFERENCES operators(id);
ALTER TABLE risk_factors ADD COLUMN recorded_by TEXT REFERENCES operators(id);
ALTER TABLE risk_assessments ADD COLUMN recorded_by TEXT REFERENCES operators(id);
ALTER TABLE learning_notes ADD COLUMN recorded_by TEXT REFERENCES operators(id);
ALTER TABLE part_usages ADD COLUMN recorded_by TEXT REFERENCES operators(id);
ALTER TABLE repair_tickets ADD COLUMN created_by TEXT REFERENCES operators(id);
ALTER TABLE donor_boards ADD COLUMN created_by TEXT REFERENCES operators(id);
ALTER TABLE harvested_parts ADD COLUMN created_by TEXT REFERENCES operators(id);
ALTER TABLE cases ADD COLUMN created_by TEXT REFERENCES operators(id);
ALTER TABLE hypotheses ADD COLUMN created_by TEXT REFERENCES operators(id);
ALTER TABLE donor_boards ADD COLUMN test_evidence TEXT;
ALTER TABLE harvested_parts ADD COLUMN test_evidence TEXT;

CREATE TRIGGER validate_measurement_correction
BEFORE INSERT ON measurements
WHEN NEW.correction_of IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM measurements AS source
  WHERE source.id = NEW.correction_of
    AND source.ticket_id = NEW.ticket_id
    AND source.case_id IS NEW.case_id
    AND source.model = NEW.model
    AND source.board_revision = NEW.board_revision
    AND source.test_point = NEW.test_point
    AND source.mode = NEW.mode
    AND source.board_state = NEW.board_state
    AND source.unit = NEW.unit
    AND NOT EXISTS (
      SELECT 1 FROM measurements AS correction
      WHERE correction.correction_of = source.id
    )
)
BEGIN
  SELECT RAISE(ABORT, 'measurement correction must match the latest reading context');
END;

CREATE TRIGGER validate_donor_part_usage
BEFORE INSERT ON part_usages
WHEN EXISTS (
  SELECT 1 FROM part_usages WHERE harvested_part_id = NEW.harvested_part_id
) OR NOT EXISTS (
  SELECT 1 FROM harvested_parts
  WHERE id = NEW.harvested_part_id AND state = 'tested_good'
    AND length(trim(COALESCE(test_evidence, ''))) > 0
) OR NOT EXISTS (
  SELECT 1 FROM repair_tickets
  WHERE id = NEW.ticket_id AND status = 'in_repair' AND archived_at IS NULL
)
BEGIN
  SELECT RAISE(ABORT, 'donor part must be verified, unused, and linked to active repair');
END;

CREATE TRIGGER require_quality_check_during_qc
BEFORE INSERT ON quality_checks
WHEN NOT EXISTS (
  SELECT 1 FROM repair_tickets
  WHERE id = NEW.ticket_id AND status = 'qc' AND archived_at IS NULL
)
BEGIN
  SELECT RAISE(ABORT, 'quality checks can only be recorded during QC');
END;

CREATE TRIGGER validate_case_status_transition
BEFORE UPDATE OF status ON cases
WHEN NEW.status <> OLD.status AND NOT (
  (OLD.status = 'open' AND NEW.status IN ('parked','solved')) OR
  (OLD.status = 'parked' AND NEW.status IN ('open','solved'))
)
BEGIN
  SELECT RAISE(ABORT, 'invalid case status transition');
END;

CREATE TRIGGER require_case_solution_evidence
BEFORE UPDATE OF status ON cases
WHEN NEW.status = 'solved' AND (
  length(trim(COALESCE(NEW.summary, ''))) = 0 OR NOT (
    EXISTS (
      SELECT 1 FROM hypotheses
      WHERE case_id = NEW.id AND status = 'confirmed'
        AND length(trim(COALESCE(evidence, ''))) > 0
    ) OR EXISTS (
      SELECT 1 FROM measurements
      WHERE case_id = NEW.id AND length(trim(conditions)) > 0
    )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'solved case requires a summary and documented evidence');
END;

CREATE TRIGGER prevent_case_delete
BEFORE DELETE ON cases
BEGIN
  SELECT RAISE(ABORT, 'cases are retained as workshop history');
END;

CREATE TRIGGER validate_hypothesis_status_transition
BEFORE UPDATE OF status ON hypotheses
WHEN NEW.status <> OLD.status AND NOT (
  OLD.status = 'untested' AND NEW.status IN ('confirmed','rejected')
  AND length(trim(COALESCE(NEW.evidence, ''))) > 0
  AND EXISTS (SELECT 1 FROM cases WHERE id = NEW.case_id AND status = 'open')
)
BEGIN
  SELECT RAISE(ABORT, 'hypothesis result requires evidence on an open case');
END;

CREATE TRIGGER prevent_hypothesis_delete
BEFORE DELETE ON hypotheses
BEGIN
  SELECT RAISE(ABORT, 'hypotheses are retained as workshop history');
END;

CREATE TRIGGER prevent_learning_note_update
BEFORE UPDATE ON learning_notes
BEGIN
  SELECT RAISE(ABORT, 'learning notes are append-only');
END;

CREATE TRIGGER prevent_learning_note_delete
BEFORE DELETE ON learning_notes
BEGIN
  SELECT RAISE(ABORT, 'learning notes are append-only');
END;

CREATE TRIGGER prevent_risk_factor_update
BEFORE UPDATE ON risk_factors
BEGIN
  SELECT RAISE(ABORT, 'risk factors are append-only');
END;

CREATE TRIGGER prevent_risk_factor_delete
BEFORE DELETE ON risk_factors
BEGIN
  SELECT RAISE(ABORT, 'risk factors are append-only');
END;

CREATE TRIGGER prevent_risk_assessment_update
BEFORE UPDATE ON risk_assessments
BEGIN
  SELECT RAISE(ABORT, 'risk assessments are append-only');
END;

CREATE TRIGGER prevent_risk_assessment_delete
BEFORE DELETE ON risk_assessments
BEGIN
  SELECT RAISE(ABORT, 'risk assessments are append-only');
END;
`;

let database: SQLiteDatabase | null = null;

export function getDatabase(): SQLiteDatabase {
  if (database) return database;

  const db = openDatabaseSync(DATABASE_NAME);
  try {
    db.execSync('PRAGMA foreign_keys = ON;');
    db.execSync('PRAGMA journal_mode = WAL;');
    const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version;')?.user_version ?? 0;
    if (version > SCHEMA_VERSION) {
      throw new Error(`Database version ${version} is newer than supported version ${SCHEMA_VERSION}.`);
    }

    const migrations: Record<number, string> = {
      1: MIGRATION_V1,
      2: MIGRATION_V2,
      3: MIGRATION_V3,
    };

    for (let nextVersion = version + 1; nextVersion <= SCHEMA_VERSION; nextVersion += 1) {
      const migration = migrations[nextVersion];
      if (!migration) {
        throw new Error(`Missing database migration ${nextVersion}.`);
      }

      db.execSync('BEGIN IMMEDIATE;');
      try {
        db.execSync(migration);
        db.execSync(`PRAGMA user_version = ${nextVersion};`);
        db.execSync('COMMIT;');
      } catch (error) {
        db.execSync('ROLLBACK;');
        throw error;
      }
    }
  } catch (error) {
    db.closeSync();
    throw error;
  }

  database = db;
  return db;
}

export function withTransaction<T>(operation: (db: SQLiteDatabase) => T): T {
  const db = getDatabase();
  db.execSync('BEGIN IMMEDIATE;');
  try {
    const result = operation(db);
    db.execSync('COMMIT;');
    return result;
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }
}
