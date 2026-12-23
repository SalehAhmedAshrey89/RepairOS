import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { getTicketWorkQueue } from '../../src/repositories/ticketQueue';
import type { TicketStatus } from '../../src/domain/workflow';

const STATUS_LABELS: Record<TicketStatus, string> = {
  intake: 'استقبال',
  diagnosing: 'تشخيص',
  waiting_parts: 'بانتظار قطع',
  in_repair: 'قيد الإصلاح',
  qc: 'فحص الجودة',
  ready: 'جاهز للتسليم',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

function loadTickets() {
  try {
    return { tickets: getTicketWorkQueue(), error: null };
  } catch (caught) {
    return {
      tickets: [],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل قائمة التذاكر.',
    };
  }
}

export default function TicketsScreen() {
  const [queue, setQueue] = useState(loadTickets);

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>التذاكر</Text>
      <Text style={{ color: '#A7B2B7', lineHeight: 22 }}>
        قائمة العمل المفتوحة من قاعدة بيانات الورشة على هذا الجهاز.
      </Text>
      <Pressable
        onPress={() => setQueue(loadTickets())}
        accessibilityRole="button"
        accessibilityLabel="تحديث قائمة التذاكر"
        style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#151C20', borderRadius: 9 }}
      >
        <Text style={{ color: '#43D9A3', fontWeight: '700' }}>تحديث التذاكر</Text>
      </Pressable>
      {queue.error ? (
        <Panel accessibilityRole="alert">
          <Text style={{ color: '#F97066', fontWeight: '700' }}>{queue.error}</Text>
        </Panel>
      ) : null}
      {!queue.error && queue.tickets.length === 0 ? (
        <Panel>
          <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>لا توجد تذاكر عمل مفتوحة</Text>
          <Text style={{ color: '#A7B2B7', marginTop: 6 }}>
            ستظهر التذاكر المسجلة وغير المؤرشفة هنا.
          </Text>
        </Panel>
      ) : null}
      {queue.tickets.map((ticket) => (
        <Panel key={ticket.ticket_id}>
          <View style={{ gap: 5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800', flexShrink: 1 }}>
                {ticket.customer_name} · {ticket.model}
              </Text>
              <Text style={{ color: '#43D9A3', fontWeight: '700' }}>{STATUS_LABELS[ticket.status]}</Text>
            </View>
            {ticket.customer_phone ? (
              <Text style={{ color: '#A7B2B7' }}>{ticket.customer_phone}</Text>
            ) : null}
            <Text style={{ color: '#A7B2B7' }}>
              {ticket.board_revision ? `مراجعة اللوحة ${ticket.board_revision} · ` : ''}استلام: {ticket.received_at}
            </Text>
            {ticket.assigned_operator || ticket.work_cell ? (
              <Text style={{ color: '#A7B2B7' }}>
                {ticket.assigned_operator ?? 'غير مسندة'}
                {ticket.work_cell ? ` · ${ticket.work_cell}` : ''}
              </Text>
            ) : null}
            <Text style={{ color: '#65747A', fontSize: 11 }}>رقم التذكرة: {ticket.ticket_id}</Text>
          </View>
        </Panel>
      ))}
    </Screen>
  );
}
