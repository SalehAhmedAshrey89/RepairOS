import { getDatabase, withTransaction } from '../db/database';
import { boardStats, type BoardMatchKey } from '../domain/board';
import { validateMeasurement, type MeasurementContext } from '../domain/measurements';
import { createLocalId } from './ids';
import { getCurrentOperator } from './operators';
import { hasCapability, isOperatorRole } from '../domain/workflow';

export function recordBoardMeasurement(input: {
  ticketId: string;
  caseId?: string;
  operatorId?: string;
  measurement: MeasurementContext;
  verifiedGood: boolean;
  correctionOf?: string;
}): string {
  if (!input.ticketId.trim()) throw new Error('اختر أمر العمل قبل تسجيل القياس.');
  const validationError = validateMeasurement(input.measurement);
  if (validationError) throw new Error(validationError);
  const operatorId = input.operatorId ?? getCurrentOperator()?.id;
  if (!operatorId) throw new Error('اختر ملف مشغل فعالًا قبل تسجيل القياس.');
  const id = createLocalId('measurement');
  withTransaction((db) => {
    const ticket = db.getFirstSync<{ id: string }>(
      `SELECT id FROM repair_tickets
       WHERE id = ? AND archived_at IS NULL AND status NOT IN ('delivered','cancelled')`,
      input.ticketId,
    );
    if (!ticket) throw new Error('أمر العمل غير موجود أو مغلق.');
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'measurements.record')) {
      throw new Error('يتطلب تسجيل القياس ملف فني فعالًا.');
    }
    if (input.caseId) {
      const caseRow = db.getFirstSync<{ id: string }>(
        `SELECT id FROM cases WHERE id = ? AND ticket_id = ?`,
        input.caseId,
        input.ticketId,
      );
      if (!caseRow) throw new Error('يجب ربط القياس بحالة من أمر العمل نفسه.');
    }
    db.runSync(
      `INSERT INTO measurements (
        id, ticket_id, case_id, model, board_revision, test_point, mode, board_state,
        tool, conditions, value, unit, verified_good, correction_of, measured_at, recorded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.ticketId,
      input.caseId ?? null,
      input.measurement.model.trim(),
      input.measurement.boardRevision.trim(),
      input.measurement.testPoint.trim(),
      input.measurement.mode.trim(),
      input.measurement.boardState.trim(),
      input.measurement.tool.trim(),
      input.measurement.conditions.trim(),
      input.measurement.value,
      input.measurement.unit.trim(),
      input.verifiedGood ? 1 : 0,
      input.correctionOf?.trim() || null,
      input.measurement.measuredAt,
      operatorId,
    );
  });
  return id;
}

export function getBoardView(key: BoardMatchKey) {
  const samples = getDatabase().getAllSync<{
    value: number;
    verifiedGood: number;
    model: string;
    boardRevision: string;
    testPoint: string;
    mode: string;
    boardState: string;
    unit: string;
  }>(
    `SELECT measurement.value, measurement.verified_good AS verifiedGood,
      measurement.model, measurement.board_revision AS boardRevision,
      measurement.test_point AS testPoint, measurement.mode,
      measurement.board_state AS boardState, measurement.unit
     FROM measurements AS measurement
     WHERE measurement.verified_good = 1
       AND NOT EXISTS (
         SELECT 1 FROM measurements AS correction
         WHERE correction.correction_of = measurement.id
       )`,
  );
  return boardStats(
    samples.map((sample) => ({
      value: sample.value,
      verifiedGood: sample.verifiedGood === 1,
      key: {
        model: sample.model,
        boardRevision: sample.boardRevision,
        testPoint: sample.testPoint,
        mode: sample.mode,
        boardState: sample.boardState,
        unit: sample.unit,
      },
    })),
    key,
  );
}
