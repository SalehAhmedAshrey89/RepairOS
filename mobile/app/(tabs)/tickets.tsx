import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ActionButton } from '../../src/components/ActionButton';
import { Field } from '../../src/components/Field';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { transitionTicket, type RepairAuthorization, type TicketListItem, listTickets, createTicket } from '../../src/repositories/tickets';
import { getCurrentOperator, listOperators, setCurrentOperator, type OperatorProfile } from '../../src/repositories/operators';
import { approveTicketQuote, createTicketQuote, createTicketWarranty, listTicketQuotes, listTicketWarranties, sendTicketQuote, type TicketQuote, type TicketWarranty } from '../../src/repositories/quotes';
import { listQualityChecks, recordQualityCheck, type QualityCheckRecord } from '../../src/repositories/quality';
import { createLocalId } from '../../src/repositories/ids';
import type { TicketStatus } from '../../src/domain/workflow';

const statusNames: Record<string, string> = {
  intake: 'استقبال',
  diagnosing: 'تشخيص',
  waiting_parts: 'بانتظار قطع',
  in_repair: 'قيد الإصلاح',
  qc: 'فحص جودة',
  ready: 'جاهز للتسليم',
  delivered: 'مُسلّم',
  cancelled: 'ملغي',
};

function nextStatuses(status: string): TicketStatus[] {
  const transitions: Record<string, TicketStatus[]> = {
    intake: ['diagnosing'],
    diagnosing: ['waiting_parts', 'in_repair', 'qc'],
    waiting_parts: ['diagnosing', 'in_repair'],
    in_repair: ['diagnosing', 'waiting_parts', 'qc'],
    qc: ['in_repair', 'ready'],
    ready: ['delivered'],
    delivered: [],
    cancelled: [],
  };
  return transitions[status] ?? [];
}

function loadWorkspace() {
  try {
    return {
      tickets: listTickets(),
      operators: listOperators(),
      operatorId: getCurrentOperator()?.id ?? '',
      error: null as string | null,
    };
  } catch (caught) {
    return {
      tickets: [] as TicketListItem[],
      operators: [] as OperatorProfile[],
      operatorId: '',
      error: caught instanceof Error ? caught.message : 'تعذر تحميل بيانات أوامر العمل.',
    };
  }
}

