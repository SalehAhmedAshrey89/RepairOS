import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'repairos-v3.db';
export const SCHEMA_VERSION = 1;

const MIGRATION_V1 = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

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

let database: SQLiteDatabase | null = null;

export function getDatabase(): SQLiteDatabase {
  if (database) return database;

  database = openDatabaseSync(DATABASE_NAME);
  database.execSync('PRAGMA foreign_keys = ON;');
  const version = database.getFirstSync<{ user_version: number }>('PRAGMA user_version;');

  if (!version || version.user_version < SCHEMA_VERSION) {
    database.execSync('BEGIN IMMEDIATE;');
    try {
      database.execSync(MIGRATION_V1);
      database.execSync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
      database.execSync('COMMIT;');
    } catch (error) {
      database.execSync('ROLLBACK;');
      throw error;
    }
  }

  return database;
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
