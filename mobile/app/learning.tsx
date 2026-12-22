import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { ActionButton } from '../src/components/ActionButton';
import { Field } from '../src/components/Field';
import { Panel } from '../src/components/Panel';
import { Screen } from '../src/components/Screen';
import { addLearningNote, listLearningNotes, type LearningNote } from '../src/repositories/learning';
import { listTickets, type TicketListItem } from '../src/repositories/tickets';
import { getCurrentOperator } from '../src/repositories/operators';

function loadLearningData() {
  try {
    return { tickets: listTickets(), notes: listLearningNotes(), error: null as string | null };
  } catch (caught) {
    return {
      tickets: [] as TicketListItem[],
      notes: [] as LearningNote[],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل سجل التعلم.',
    };
  }
}

export default function LearningScreen() {
  const [initialData] = useState(loadLearningData);
  const [tickets, setTickets] = useState(initialData.tickets);
  const [notes, setNotes] = useState(initialData.notes);
  const [ticketId, setTicketId] = useState('');
  const [category, setCategory] = useState<LearningNote['category']>('failure');
  const [assumption, setAssumption] = useState('');
  const [truth, setTruth] = useState('');
  const [earlyCheck, setEarlyCheck] = useState('');
  const [error, setError] = useState<string | null>(initialData.error);

  const refresh = () => {
    try {
      setTickets(listTickets());
      setNotes(listLearningNotes());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل سجل التعلم.');
    }
  };
  const save = () => {
    try {
      addLearningNote({ ticketId, category, assumption, truth, earlyCheck, operatorId: getCurrentOperator()?.id });
      setAssumption('');
      setTruth('');
      setEarlyCheck('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر حفظ درس التعلم.');
    }
  };

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>Learning · سجل التعلم</Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>حوّل الإخفاقات والحالات غير المحسومة إلى فحص مبكر قابل للتطبيق.</Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>
        المشغل الحالي: {getCurrentOperator()?.displayName ?? 'غير محدد — اختر ملفًا من المزيد'}
      </Text>
      <ActionButton label="تحديث سجل التعلم" onPress={refresh} />
      {error ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error}</Text></Panel> : null}
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>توثيق درس</Text>
        {tickets.map((ticket) => (
          <Pressable key={ticket.id} onPress={() => setTicketId(ticket.id)} style={{ backgroundColor: ticket.id === ticketId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{ticket.customerName} · {ticket.model} · {ticket.status}</Text>
          </Pressable>
        ))}
        {(['failure', 'unresolved'] as const).map((value) => (
          <Pressable key={value} onPress={() => setCategory(value)} style={{ backgroundColor: category === value ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{value === 'failure' ? 'إخفاق' : 'غير محسومة'}</Text>
          </Pressable>
        ))}
        <Field label="ما الافتراض الذي بدأنا به؟" value={assumption} onChangeText={setAssumption} multiline />
        <Field label="ما الذي أثبته الواقع؟" value={truth} onChangeText={setTruth} multiline />
        <Field label="ما الفحص المبكر الذي كان سيختصر العمل؟" value={earlyCheck} onChangeText={setEarlyCheck} multiline />
        <ActionButton label="حفظ الدرس" onPress={save} disabled={!ticketId || !assumption.trim() || !truth.trim() || !earlyCheck.trim()} />
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>سجل الدروس</Text>
        {notes.map((item) => (
          <Panel key={item.id}>
            <Text style={{ color: '#43D9A3', fontWeight: '700', textAlign: 'right' }}>{item.model} · {item.category} · {item.createdAt}</Text>
            <Text style={{ color: '#A7B2B7', textAlign: 'right', marginTop: 4 }}>الافتراض: {item.assumption}</Text>
            <Text style={{ color: '#A7B2B7', textAlign: 'right', marginTop: 4 }}>الحقيقة: {item.truth}</Text>
            <Text style={{ color: '#A7B2B7', textAlign: 'right', marginTop: 4 }}>الفحص المبكر: {item.earlyCheck}</Text>
          </Panel>
        ))}
        {notes.length === 0 ? <Text style={{ color: '#68777E', textAlign: 'right' }}>لا توجد دروس مسجلة.</Text> : null}
      </Panel>
    </Screen>
  );
}
