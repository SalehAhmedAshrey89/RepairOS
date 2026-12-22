import { getDatabase, withTransaction } from '../db/database';
import { canParkCase, hasCapability, isOperatorRole } from '../domain/workflow';
import { suggestSimilarCases, type CaseToCompare, type SimilarCaseSuggestion } from '../domain/similarity';
import { createLocalId } from './ids';

export interface CaseListItem {
  id: string;
  ticketId: string;
  title: string;
  status: string;
  summary: string | null;
  model: string;
  boardRevision: string | null;
}

export interface Hypothesis {
  id: string;
  statement: string;
  testPlan: string;
  status: 'untested' | 'confirmed' | 'rejected';
  evidence: string | null;
}

export interface CaseInput extends CaseToCompare {
  ticketId: string;
  title: string;
  operatorId: string;
}

function assertCaseOperator(db: ReturnType<typeof getDatabase>, operatorId: string): void {
  const operator = db.getFirstSync<{ role: string; active: number }>(
    'SELECT role, active FROM operators WHERE id = ?',
    operatorId,
  );
  if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'cases.manage')) {
    throw new Error('يتطلب تعديل Case Lab ملف فني فعالًا.');
  }
}

export function listCases(): CaseListItem[] {
  return getDatabase().getAllSync<CaseListItem>(`
    SELECT case_row.id, case_row.ticket_id AS ticketId, case_row.title,
      case_row.status, case_row.summary, device.model,
      device.board_revision AS boardRevision
    FROM cases AS case_row
    JOIN repair_tickets AS ticket ON ticket.id = case_row.ticket_id
    JOIN devices AS device ON device.id = ticket.device_id
    WHERE ticket.archived_at IS NULL
    ORDER BY case_row.updated_at DESC
    LIMIT 100
  `);
}

export function createCase(input: CaseInput): string {
  if (!input.ticketId.trim() || !input.title.trim() || !input.model.trim() || !input.boardRevision.trim() || !input.operatorId.trim()) {
    throw new Error('أمر العمل والمشغل والعنوان والطراز ومراجعة اللوحة مطلوبة.');
  }
  const caseId = createLocalId('case');
  return withTransaction((db) => {
    assertCaseOperator(db, input.operatorId);
    const ticket = db.getFirstSync<{ id: string }>(
      `SELECT id FROM repair_tickets
       WHERE id = ? AND archived_at IS NULL AND status NOT IN ('delivered','cancelled')`,
      input.ticketId,
    );
    if (!ticket) throw new Error('أمر العمل غير موجود أو مغلق.');
    db.runSync(
      `INSERT INTO cases (id, ticket_id, title, status, created_by)
       VALUES (?, ?, ?, 'open', ?)`,
      caseId,
      input.ticketId,
      input.title.trim(),
      input.operatorId,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('case', ?, ?, 'created', ?)`,
      caseId,
      input.operatorId,
      JSON.stringify({ ticketId: input.ticketId }),
    );
    return caseId;
  });
}

export function addHypothesis(caseId: string, statement: string, testPlan: string, operatorId: string): string {
  if (!caseId.trim() || !statement.trim() || !testPlan.trim() || !operatorId.trim()) {
    throw new Error('الفرضية وخطة الاختبار والمشغل مطلوبة.');
  }
  const id = createLocalId('hypothesis');
  withTransaction((db) => {
    assertCaseOperator(db, operatorId);
    const caseRow = db.getFirstSync<{ id: string; status: string }>(
      'SELECT id, status FROM cases WHERE id = ?',
      caseId,
    );
    if (!caseRow || caseRow.status !== 'open') throw new Error('يمكن إضافة فرضيات للحالة المفتوحة فقط.');
    db.runSync(
      `INSERT INTO hypotheses (id, case_id, statement, test_plan, status, created_by)
       VALUES (?, ?, ?, ?, 'untested', ?)`,
      id,
      caseId,
      statement.trim(),
      testPlan.trim(),
      operatorId,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('hypothesis', ?, ?, 'created', ?)`,
      id,
      operatorId,
      JSON.stringify({ caseId }),
    );
  });
  return id;
}

export function listHypotheses(caseId: string): Hypothesis[] {
  return getDatabase().getAllSync<Hypothesis>(
    `SELECT id, statement, test_plan AS testPlan, status, evidence
     FROM hypotheses WHERE case_id = ? ORDER BY created_at`,
    caseId,
  );
}

