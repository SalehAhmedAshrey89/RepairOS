import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { ActionButton } from '../../src/components/ActionButton';
import { Field } from '../../src/components/Field';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { getBoardView, recordBoardMeasurement } from '../../src/repositories/board';
import { listTickets, type TicketListItem } from '../../src/repositories/tickets';
import { listCases, type CaseListItem } from '../../src/repositories/cases';
import { getCurrentOperator } from '../../src/repositories/operators';

type BoardResult = ReturnType<typeof getBoardView>;

function loadTickets() {
  try {
    return { tickets: listTickets(), cases: listCases(), error: null as string | null };
  } catch (caught) {
    return {
      tickets: [] as TicketListItem[],
      cases: [] as CaseListItem[],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل التذاكر.',
    };
  }
}

export default function BoardScreen() {
  const [initialTicketLoad] = useState(loadTickets);
  const [tickets, setTickets] = useState(initialTicketLoad.tickets);
  const [availableCases, setAvailableCases] = useState(initialTicketLoad.cases);
  const [ticketId, setTicketId] = useState('');
  const [caseId, setCaseId] = useState('');
  const [model, setModel] = useState('');
  const [boardRevision, setBoardRevision] = useState('');
  const [testPoint, setTestPoint] = useState('');
  const [mode, setMode] = useState('');
  const [boardState, setBoardState] = useState('');
  const [tool, setTool] = useState('');
  const [conditions, setConditions] = useState('');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('');
  const [correctionOf, setCorrectionOf] = useState('');
  const [verifiedGood, setVerifiedGood] = useState(false);
  const [result, setResult] = useState<BoardResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [initialError, setInitialError] = useState<string | null>(initialTicketLoad.error);

  const refreshTickets = () => {
    try {
      setTickets(listTickets());
      setAvailableCases(listCases().filter((caseRow) => !ticketId || caseRow.ticketId === ticketId));
      setInitialError(null);
    } catch (caught) {
      setInitialError(caught instanceof Error ? caught.message : 'تعذر تحميل التذاكر.');
    }
  };

  const chooseTicket = (ticket: TicketListItem) => {
    try {
      setTicketId(ticket.id);
      setAvailableCases(listCases().filter((caseRow) => caseRow.ticketId === ticket.id));
      setCaseId('');
      setModel(ticket.model);
      setBoardRevision(ticket.boardRevision ?? '');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل حالات أمر العمل.');
    }
  };
  const getStats = () => {
    try {
      setResult(getBoardView({ model, boardRevision, testPoint, mode, boardState, unit }));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر حساب مرجع BoardView.');
    }
  };
  const saveMeasurement = () => {
    try {
      const numericValue = Number(value);
      if (!value.trim() || !Number.isFinite(numericValue)) throw new Error('أدخل قيمة قياس رقمية صالحة.');
      recordBoardMeasurement({
        ticketId,
        caseId: caseId || undefined,
        operatorId: getCurrentOperator()?.id,
        measurement: {
          model, boardRevision, testPoint, mode, boardState, tool, conditions,
          value: numericValue,
          unit,
          measuredAt: new Date().toISOString(),
        },
        verifiedGood,
        correctionOf,
      });
      setValue('');
      setCorrectionOf('');
      setError(null);
      getStats();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل القياس.');
    }
  };

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>BoardView · مرجع القياس</Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right', lineHeight: 22 }}>
        لا يظهر مرجع ميداني إلا من خمس قراءات verified_good تطابق مفتاح البورد كاملًا. القيم الموقعة صالحة.
      </Text>
      {error || initialError ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error ?? initialError}</Text></Panel> : null}
      <ActionButton label="تحديث قائمة التذاكر" onPress={refreshTickets} />
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>تسجيل قراءة جديدة</Text>
        <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>
          المشغل الحالي: {getCurrentOperator()?.displayName ?? 'غير محدد — اختر ملفًا من المزيد'}
        </Text>
        {tickets.map((ticket) => (
          <Pressable key={ticket.id} onPress={() => chooseTicket(ticket)} style={{ backgroundColor: ticket.id === ticketId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 9 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{ticket.customerName} · {ticket.model}</Text>
          </Pressable>
        ))}
        {availableCases.filter((caseRow) => caseRow.ticketId === ticketId).map((caseRow) => (
          <Pressable key={caseRow.id} onPress={() => setCaseId(caseRow.id)} style={{ backgroundColor: caseRow.id === caseId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>ربط بالحالة: {caseRow.title} · {caseRow.status}</Text>
          </Pressable>
        ))}
        <Field label="طراز اللوحة" value={model} onChangeText={setModel} />
        <Field label="مراجعة اللوحة" value={boardRevision} onChangeText={setBoardRevision} />
        <Field label="نقطة الاختبار" value={testPoint} onChangeText={setTestPoint} />
        <Field label="وضع القياس (مثال: diode / voltage)" value={mode} onChangeText={setMode} />
        <Field label="حالة اللوحة (مثال: powered_off)" value={boardState} onChangeText={setBoardState} />
        <Field label="أداة القياس" value={tool} onChangeText={setTool} />
        <Field label="ظروف القياس" value={conditions} onChangeText={setConditions} multiline />
        <Field label="القيمة (يقبل السالب)" value={value} onChangeText={setValue} />
        <Field label="الوحدة" value={unit} onChangeText={setUnit} />
        <Field label="معرف القراءة المصححة (اختياري)" value={correctionOf} onChangeText={setCorrectionOf} />
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: verifiedGood }} onPress={() => setVerifiedGood((current) => !current)} style={{ padding: 10 }}>
          <Text style={{ color: verifiedGood ? '#43D9A3' : '#A7B2B7', textAlign: 'right' }}>
            {verifiedGood ? '✓ قراءة موثقة على لوحة سليمة' : '○ لم يتم التحقق من سلامة اللوحة'}
          </Text>
        </Pressable>
        <ActionButton label="حفظ قراءة append-only" onPress={saveMeasurement} disabled={!ticketId} />
        <ActionButton label="عرض الإحصاءات المطابقة" onPress={getStats} disabled={!model || !boardRevision || !testPoint || !mode || !boardState || !unit} />
      </Panel>
      {result ? (
        <Panel>
          <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>
            {result.status === 'field_data' ? 'مرجع ورشة (ليس حدًا مصنعياً)' : 'بيانات غير كافية'}
          </Text>
          <Text style={{ color: '#A7B2B7', textAlign: 'right', marginTop: 6 }}>
            عينات مطابقة: {result.count} · الوسيط: {result.median ?? '—'} · P10: {result.p10 ?? '—'} · P90: {result.p90 ?? '—'}
          </Text>
        </Panel>
      ) : null}
    </Screen>
  );
}