export default function TicketsScreen() {
  const [initialData] = useState(loadWorkspace);
  const [tickets, setTickets] = useState(initialData.tickets);
  const [operators, setOperators] = useState(initialData.operators);
  const [operatorId, setOperatorId] = useState(initialData.operatorId);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [quotes, setQuotes] = useState<TicketQuote[]>([]);
  const [warranties, setWarranties] = useState<TicketWarranty[]>([]);
  const [checks, setChecks] = useState<QualityCheckRecord[]>([]);
  const [nextStatus, setNextStatus] = useState<TicketStatus | ''>('');
  const [transitionNote, setTransitionNote] = useState('');
  const [noChargeNote, setNoChargeNote] = useState('');
  const [laborAmount, setLaborAmount] = useState('');
  const [partsAmount, setPartsAmount] = useState('');
  const [customerResponse, setCustomerResponse] = useState('');
  const [warrantyDays, setWarrantyDays] = useState('');
  const [warrantyTerms, setWarrantyTerms] = useState('');
  const [qcKey, setQcKey] = useState('');
  const [qcLabel, setQcLabel] = useState('');
  const [qcEvidence, setQcEvidence] = useState('');
  const [qcResult, setQcResult] = useState<'pass' | 'fail' | 'na'>('pass');
  const [selectedCheckId, setSelectedCheckId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [model, setModel] = useState('');
  const [boardRevision, setBoardRevision] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [description, setDescription] = useState('');
  const [symptom, setSymptom] = useState('');
  const [error, setError] = useState<string | null>(initialData.error);

  const selectedTicket = tickets.find((ticket) => ticket.id === selectedTicketId);
  const currentOperator = operators.find((operator) => operator.id === operatorId);

  const loadTicketDetails = (ticketId: string) => {
    if (!ticketId) {
      setQuotes([]);
      setWarranties([]);
      setChecks([]);
      return;
    }
    const ticketQuotes = listTicketQuotes(ticketId);
    const ticketWarranties = listTicketWarranties(ticketId);
    const qualityChecks = listQualityChecks(ticketId);
    setQuotes(ticketQuotes);
    setWarranties(ticketWarranties);
    setChecks(qualityChecks);
  };
  const refresh = () => {
    try {
      setTickets(listTickets());
      setOperators(listOperators());
      setOperatorId(getCurrentOperator()?.id ?? '');
      loadTicketDetails(selectedTicketId);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحديث أوامر العمل.');
    }
  };
  const selectTicket = (ticketId: string) => {
    setSelectedTicketId(ticketId);
    setNextStatus('');
    setSelectedCheckId('');
    try {
      loadTicketDetails(ticketId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل تفاصيل أمر العمل.');
    }
  };

  const chooseOperator = (id: string) => {
    try {
      setCurrentOperator(id);
      setOperatorId(id);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر اختيار المشغل.');
    }
  };
  const create = () => {
    try {
      const id = createTicket({
        customerName,
        customerPhone,
        model,
        boardRevision,
        serialNumber,
        intakeDescription: description,
        symptom,
      }, currentOperator?.id ?? '');
      setSelectedTicketId(id);
      loadTicketDetails(id);
      setCustomerName('');
      setCustomerPhone('');
      setModel('');
      setBoardRevision('');
      setSerialNumber('');
      setDescription('');
      setSymptom('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل أمر العمل.');
    }
  };
  const createQuote = () => {
    try {
      if (!selectedTicket || !currentOperator) throw new Error('اختر أمر العمل والمشغل أولًا.');
      const id = createTicketQuote({
        ticketId: selectedTicket.id,
        operatorId: currentOperator.id,
        laborAmount: Number(laborAmount),
        partsAmount: Number(partsAmount),
        currency: 'SAR',
      });
      sendTicketQuote(id, currentOperator.id);
      setLaborAmount('');
      setPartsAmount('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إنشاء عرض السعر.');
    }
  };
  const approveQuote = (quoteId: string) => {
    try {
      if (!currentOperator) throw new Error('اختر المشغل الحالي.');
      approveTicketQuote({ quoteId, operatorId: currentOperator.id, customerResponse });
      setCustomerResponse('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل موافقة العميل.');
    }
  };
  const createWarranty = () => {
    try {
      if (!selectedTicket || !currentOperator) throw new Error('اختر أمر العمل والمشغل أولًا.');
      createTicketWarranty({
        ticketId: selectedTicket.id,
        operatorId: currentOperator.id,
        durationDays: Number(warrantyDays),
        terms: warrantyTerms,
      });
      setWarrantyDays('');
      setWarrantyTerms('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل الضمان.');
    }
  };
  const addQualityCheck = () => {
    try {
      if (!selectedTicket || !currentOperator) throw new Error('اختر أمر العمل والمشغل الحالي.');
      recordQualityCheck({
        ticketId: selectedTicket.id,
        operatorId: currentOperator.id,
        key: qcKey,
        label: qcLabel,
        result: qcResult,
        evidence: qcEvidence,
        required: true,
        supersedesId: selectedCheckId || undefined,
      });
      setQcKey('');
      setQcLabel('');
      setQcEvidence('');
      setSelectedCheckId('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل فحص الجودة.');
    }
  };
  const transition = () => {
    try {
      if (!selectedTicket || !currentOperator || !nextStatus) throw new Error('اختر أمر العمل والمشغل والحالة التالية.');
      let authorization: RepairAuthorization | undefined;
      if (nextStatus === 'in_repair') {
        const approvedQuote = quotes.find((quote) => quote.status === 'approved');
        const activeWarranty = warranties.find((warranty) => warranty.status === 'active');
        if (approvedQuote) {
          authorization = { id: createLocalId('authorization'), type: 'approved_quote', quoteId: approvedQuote.id };
        } else if (activeWarranty) {
          authorization = { id: createLocalId('authorization'), type: 'active_warranty', warrantyId: activeWarranty.id };
        } else if (currentOperator.role === 'owner' && noChargeNote.trim()) {
          authorization = { id: createLocalId('authorization'), type: 'no_charge', note: noChargeNote.trim() };
        } else {
          throw new Error('يلزم عرض معتمد أو ضمان فعال، أو استثناء بدون تكلفة بقرار المالك وسبب.');
        }
      }
      transitionTicket({
        ticketId: selectedTicket.id,
        expectedStatus: selectedTicket.status,
        nextStatus,
        operatorId: currentOperator.id,
        note: transitionNote,
        authorization,
      });
      setTransitionNote('');
      setNoChargeNote('');
      setNextStatus('');
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر نقل أمر العمل إلى الحالة المطلوبة.');
    }
  };

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>أوامر العمل</Text>
      {error ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error}</Text></Panel> : null}
      <ActionButton label="تحديث الأوامر والمشغلين" onPress={refresh} />
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>المشغل الحالي</Text>
        {operators.map((operator) => (
          <Pressable key={operator.id} onPress={() => chooseOperator(operator.id)} style={{ backgroundColor: operator.id === operatorId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{operator.displayName} · {operator.role}</Text>
          </Pressable>
        ))}
        {operators.length === 0 ? <Text style={{ color: '#F0B429', textAlign: 'right' }}>أنشئ ملفًا من صفحة المزيد لتفعيل عمليات سير العمل.</Text> : null}
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800', textAlign: 'right' }}>استقبال جهاز جديد</Text>
        <Field label="اسم العميل" value={customerName} onChangeText={setCustomerName} />
        <Field label="هاتف العميل (اختياري)" value={customerPhone} onChangeText={setCustomerPhone} keyboardType="phone-pad" />
        <Field label="طراز الجهاز/اللوحة" value={model} onChangeText={setModel} />
        <Field label="مراجعة اللوحة" value={boardRevision} onChangeText={setBoardRevision} />
        <Field label="الرقم التسلسلي (اختياري)" value={serialNumber} onChangeText={setSerialNumber} />
        <Field label="وصف الحالة عند الاستلام" value={description} onChangeText={setDescription} multiline />
        <Field label="العَرَض الذي أبلغ عنه العميل" value={symptom} onChangeText={setSymptom} multiline />
        <ActionButton label="إنشاء أمر عمل" onPress={create} disabled={!currentOperator || !customerName.trim() || !model.trim() || !boardRevision.trim() || !description.trim() || !symptom.trim()} />
      </Panel>
      <View style={{ gap: 8 }}>
        <Text style={{ color: '#F4F7F8', fontSize: 17, fontWeight: '800', textAlign: 'right' }}>الأوامر المسجلة</Text>
        {tickets.length === 0 ? (
          <Panel><Text style={{ color: '#A7B2B7', textAlign: 'right' }}>لا توجد أوامر عمل بعد.</Text></Panel>
        ) : tickets.map((ticket) => (
          <Pressable key={ticket.id} onPress={() => selectTicket(ticket.id)} style={{ opacity: ticket.id === selectedTicketId ? 1 : 0.85 }}>
            <Panel style={{ borderColor: ticket.id === selectedTicketId ? '#43D9A3' : '#2D3A40' }}>
              <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>
                {ticket.customerName} · {ticket.model} · {statusNames[ticket.status] ?? ticket.status}
              </Text>
              <Text style={{ color: '#A7B2B7', marginTop: 5, textAlign: 'right' }}>{ticket.boardRevision ?? 'دون مراجعة'} · {ticket.intakeDescription ?? ''}</Text>
            </Panel>
          </Pressable>
        ))}
      </View>
      {selectedTicket ? (
        <Panel>
          <Text style={{ color: '#F4F7F8', fontSize: 17, fontWeight: '800', textAlign: 'right' }}>
            سير العمل: {statusNames[selectedTicket.status] ?? selectedTicket.status}
          </Text>
          {nextStatuses(selectedTicket.status).map((status) => (
            <Pressable key={status} onPress={() => setNextStatus(status)} style={{ backgroundColor: nextStatus === status ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 9 }}>
              <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>نقل إلى {statusNames[status]}</Text>
            </Pressable>
          ))}
          {(currentOperator?.role === 'manager' || currentOperator?.role === 'owner') && !['ready', 'delivered', 'cancelled'].includes(selectedTicket.status) ? (
            <Pressable onPress={() => setNextStatus('cancelled')} style={{ backgroundColor: nextStatus === 'cancelled' ? '#9E3535' : '#0B1014', borderRadius: 8, padding: 9 }}>
              <Text style={{ color: '#F97066', textAlign: 'right' }}>إلغاء الأمر (سبب إلزامي)</Text>
            </Pressable>
          ) : null}
          {nextStatus === 'in_repair' && currentOperator?.role === 'owner' ? (
            <Field label="سبب الاستثناء بدون تكلفة (للمالك فقط)" value={noChargeNote} onChangeText={setNoChargeNote} multiline />
          ) : null}
          {nextStatus ? (
            <>
              <Field label={nextStatus === 'cancelled' ? 'سبب الإلغاء' : 'ملاحظة الانتقال (اختياري)'} value={transitionNote} onChangeText={setTransitionNote} multiline />
              <ActionButton label={`تأكيد ${statusNames[nextStatus]}`} onPress={transition} disabled={!currentOperator} />
            </>
          ) : null}
          {selectedTicket.status === 'diagnosing' || selectedTicket.status === 'waiting_parts' ? (
            <Panel>
              <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>عرض السعر أو الضمان</Text>
              <Field label="أجرة العمل (SAR)" value={laborAmount} onChangeText={setLaborAmount} keyboardType="decimal-pad" />
              <Field label="قيمة القطع (SAR)" value={partsAmount} onChangeText={setPartsAmount} keyboardType="decimal-pad" />
              <ActionButton label="إنشاء وإرسال عرض" onPress={createQuote} disabled={!currentOperator || !laborAmount.trim() || !partsAmount.trim()} />
              <Field label="رد العميل" value={customerResponse} onChangeText={setCustomerResponse} />
              {quotes.map((quote) => (
                <View key={quote.id} style={{ gap: 6, paddingVertical: 4 }}>
                  <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>عرض {quote.revision} · {quote.totalAmount} SAR · {quote.status}</Text>
                  {quote.status === 'sent' ? <ActionButton label="تسجيل موافقة العميل" onPress={() => approveQuote(quote.id)} disabled={!customerResponse.trim() || !currentOperator} /> : null}
                </View>
              ))}
              <Field label="مدة الضمان بالأيام" value={warrantyDays} onChangeText={setWarrantyDays} keyboardType="numeric" />
              <Field label="شروط الضمان" value={warrantyTerms} onChangeText={setWarrantyTerms} multiline />
              <ActionButton label="تسجيل ضمان فعال" onPress={createWarranty} disabled={!currentOperator || !warrantyDays.trim() || !warrantyTerms.trim()} />
              {warranties.map((warranty) => <Text key={warranty.id} style={{ color: '#A7B2B7', textAlign: 'right' }}>ضمان {warranty.status} · حتى {warranty.expiresOn}</Text>)}
            </Panel>
          ) : null}
          {selectedTicket.status === 'qc' ? (
            <Panel>
              <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>قائمة فحص الجودة</Text>
              {checks.map((check) => (
                <Pressable key={check.id} onPress={() => setSelectedCheckId(check.id)} style={{ backgroundColor: selectedCheckId === check.id ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
                  <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{check.label} · {check.result} · {check.evidence}</Text>
                </Pressable>
              ))}
              <Field label="مفتاح الفحص" value={qcKey} onChangeText={setQcKey} />
              <Field label="بند الفحص" value={qcLabel} onChangeText={setQcLabel} />
              <Field label="دليل الفحص" value={qcEvidence} onChangeText={setQcEvidence} multiline />
              {(['pass', 'fail', 'na'] as const).map((value) => (
                <Pressable key={value} onPress={() => setQcResult(value)} style={{ backgroundColor: qcResult === value ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
                  <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{value}</Text>
                </Pressable>
              ))}
              <ActionButton label={selectedCheckId ? 'إضافة تصحيح لفحص محدد' : 'إضافة فحص إلزامي'} onPress={addQualityCheck} disabled={!currentOperator || !qcKey.trim() || !qcLabel.trim() || !qcEvidence.trim()} />
            </Panel>
          ) : null}
        </Panel>
      ) : null}
    </Screen>
  );
}
