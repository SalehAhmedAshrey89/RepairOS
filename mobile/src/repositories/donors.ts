import { getDatabase, withTransaction } from '../db/database';
import { createLocalId } from './ids';
import { hasCapability, isOperatorRole } from '../domain/workflow';

export type DonorState = 'untested' | 'tested_good' | 'used' | 'dead';

export interface DonorBoard {
  id: string;
  model: string;
  boardRevision: string | null;
  serialNumber: string | null;
  state: DonorState;
  reflowCount: number;
  location: string | null;
  testEvidence: string | null;
}

export interface HarvestedPart {
  id: string;
  donorBoardId: string;
  reference: string;
  state: DonorState;
  location: string | null;
  testEvidence: string | null;
}

export function listDonorBoards(): DonorBoard[] {
  return getDatabase().getAllSync<DonorBoard>(
    `SELECT id, model, board_revision AS boardRevision, serial_number AS serialNumber,
      state, reflow_count AS reflowCount, location, test_evidence AS testEvidence
     FROM donor_boards ORDER BY created_at DESC LIMIT 100`,
  );
}

export function listHarvestedParts(donorBoardId: string): HarvestedPart[] {
  return getDatabase().getAllSync<HarvestedPart>(
    `SELECT id, donor_board_id AS donorBoardId, reference, state, location,
      test_evidence AS testEvidence
     FROM harvested_parts WHERE donor_board_id = ? ORDER BY created_at DESC`,
    donorBoardId,
  );
}

export function createDonorBoard(input: {
  model: string;
  boardRevision: string;
  serialNumber: string;
  state: DonorState;
  location: string;
  testEvidence: string;
  operatorId: string;
}): string {
  if (!input.model.trim() || !input.boardRevision.trim() || !input.location.trim() || !input.operatorId.trim()) {
    throw new Error('طراز لوحة المتبرع ومراجعتها وموقعها والمشغل مطلوبة.');
  }
  if (!['untested', 'tested_good', 'used', 'dead'].includes(input.state)) {
    throw new Error('حالة لوحة المتبرع غير صالحة.');
  }
  if (input.state === 'tested_good' && !input.testEvidence.trim()) {
    throw new Error('لا تعتمد لوحة المتبرع سليمة دون دليل اختبار.');
  }
  const id = createLocalId('donor');
  withTransaction((db) => {
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      input.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'tickets.repair')) {
      throw new Error('يتطلب تسجيل لوحة متبرع ملفًا فنيًا فعالًا.');
    }
    db.runSync(
      `INSERT INTO donor_boards
       (id, model, board_revision, serial_number, state, location, created_by, test_evidence)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.model.trim(),
      input.boardRevision.trim(),
      input.serialNumber.trim() || null,
      input.state,
      input.location.trim(),
      input.operatorId,
      input.testEvidence.trim() || null,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('donor_board', ?, ?, 'created', ?)`,
      id,
      input.operatorId,
      JSON.stringify({ model: input.model.trim(), boardRevision: input.boardRevision.trim() }),
    );
  });
  return id;
}

export function addHarvestedPart(input: {
  donorBoardId: string;
  reference: string;
  state: DonorState;
  location: string;
  testEvidence: string;
  operatorId: string;
}): string {
  if (!input.donorBoardId.trim() || !input.reference.trim() || !input.location.trim() || !input.operatorId.trim()) {
    throw new Error('لوحة المصدر ومرجع القطعة وموقع التخزين والمشغل مطلوبة.');
  }
  const id = createLocalId('harvested_part');
  if (!['untested', 'tested_good', 'used', 'dead'].includes(input.state)) {
    throw new Error('حالة القطعة المستخلصة غير صالحة.');
  }
  if (input.state === 'tested_good' && !input.testEvidence.trim()) {
    throw new Error('لا تعتمد القطعة سليمة دون دليل اختبار.');
  }
  withTransaction((db) => {
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      input.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'tickets.repair')) {
      throw new Error('يتطلب تسجيل القطعة المستخلصة ملفًا فنيًا فعالًا.');
    }
    db.runSync(
      `INSERT INTO harvested_parts
       (id, donor_board_id, reference, state, location, created_by, test_evidence)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.donorBoardId,
      input.reference.trim(),
      input.state,
      input.location.trim(),
      input.operatorId,
      input.testEvidence.trim() || null,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('harvested_part', ?, ?, 'created', ?)`,
      id,
      input.operatorId,
      JSON.stringify({ donorBoardId: input.donorBoardId, reference: input.reference.trim() }),
    );
  });
  return id;
}

