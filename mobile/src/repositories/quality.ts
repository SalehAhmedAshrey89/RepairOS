import { getDatabase, withTransaction } from '../db/database';
import { hasCapability, isOperatorRole } from '../domain/workflow';
import { createLocalId } from './ids';

export interface QualityCheckRecord {
  id: string;
  checkKey: string;
  label: string;
  result: 'pass' | 'fail' | 'na';
  required: number;
  evidence: string | null;
  supersedesId: string | null;
}

export function listQualityChecks(ticketId: string): QualityCheckRecord[] {
  return getDatabase().getAllSync<QualityCheckRecord>(
    `SELECT id, check_key AS checkKey, label, result, required,
      evidence, supersedes_id AS supersedesId
     FROM quality_checks AS check_row
     WHERE ticket_id = ? AND NOT EXISTS (
       SELECT 1 FROM quality_checks AS correction WHERE correction.supersedes_id = check_row.id
     )
     ORDER BY checked_at`,
    ticketId,
  );
}

export function recordQualityCheck(input: {
  ticketId: string;
  operatorId: string;
  key: string;
  label: string;
  result: 'pass' | 'fail' | 'na';
  evidence: string;
  required: boolean;
  supersedesId?: string;
}): string {
  if (![input.ticketId, input.operatorId, input.key, input.label, input.evidence].every((value) => value.trim())) {
    throw new Error('التذكرة والمشغل والبند والنتيجة ودليل الفحص مطلوبة.');
  }
  if (!['pass', 'fail', 'na'].includes(input.result)) throw new Error('نتيجة فحص الجودة غير صالحة.');
  const id = createLocalId('qc');
  withTransaction((db) => {
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      input.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'quality.perform')) {
      throw new Error('ملف فني فعال مطلوب لتسجيل فحص الجودة.');
    }
    db.runSync(
      `INSERT INTO quality_checks
       (id, ticket_id, supersedes_id, check_key, label, result, required, evidence, inspector_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.ticketId,
      input.supersedesId?.trim() || null,
      input.key.trim(),
      input.label.trim(),
      input.result,
      input.required ? 1 : 0,
      input.evidence.trim(),
      input.operatorId,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('quality_check', ?, ?, 'recorded', ?)`,
      id,
      input.operatorId,
      JSON.stringify({ ticketId: input.ticketId, result: input.result, required: input.required }),
    );
  });
  return id;
}
