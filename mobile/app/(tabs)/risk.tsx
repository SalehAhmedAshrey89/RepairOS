import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { ActionButton } from '../../src/components/ActionButton';
import { Field } from '../../src/components/Field';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { calculateRisk, type RiskFactor } from '../../src/domain/risk';
import {
  listRiskAssessments,
  listRiskFactors,
  listRiskTickets,
  recordRiskAssessment,
  type RiskAssessmentRecord,
  type RiskFactorRecord,
  type RiskTicket,
} from '../../src/repositories/risk';
import { getCurrentOperator } from '../../src/repositories/operators';

const sourceTypes: RiskFactor['sourceType'][] = ['symptom', 'measurement', 'history'];

function loadRiskData() {
  try {
    const tickets = listRiskTickets();
    return {
      tickets,
      assessments: tickets[0] ? listRiskAssessments(tickets[0].id) : [],
      factors: tickets[0] ? listRiskFactors(tickets[0].id) : [],
      error: null as string | null,
    };
  } catch (caught) {
    return {
      tickets: [] as RiskTicket[],
      assessments: [] as RiskAssessmentRecord[],
      factors: [] as RiskFactorRecord[],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل بيانات تقييم المخاطر.',
    };
  }
}

export default function RiskScreen() {
  const [initialData] = useState(loadRiskData);
  const [tickets, setTickets] = useState(initialData.tickets);
  const [ticketId, setTicketId] = useState(initialData.tickets[0]?.id ?? '');
  const [assessments, setAssessments] = useState(initialData.assessments);
  const [savedFactors, setSavedFactors] = useState(initialData.factors);
  const [factors, setFactors] = useState<RiskFactor[]>([]);
  const [label, setLabel] = useState('');
  const [evidence, setEvidence] = useState('');
  const [points, setPoints] = useState('');
  const [sourceType, setSourceType] = useState<RiskFactor['sourceType']>('symptom');
  const [error, setError] = useState<string | null>(initialData.error);

  const refresh = () => {
    try {
      const currentTickets = listRiskTickets();
      setTickets(currentTickets);
      setAssessments(ticketId ? listRiskAssessments(ticketId) : []);
      setSavedFactors(ticketId ? listRiskFactors(ticketId) : []);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل بيانات تقييم المخاطر.');
    }
  };
  const selectTicket = (id: string) => {
    try {
      setTicketId(id);
      setAssessments(listRiskAssessments(id));
      setSavedFactors(listRiskFactors(id));
      setFactors([]);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل تقييمات الأمر.');
    }
  };

  const addFactor = () => {
    const numericPoints = Number(points);
    if (!label.trim() || !evidence.trim() || !points.trim() || !Number.isFinite(numericPoints) || numericPoints < 0) {
      setError('أدخل عاملًا ودليله ونقاطًا رقمية غير سالبة.');
      return;
    }
    setFactors((current) => [...current, {
      key: `factor-${current.length + 1}`,
      label: label.trim(),
      evidence: evidence.trim(),
      points: numericPoints,
      sourceType,
    }]);
    setLabel('');
    setEvidence('');
    setPoints('');
    setError(null);
  };

  const saveAssessment = () => {
    try {
      recordRiskAssessment(ticketId, factors, getCurrentOperator()?.id ?? '');
      setFactors([]);
      setError(null);
      setAssessments(listRiskAssessments(ticketId));
      setSavedFactors(listRiskFactors(ticketId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر حفظ تقييم المخاطر.');
    }
  };

  const preview = factors.length ? calculateRisk(factors, 0) : null;

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>Risk · تقييم المخاطر</Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right', lineHeight: 22 }}>
        الدرجة تساعد على ترتيب الأولوية فقط؛ لا تستبدل قرار الفني أو إثباته.
      </Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>
        المشغل الحالي: {getCurrentOperator()?.displayName ?? 'غير محدد — اختر ملفًا من المزيد'}
      </Text>
      <ActionButton label="تحديث الأوامر والتقييمات" onPress={refresh} />
      {error ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error}</Text></Panel> : null}
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>أمر العمل</Text>
        {tickets.map((ticket) => (
          <Pressable key={ticket.id} onPress={() => selectTicket(ticket.id)} style={{ backgroundColor: ticket.id === ticketId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 9 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{ticket.customerName} · {ticket.model} · {ticket.status}</Text>
          </Pressable>
        ))}
        <Field label="عامل الخطر" value={label} onChangeText={setLabel} />
        <Field label="الدليل أو المصدر" value={evidence} onChangeText={setEvidence} multiline />
        <Field label="النقاط" value={points} onChangeText={setPoints} keyboardType="decimal-pad" />
        <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>نوع المصدر</Text>
        {sourceTypes.map((option) => (
          <Pressable key={option} onPress={() => setSourceType(option)} style={{ backgroundColor: option === sourceType ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{option}</Text>
          </Pressable>
        ))}
        <ActionButton label="إضافة العامل" onPress={addFactor} disabled={!label.trim() || !evidence.trim() || !points.trim()} />
        {factors.map((factor) => (
          <Text key={factor.key} style={{ color: '#A7B2B7', textAlign: 'right' }}>
            {factor.label}: {factor.points} نقطة · {factor.sourceType} · {factor.evidence}
          </Text>
        ))}
        {preview ? (
          <Text style={{ color: '#43D9A3', fontWeight: '800', textAlign: 'right' }}>
            معاينة الدرجة: {preview.score} · {preview.level} — الثقة تحسب من تاريخ الحالات عند الحفظ.
          </Text>
        ) : null}
        <ActionButton label="حفظ تقييم مسبب" onPress={saveAssessment} disabled={!ticketId || !factors.length} />
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>التقييمات السابقة</Text>
        {assessments.map((assessment) => (
          <Text key={assessment.id} style={{ color: '#A7B2B7', textAlign: 'right', paddingVertical: 4 }}>
            {assessment.score} · {assessment.level} · {assessment.confidence} · حالات موثقة: {assessment.sampleCount} · {assessment.createdAt}
          </Text>
        ))}
        {assessments.length === 0 ? <Text style={{ color: '#68777E', textAlign: 'right' }}>لا توجد تقييمات لهذا الأمر.</Text> : null}
        {savedFactors.map((factor) => (
          <Text key={factor.id} style={{ color: '#A7B2B7', textAlign: 'right', paddingVertical: 3 }}>
            العامل: {factor.label} · {factor.points} نقطة · {factor.sourceType} · الدليل: {factor.evidence}
          </Text>
        ))}
      </Panel>
    </Screen>
  );
}