export function recordHypothesisOutcome(
  hypothesisId: string,
  status: 'confirmed' | 'rejected',
  evidence: string,
  operatorId: string,
): void {
  if (!hypothesisId.trim() || !evidence.trim() || !operatorId.trim()) throw new Error('نتيجة الفرضية ودليلها والمشغل مطلوبة.');
  if (status !== 'confirmed' && status !== 'rejected') throw new Error('نتيجة الفرضية غير صالحة.');
  withTransaction((db) => {
    assertCaseOperator(db, operatorId);
    const update = db.runSync(
      `UPDATE hypotheses
       SET status = ?, evidence = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'untested'
         AND EXISTS (SELECT 1 FROM cases WHERE id = hypotheses.case_id AND status = 'open')`,
      status,
      evidence.trim(),
      hypothesisId,
    );
    if (update.changes !== 1) throw new Error('الفرضية غير موجودة أو سُجلت نتيجتها أو الحالة ليست مفتوحة.');
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('hypothesis', ?, ?, 'outcome_recorded', ?)`,
      hypothesisId,
      operatorId,
      JSON.stringify({ status, evidence: evidence.trim() }),
    );
  });
}

export function solveCase(caseId: string, summary: string, operatorId: string): void {
  if (!caseId.trim() || !summary.trim() || !operatorId.trim()) throw new Error('اكتب خلاصة مدعومة بالأدلة واختر المشغل قبل إغلاق الحالة.');
  withTransaction((db) => {
    assertCaseOperator(db, operatorId);
    const evidence = db.getFirstSync<{ count: number }>(
      `SELECT
        (SELECT COUNT(*) FROM hypotheses
         WHERE case_id = ? AND status = 'confirmed' AND length(trim(COALESCE(evidence, ''))) > 0) +
        (SELECT COUNT(*) FROM measurements
         WHERE case_id = ? AND length(trim(conditions)) > 0) AS count`,
      caseId,
      caseId,
    )?.count ?? 0;
    if (evidence < 1) throw new Error('لا تُغلق الحالة قبل توثيق قياس أو فرضية مؤكدة بدليل.');
    const update = db.runSync(
      `UPDATE cases
       SET status = 'solved', summary = ?, solved_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status IN ('open','parked')`,
      summary.trim(),
      caseId,
    );
    if (update.changes !== 1) throw new Error('تعذر إغلاق الحالة؛ تحقق من حالتها الحالية.');
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('case', ?, ?, 'solved', ?)`,
      caseId,
      operatorId,
      JSON.stringify({ summary: summary.trim() }),
    );
  });
}

export function parkCase(
  caseId: string,
  input: { summary: string; exclusions: string; exclusionReasons: string; nextHypothesis: string },
  operatorId: string,
): void {
  if (!operatorId.trim() || !canParkCase(input)) throw new Error('يتطلب إيقاف الحالة مشغلًا وملخصًا واستبعادات وأسبابها وفرضية تالية.');
  withTransaction((db) => {
    assertCaseOperator(db, operatorId);
    const update = db.runSync(
      `UPDATE cases
       SET status = 'parked', summary = ?, exclusions = ?, exclusion_reasons = ?,
           next_hypothesis = ?, parked_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'open'`,
      input.summary.trim(),
      input.exclusions.trim(),
      input.exclusionReasons.trim(),
      input.nextHypothesis.trim(),
      caseId,
    );
    if (update.changes !== 1) throw new Error('لم يتم العثور على حالة مفتوحة لإيقافها.');
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('case', ?, ?, 'parked', ?)`,
      caseId,
      operatorId,
      JSON.stringify({ summary: input.summary.trim(), nextHypothesis: input.nextHypothesis.trim() }),
    );
  });
}

export function reopenCase(caseId: string, operatorId: string): void {
  if (!caseId.trim() || !operatorId.trim()) throw new Error('الحالة والمشغل مطلوبان لإعادة فتح الحالة.');
  withTransaction((db) => {
    assertCaseOperator(db, operatorId);
    const update = db.runSync(
      `UPDATE cases SET status = 'open', updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'parked'`,
      caseId,
    );
    if (update.changes !== 1) throw new Error('يمكن إعادة فتح الحالة الموقوفة فقط.');
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action)
       VALUES ('case', ?, ?, 'reopened')`,
      caseId,
      operatorId,
    );
  });
}

export function getSimilarCases(input: CaseInput): SimilarCaseSuggestion[] {
  const history = getDatabase().getAllSync<{
    id: string;
    model: string;
    boardRevision: string;
    status: string;
    summary: string;
    symptoms: string | null;
  }>(
    `SELECT case_row.id, device.model, device.board_revision AS boardRevision,
      case_row.status, COALESCE(case_row.summary, '') AS summary,
      group_concat(symptom.description, '|') AS symptoms
     FROM cases AS case_row
     JOIN repair_tickets AS ticket ON ticket.id = case_row.ticket_id
     JOIN devices AS device ON device.id = ticket.device_id
     LEFT JOIN symptoms AS symptom ON symptom.ticket_id = ticket.id
     WHERE case_row.status = 'solved'
     GROUP BY case_row.id`,
  );
  return suggestSimilarCases(input, history.map((row) => ({
    id: row.id,
    model: row.model,
    boardRevision: row.boardRevision,
    symptomTags: row.symptoms?.split('|') ?? [],
    outcome: row.status,
    evidenceSummary: row.summary,
  })));
}
