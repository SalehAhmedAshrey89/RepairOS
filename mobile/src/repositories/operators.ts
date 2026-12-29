import { getDatabase } from '../db/database';
import { hasCapability, isOperatorRole, type OperatorRole } from '../domain/workflow';
import { createLocalId } from './ids';

export interface OperatorProfile {
  id: string;
  displayName: string;
  role: OperatorRole;
  active: number;
}

export function listOperators(): OperatorProfile[] {
  return getDatabase().getAllSync<OperatorProfile>(
    `SELECT id, display_name AS displayName, role, active
     FROM operators ORDER BY active DESC, display_name`,
  );
}

export function createOperator(displayName: string, role: OperatorRole): string {
  if (!displayName.trim() || !isOperatorRole(role)) throw new Error('اسم المشغل ودوره التشغيلي مطلوبان.');
  const id = createLocalId('operator');
  getDatabase().runSync(
    'INSERT INTO operators (id, display_name, role) VALUES (?, ?, ?)',
    id,
    displayName.trim(),
    role,
  );
  return id;
}

export function setCurrentOperator(operatorId: string): void {
  if (!operatorId.trim()) throw new Error('اختر ملف مشغل فعالًا.');
  const operator = getDatabase().getFirstSync<{ id: string; active: number; role: string }>(
    'SELECT id, active, role FROM operators WHERE id = ?',
    operatorId,
  );
  if (!operator || operator.active !== 1 || !isOperatorRole(operator.role)) {
    throw new Error('ملف المشغل غير موجود أو غير فعال.');
  }
  getDatabase().runSync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('current_operator_id', ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`,
    operatorId,
  );
}

export function getCurrentOperator(): OperatorProfile | null {
  const selected = getDatabase().getFirstSync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'current_operator_id'",
  )?.value;
  if (!selected) return null;
  const operator = getDatabase().getFirstSync<OperatorProfile>(
    `SELECT id, display_name AS displayName, role, active
     FROM operators WHERE id = ? AND active = 1`,
    selected,
  );
  return operator && isOperatorRole(operator.role) ? operator : null;
}

export function canCurrentOperator(capability: Parameters<typeof hasCapability>[1]): boolean {
  const current = getCurrentOperator();
  return current ? hasCapability(current.role, capability) : false;
}
