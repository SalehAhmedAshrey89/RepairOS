import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ActionButton } from '../src/components/ActionButton';
import { Field } from '../src/components/Field';
import { Panel } from '../src/components/Panel';
import { Screen } from '../src/components/Screen';
import { addHarvestedPart, createDonorBoard, listDonorBoards, listHarvestedParts, recordDonorBoardReflow, recordPartUsage, type DonorBoard, type DonorState, type HarvestedPart } from '../src/repositories/donors';
import { listTickets, type TicketListItem } from '../src/repositories/tickets';
import { getCurrentOperator } from '../src/repositories/operators';

const states: DonorState[] = ['untested', 'tested_good', 'used', 'dead'];

function loadDonorData() {
  try {
    const donors = listDonorBoards();
    const donorId = donors[0]?.id ?? '';
    return {
      donors,
      donorId,
      parts: donorId ? listHarvestedParts(donorId) : [],
      tickets: listTickets(),
      error: null as string | null,
    };
  } catch (caught) {
    return {
      donors: [] as DonorBoard[],
      donorId: '',
      parts: [] as HarvestedPart[],
      tickets: [] as TicketListItem[],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل بيانات لوحات المتبرعين.',
    };
  }
}

export default function DonorsScreen() {
  const [initialData] = useState(loadDonorData);
  const [donors, setDonors] = useState(initialData.donors);
  const [parts, setParts] = useState(initialData.parts);
  const [tickets, setTickets] = useState(initialData.tickets);
  const [donorId, setDonorId] = useState(initialData.donorId);
  const [partId, setPartId] = useState('');
  const [ticketId, setTicketId] = useState('');
  const [model, setModel] = useState('');
  const [revision, setRevision] = useState('');
  const [serial, setSerial] = useState('');
  const [location, setLocation] = useState('');
  const [donorState, setDonorState] = useState<DonorState>('untested');
  const [partState, setPartState] = useState<DonorState>('untested');
  const [donorEvidence, setDonorEvidence] = useState('');
  const [partEvidence, setPartEvidence] = useState('');
  const [reference, setReference] = useState('');
  const [partLocation, setPartLocation] = useState('');
  const [operation, setOperation] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(initialData.error);

  const refresh = (selectedId = donorId) => {
    try {
      const currentDonors = listDonorBoards();
      const currentDonorId = selectedId || currentDonors[0]?.id || '';
      setDonors(currentDonors);
      setDonorId(currentDonorId);
      setParts(currentDonorId ? listHarvestedParts(currentDonorId) : []);
      setTickets(listTickets());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل بيانات لوحات المتبرعين.');
    }
  };
  const saveDonor = () => {
    try {
      const id = createDonorBoard({ model, boardRevision: revision, serialNumber: serial, state: donorState, location, testEvidence: donorEvidence, operatorId: getCurrentOperator()?.id ?? '' });
      setModel('');
      setRevision('');
      setSerial('');
      setLocation('');
      setDonorEvidence('');
      refresh(id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر حفظ لوحة المتبرع.');
    }
  };
  const savePart = () => {
    try {
      addHarvestedPart({ donorBoardId: donorId, reference, state: partState, location: partLocation, testEvidence: partEvidence, operatorId: getCurrentOperator()?.id ?? '' });
      setReference('');
      setPartLocation('');
      setPartEvidence('');
      refresh(donorId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر حفظ القطعة المستخلصة.');
    }
  };
  const usePart = () => {
    try {
      recordPartUsage({ harvestedPartId: partId, ticketId, operation, note, operatorId: getCurrentOperator()?.id ?? '' });
      setPartId('');
      setOperation('');
      setNote('');
      refresh(donorId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل استخدام القطعة.');
    }
  };
  const recordReflow = () => {
    try {
      recordDonorBoardReflow(donorId, getCurrentOperator()?.id ?? '');
      refresh(donorId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تسجيل إعادة اللحام.');
    }
  };

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>Donor DNA · مصدر القطع</Text>
      <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>
        المشغل الحالي: {getCurrentOperator()?.displayName ?? 'غير محدد — اختر ملفًا من المزيد'}
      </Text>
      <ActionButton label="تحديث لوحات المتبرعين" onPress={() => refresh()} />
      {error ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error}</Text></Panel> : null}
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>تسجيل لوحة متبرع</Text>
        <Field label="الطراز" value={model} onChangeText={setModel} />
        <Field label="مراجعة اللوحة" value={revision} onChangeText={setRevision} />
        <Field label="الرقم التسلسلي (اختياري)" value={serial} onChangeText={setSerial} />
        <Field label="موقع التخزين" value={location} onChangeText={setLocation} />
        <Field label="دليل اختبار اللوحة (إلزامي إذا كانت سليمة)" value={donorEvidence} onChangeText={setDonorEvidence} multiline />
        {states.map((state) => (
          <Pressable key={state} onPress={() => setDonorState(state)} style={{ backgroundColor: donorState === state ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{state}</Text>
          </Pressable>
        ))}
        <ActionButton label="حفظ لوحة المتبرع" onPress={saveDonor} disabled={!getCurrentOperator() || !model.trim() || !revision.trim() || !location.trim() || (donorState === 'tested_good' && !donorEvidence.trim())} />
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>لوحات ومصدر القطع</Text>
        {donors.map((donor) => (
          <View key={donor.id} style={{ gap: 6 }}>
            <Pressable onPress={() => refresh(donor.id)} style={{ backgroundColor: donor.id === donorId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 9 }}>
              <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{donor.model} · {donor.boardRevision} · {donor.state} · {donor.location}</Text>
              <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>إعادات اللحام: {donor.reflowCount} · {donor.testEvidence ?? 'لا يوجد دليل اختبار'}</Text>
            </Pressable>
            {donor.id === donorId ? <ActionButton label="تسجيل إعادة لحام" onPress={recordReflow} disabled={!getCurrentOperator()} /> : null}
          </View>
        ))}
        {donorId ? (
          <>
            <Field label="مرجع القطعة المستخلصة" value={reference} onChangeText={setReference} />
            <Field label="موقع القطعة" value={partLocation} onChangeText={setPartLocation} />
            <Field label="دليل اختبار القطعة (إلزامي إذا كانت سليمة)" value={partEvidence} onChangeText={setPartEvidence} multiline />
            <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>حالة القطعة بعد اختبارها</Text>
            {states.map((state) => (
              <Pressable key={state} onPress={() => setPartState(state)} style={{ backgroundColor: partState === state ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
                <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{state}</Text>
              </Pressable>
            ))}
            <ActionButton label="إضافة قطعة لهذه اللوحة" onPress={savePart} disabled={!getCurrentOperator() || !reference.trim() || !partLocation.trim() || (partState === 'tested_good' && !partEvidence.trim())} />
            {parts.map((part) => (
              <Pressable key={part.id} onPress={() => setPartId(part.id)} style={{ backgroundColor: part.id === partId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
                <Text selectable style={{ color: '#F4F7F8', textAlign: 'right' }}>{part.reference} · {part.state} · {part.location} · {part.testEvidence ?? 'لا يوجد دليل اختبار'} · {part.id}</Text>
              </Pressable>
            ))}
          </>
        ) : <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>لا توجد لوحة متبرع؛ سجّل لوحة أولًا.</Text>}
      </Panel>
      {partId ? (
        <Panel>
          <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>تسجيل استخدام القطعة</Text>
          {tickets.map((ticket) => (
            <Pressable key={ticket.id} onPress={() => setTicketId(ticket.id)} style={{ backgroundColor: ticket.id === ticketId ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 8 }}>
              <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{ticket.customerName} · {ticket.model} · {ticket.status}</Text>
            </Pressable>
          ))}
          <Field label="عملية الإصلاح" value={operation} onChangeText={setOperation} />
          <Field label="ملاحظة الاستخدام" value={note} onChangeText={setNote} multiline />
          <ActionButton label="تسجيل الاستخدام" onPress={usePart} disabled={!ticketId || !operation.trim() || !note.trim()} />
        </Panel>
      ) : null}
    </Screen>
  );
}
