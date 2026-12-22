import { getDatabase } from '../db/database';
import { createLocalId } from './ids';
import { getCurrentOperator } from './operators';
import { hasCapability, isOperatorRole } from '../domain/workflow';

export interface LearningNote {
  id: string;
  ticketId: string;
  category: 'failure' | 'unresolved';
  assumption: string;
  truth: string;
  earlyCheck: string;
  createdAt: string;
  model: string;
}

export function listLearningNotes(): LearningNote[] {
  return getDatabase().getAllSync<LearningNote>(`
    SELECT note.id, note.ticket_id AS ticketId, note.category, note.assumption,
      note.truth, note.early_check AS earlyCheck, note.created_at AS createdAt,
      device.model
    FROM learning_notes AS note
    JOIN repair_tickets AS ticket ON ticket.id = note.ticket_id
    JOIN devices AS device ON device.id = ticket.device_id
    ORDER BY note.created_at DESC LIMIT 100
  `);
}

export function addLearningNote(input: {
  ticketId: string;
  category: LearningNote['category'];
  operatorId?: string;
  assumption: string;
  truth: string;
  earlyCheck: string;
}): string {
  if (![input.ticketId, input.assumption, input.truth, input.earlyCheck].every((value) => value.trim())) {
    throw new Error('أمر العمل والافتراض والحقيقة والفحص المبكر كلها مطلوبة.');
  }
  if (input.category !== 'failure' && input.category !== 'unresolved') {
    throw new Error('تصنيف التعلم غير صالح.');
  }
  const operatorId = input.operatorId ?? getCurrentOperator()?.id;
  if (!operatorId) throw new Error('اختر ملف مشغل فعالًا قبل حفظ درس التعلم.');
  const operator = getDatabase().getFirstSync<{ role: string; active: number }>(
    'SELECT role, active FROM operators WHERE id = ?',
    operatorId,
  );
  if (!operator || operator.active !== 1 || !isOperatorRole(operator.role) || !hasCapability(operator.role, 'cases.manage')) {
    throw new Error('يتطلب توثيق التعلم ملفًا فنيًا فعالًا.');
  }
  const id = createLocalId('learning');
  getDatabase().runSync(
    `INSERT INTO learning_notes (id, ticket_id, category, assumption, truth, early_check, recorded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.ticketId,
    input.category,
    input.assumption.trim(),
    input.truth.trim(),
    input.earlyCheck.trim(),
    operatorId,
  );
  return id;
}
