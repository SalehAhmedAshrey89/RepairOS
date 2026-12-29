import { calculateRisk, type RiskFactor } from '../domain/risk';
import { getDatabase, withTransaction } from '../db/database';
import { createLocalId } from './ids';
import { hasCapability, isOperatorRole } from '../domain/workflow';

export interface RiskTicket {
  id: string;
  model: string;
  boardRevision: string | null;
  status: string;
  customerName: string;
}

export interface RiskAssessmentRecord {
  id: string;
  ticketId: string;
  score: number;
  level: string;
  confidence: string;
  sampleCount: number;
  createdAt: string;
}

export interface RiskFactorRecord {
  id: string;
  label: string;
  points: number;
  evidence: string;
  sourceType: string;
}

export function listRiskTickets(): RiskTicket[] {
  return getDatabase().getAllSync<RiskTicket>(`
    SELECT ticket.id, device.model, device.board_revision AS boardRevision,
      ticket.status, customer.name AS customerName
    FROM repair_tickets AS ticket
    JOIN devices AS device ON device.id = ticket.device_id
    JOIN customers AS customer ON customer.id = ticket.customer_id
    WHERE ticket.archived_at IS NULL AND ticket.status NOT IN ('delivered','cancelled')
    ORDER BY ticket.received_at DESC
  `);
}

export function listRiskAssessments(ticketId: string): RiskAssessmentRecord[] {
  return getDatabase().getAllSync<RiskAssessmentRecord>(
    `SELECT id, ticket_id AS ticketId, score, level, confidence,
      sample_count AS sampleCount, created_at AS createdAt
     FROM risk_assessments WHERE ticket_id = ? ORDER BY created_at DESC`,
    ticketId,
  );
}

export function listRiskFactors(ticketId: string): RiskFactorRecord[] {
  return getDatabase().getAllSync<RiskFactorRecord>(
    `SELECT id, factor_label AS label, points, evidence, source_type AS sourceType
     FROM risk_factors WHERE ticket_id = ? ORDER BY created_at DESC`,
    ticketId,
  );
}

export function recordRiskAssessment(
  ticketId: string,
  factors: RiskFactor[],
  operatorId: string,
): RiskAssessmentRecord {
  if (!ticketId.trim()) throw new Error('اختر أمر العمل أولًا.');
  if (!operatorId.trim()) throw new Error('اختر ملف مشغل فعالًا قبل حفظ تقييم المخاطر.');
  if (factors.length === 0) throw new Error('أضف عامل خطر واحدًا على الأقل مع دليله.');
  const assessmentId = createLocalId('risk');

  return withTransaction((db) => {
    const ticket = db.getFirstSync<{ id: string }>(
      'SELECT id FROM repair_tickets WHERE id = ? AND archived_at IS NULL',
      ticketId,
    );
    if (!ticket) throw new Error('أمر العمل غير موجود أو مؤرشف.');
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'tickets.diagnose')) {
      throw new Error('يتطلب تقييم المخاطر ملف فني فعالًا.');
    }
    const similarCaseCount = db.getFirstSync<{ count: number }>(
      `SELECT COUNT(*) AS count
       FROM cases AS case_row
       JOIN repair_tickets AS related_ticket ON related_ticket.id = case_row.ticket_id
       JOIN devices AS related_device ON related_device.id = related_ticket.device_id
       JOIN devices AS current_device ON current_device.id = (
         SELECT device_id FROM repair_tickets WHERE id = ?
       )
       WHERE case_row.status = 'solved'
         AND length(trim(COALESCE(case_row.summary, ''))) > 0
         AND related_device.model = current_device.model
         AND related_device.board_revision = current_device.board_revision`,
      ticketId,
    )?.count ?? 0;
    const result = calculateRisk(factors, similarCaseCount);
    for (const factor of factors) {
      db.runSync(
        `INSERT INTO risk_factors
         (id, ticket_id, factor_key, factor_label, points, evidence, source_type, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        createLocalId('risk_factor'),
        ticketId,
        factor.key,
        factor.label,
        factor.points,
        factor.evidence,
        factor.sourceType,
        operatorId,
      );
    }
    db.runSync(
      `INSERT INTO risk_assessments
       (id, ticket_id, score, level, confidence, sample_count, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      assessmentId,
      ticketId,
      result.score,
      result.level,
      result.confidence,
      similarCaseCount,
      operatorId,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('risk_assessment', ?, ?, 'recorded', ?)`,
      assessmentId,
      operatorId,
      JSON.stringify({ ticketId, factorCount: factors.length, score: result.score }),
    );
    return {
      id: assessmentId,
      ticketId,
      score: result.score,
      level: result.level,
      confidence: result.confidence,
      sampleCount: similarCaseCount,
      createdAt: new Date().toISOString(),
    };
  });
}
