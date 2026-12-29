import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ActionButton } from '../../src/components/ActionButton';
import { Field } from '../../src/components/Field';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import {
  addHypothesis,
  createCase,
  getSimilarCases,
  listHypotheses,
  listCases,
  parkCase,
  recordHypothesisOutcome,
  reopenCase,
  solveCase,
  type CaseListItem,
  type Hypothesis as CaseHypothesis,
} from '../../src/repositories/cases';
import { listTickets, type TicketListItem } from '../../src/repositories/tickets';
import { getCurrentOperator } from '../../src/repositories/operators';

function loadCaseData() {
  try {
    return { tickets: listTickets(), cases: listCases(), error: null as string | null };
  } catch (caught) {
    return {
      tickets: [] as TicketListItem[],
      cases: [] as CaseListItem[],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل الحالات.',
    };
  }
}

export default function CasesScreen() {
  const [initialData] = useState(loadCaseData);
  const [tickets, setTickets] = useState(initialData.tickets);
  const [cases, setCases] = useState(initialData.cases);
  const [hypotheses, setHypotheses] = useState<CaseHypothesis[]>([]);
  const [ticketId, setTicketId] = useState('');
  const [caseId, setCaseId] = useState('');
  const [title, setTitle] = useState('');
  const [symptom, setSymptom] = useState('');
  const [hypothesis, setHypothesis] = useState('');
  const [testPlan, setTestPlan] = useState('');
  const [hypothesisId, setHypothesisId] = useState('');
  const [outcomeEvidence, setOutcomeEvidence] = useState('');
  const [parkSummary, setParkSummary] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [exclusionReasons, setExclusionReasons] = useState('');
  const [nextHypothesis, setNextHypothesis] = useState('');
  const [solution, setSolution] = useState('');
  const [similar, setSimilar] = useState<ReturnType<typeof getSimilarCases>>([]);
  const [error, setError] = useState<string | null>(initialData.error);

  const refresh = () => {
    try {
      setTickets(listTickets());
      setCases(listCases());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل الحالات.');
    }
  };
  const selectCase = (id: string) => {
    try {
      setHypotheses(id ? listHypotheses(id) : []);
      setCaseId(id);
      setHypothesisId('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل الفرضيات.');
    }
  };
  const selectedTicket = tickets.find((ticket) => ticket.id === ticketId);
  const selectedCase = cases.find((caseRow) => caseRow.id === caseId);

  const create = () => {
    if (!selectedTicket) return setError('اختر أمر عمل مفتوحًا أولًا.');
    try {
      const current = {
        ticketId,
        title,
        model: selectedTicket.model,
        boardRevision: selectedTicket.boardRevision ?? '',
        symptomTags: [symptom],
        operatorId: getCurrentOperator()?.id ?? '',
      };
      const suggestions = getSimilarCases(current);
      setSimilar(suggestions);
      const newCaseId = createCase(current);
      setCaseId(newCaseId);
      setHypotheses([]);
      setTitle('');
      setError(null);
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إنشاء الحالة.');
    }
  };

  const addTestableHypothesis = () => {
    try {
      addHypothesis(caseId, hypothesis, testPlan, getCurrentOperator()?.id ?? '');
      setHypotheses(listHypotheses(caseId));
      setHypothesis('');
      setTestPlan('');
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إضافة الفرضية.');
    }
  };

  const recordOutcome = (status: 'confirmed' | 'rejected') => {
    try {
      recordHypothesisOutcome(hypothesisId, status, outcomeEvidence, getCurrentOperator()?.id ?? '');
      setHypotheses(listHypotheses(caseId));
      setHypothesisId('');
      setOutcomeEvidence('');
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل نتيجة الفرضية.');
    }
  };

  const park = () => {
    try {
      parkCase(caseId, { summary: parkSummary, exclusions, exclusionReasons, nextHypothesis }, getCurrentOperator()?.id ?? '');
      setError(null);
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إيقاف الحالة.');
    }
  };

  const solve = () => {
    try {
      solveCase(caseId, solution, getCurrentOperator()?.id ?? '');
      setError(null);
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إغلاق الحالة.');
    }
  };
  const reopen = () => {
    try {
      reopenCase(caseId, getCurrentOperator()?.id ?? '');
      refresh();
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إعادة فتح الحالة.');
    }
  };

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>Case Lab · مختبر الحالات</Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>
        المشغل الحالي: {getCurrentOperator()?.displayName ?? 'غير محدد — اختر ملفًا من المزيد'}
      </Text>
      <ActionButton label="تحديث التذاكر والحالات" onPress={refresh} />
      {error ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error}</Text></Panel> : null}
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>فتح حالة تشخيص</Text>
        <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>اختر أمر العمل؛ المقترحات محلية وليست دليلًا.</Text>
        {tickets.map((ticket) => (
          <Pressable key={ticket.id} onPress={() => setTicketId(ticket.id)} style={{ padding: 9, borderRadius: 8, backgroundColor: ticketId === ticket.id ? '#167A5B' : '#0B1014' }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{ticket.customerName} · {ticket.model} · {ticket.status}</Text>
          </Pressable>
        ))}
        <Field label="عنوان الحالة" value={title} onChangeText={setTitle} />
        <Field label="وصف العرض/وسم البحث" value={symptom} onChangeText={setSymptom} />
        <ActionButton label="إنشاء الحالة ومراجعة المشابه" onPress={create} disabled={!ticketId || !title.trim() || !symptom.trim()} />
        {similar.map((item) => (
          <Text key={item.id} style={{ color: '#A7B2B7', textAlign: 'right' }}>
            تاريخ مشابه {Math.round(item.similarity * 100)}٪ · {item.outcome} · {item.evidenceSummary}
          </Text>
        ))}
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>الحالات المسجلة</Text>
        {cases.map((caseRow) => (
          <Pressable key={caseRow.id} onPress={() => selectCase(caseRow.id)} style={{ padding: 9, borderRadius: 8, backgroundColor: caseId === caseRow.id ? '#167A5B' : '#0B1014' }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{caseRow.title} · {caseRow.status} · {caseRow.model}</Text>
          </Pressable>
        ))}
      </Panel>
      {selectedCase ? (
        <Panel>
          <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>إدارة: {selectedCase.title}</Text>
          {selectedCase.status === 'open' ? (
            <>
              <Field label="الفرضية" value={hypothesis} onChangeText={setHypothesis} multiline />
              <Field label="خطة الاختبار" value={testPlan} onChangeText={setTestPlan} multiline />
              <ActionButton label="إضافة فرضية قابلة للاختبار" onPress={addTestableHypothesis} />
              {hypotheses.map((item) => (
                <Pressable key={item.id} onPress={() => setHypothesisId(item.id)} style={{ backgroundColor: hypothesisId === item.id ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 9 }}>
                  <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{item.status} · {item.statement} · اختبار: {item.testPlan}</Text>
                </Pressable>
              ))}
              <Field label="الدليل والنتيجة" value={outcomeEvidence} onChangeText={setOutcomeEvidence} multiline />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><ActionButton label="تأكيد" onPress={() => recordOutcome('confirmed')} /></View>
                <View style={{ flex: 1 }}><ActionButton label="رفض" onPress={() => recordOutcome('rejected')} /></View>
              </View>
            </>
          ) : null}
          {selectedCase.status === 'parked' ? (
            <ActionButton label="إعادة فتح الحالة" onPress={reopen} />
          ) : null}
          {selectedCase.status === 'open' ? (
            <>
              <Field label="ملخص التشخيص" value={parkSummary} onChangeText={setParkSummary} multiline />
              <Field label="الاستبعادات" value={exclusions} onChangeText={setExclusions} multiline />
              <Field label="دليل أسباب الاستبعاد" value={exclusionReasons} onChangeText={setExclusionReasons} multiline />
              <Field label="الفرضية التالية" value={nextHypothesis} onChangeText={setNextHypothesis} multiline />
              <ActionButton label="إيقاف مؤقت مع توثيق كامل" onPress={park} />
            </>
          ) : null}
          {selectedCase.status !== 'solved' ? (
            <>
              <Field label="الخلاصة المدعومة بالدليل" value={solution} onChangeText={setSolution} multiline />
              <ActionButton label="إغلاق الحالة كحل موثق" onPress={solve} />
            </>
          ) : (
            <Text style={{ color: '#43D9A3', textAlign: 'right' }}>حالة محلولة مع خلاصة موثقة.</Text>
          )}
        </Panel>
      ) : null}
    </Screen>
  );
}