export function recordPartUsage(input: {
  harvestedPartId: string;
  ticketId: string;
  operation: string;
  note: string;
  operatorId: string;
}): string {
  if (![input.harvestedPartId, input.ticketId, input.operation, input.note, input.operatorId].every((value) => value.trim())) {
    throw new Error('القطعة وأمر العمل والمشغل والعملية وملاحظة الاستخدام مطلوبة.');
  }
  const usageId = createLocalId('part_usage');
  withTransaction((db) => {
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      input.operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'tickets.repair')) {
      throw new Error('يتطلب استخدام قطعة متبرع بها مشغلًا فنيًا فعالًا.');
    }
    const part = db.getFirstSync<{ state: DonorState; testEvidence: string | null }>(
      'SELECT state, test_evidence AS testEvidence FROM harvested_parts WHERE id = ?',
      input.harvestedPartId,
    );
    if (!part || part.state !== 'tested_good' || !part.testEvidence?.trim()) {
      throw new Error('يجب التحقق من سلامة القطعة وتوثيق دليلها قبل استخدامها.');
    }
    const ticket = db.getFirstSync<{ id: string }>(
      `SELECT id FROM repair_tickets
       WHERE id = ? AND status = 'in_repair' AND archived_at IS NULL`,
      input.ticketId,
    );
    if (!ticket) throw new Error('يُسجل استخدام القطعة على أمر عمل قيد الإصلاح فقط.');
    db.runSync(
      `INSERT INTO part_usages (id, harvested_part_id, ticket_id, operation, note, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      usageId,
      input.harvestedPartId,
      input.ticketId,
      input.operation.trim(),
      input.note.trim(),
      input.operatorId,
    );
    db.runSync("UPDATE harvested_parts SET state = 'used', updated_at = CURRENT_TIMESTAMP WHERE id = ?", input.harvestedPartId);
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('harvested_part', ?, ?, 'used_in_repair', ?)`,
      input.harvestedPartId,
      input.operatorId,
      JSON.stringify({ ticketId: input.ticketId, operation: input.operation.trim(), usageId }),
    );
  });
  return usageId;
}

export function recordDonorBoardReflow(donorBoardId: string, operatorId: string): number {
  if (!donorBoardId.trim() || !operatorId.trim()) throw new Error('اختر لوحة متبرع ومشغلًا فعالًا.');
  return withTransaction((db) => {
    const operator = db.getFirstSync<{ role: string; active: number }>(
      'SELECT role, active FROM operators WHERE id = ?',
      operatorId,
    );
    if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'tickets.repair')) {
      throw new Error('يتطلب تسجيل إعادة اللحام ملفًا فنيًا فعالًا.');
    }
    const board = db.getFirstSync<{ reflowCount: number }>(
      'SELECT reflow_count AS reflowCount FROM donor_boards WHERE id = ?',
      donorBoardId,
    );
    if (!board) throw new Error('لوحة المتبرع غير موجودة.');
    const nextCount = board.reflowCount + 1;
    db.runSync(
      'UPDATE donor_boards SET reflow_count = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      nextCount,
      donorBoardId,
    );
    db.runSync(
      `INSERT INTO audit_log (entity_type, entity_id, actor_id, action, detail)
       VALUES ('donor_board', ?, ?, 'reflow_recorded', ?)`,
      donorBoardId,
      operatorId,
      JSON.stringify({ reflowCount: nextCount }),
    );
    return nextCount;
  });
}
