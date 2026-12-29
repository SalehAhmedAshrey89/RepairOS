import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Metric } from '../../src/components/Metric';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { getDashboardSummary, type DashboardSummary } from '../../src/repositories/dashboard';

function loadDashboard(): { summary: DashboardSummary | null; error: string | null } {
  try {
    return { summary: getDashboardSummary(), error: null };
  } catch (caught) {
    return {
      summary: null,
      error: caught instanceof Error ? caught.message : 'تعذر تحميل بيانات لوحة التشغيل.',
    };
  }
}

export default function OverviewScreen() {
  const [dashboard, setDashboard] = useState(loadDashboard);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Text style={{ color: '#43D9A3', fontSize: 12, fontWeight: '700' }}>RepairOS / مختبر الإصلاح</Text>
        <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>نظرة تشغيلية</Text>
      </View>
      <Pressable
        onPress={() => setDashboard(loadDashboard())}
        accessibilityRole="button"
        accessibilityLabel="تحديث مؤشرات الورشة"
        style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#151C20', borderRadius: 9 }}
      >
        <Text style={{ color: '#43D9A3', fontWeight: '700' }}>تحديث المؤشرات</Text>
      </Pressable>
      {dashboard.error ? (
        <Panel accessibilityRole="alert">
          <Text style={{ color: '#F97066', fontWeight: '700' }}>{dashboard.error}</Text>
        </Panel>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Metric label="أعمال مفتوحة" value={dashboard.summary ? String(dashboard.summary.openTickets) : '…'} />
        <Metric label="بانتظار قطع" value={dashboard.summary ? String(dashboard.summary.waitingForParts) : '…'} accent="#F0B429" />
        <Metric label="في فحص الجودة" value={dashboard.summary ? String(dashboard.summary.qualityQueue) : '…'} />
        <Metric label="جاهزة للتسليم" value={dashboard.summary ? String(dashboard.summary.readyForDelivery) : '…'} accent="#43D9A3" />
        <Metric label="أصناف لإعادة الطلب" value={dashboard.summary ? String(dashboard.summary.itemsToReorder) : '…'} accent="#F0B429" />
      </View>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>سجّل القياس قبل الاستنتاج.</Text>
        <Text style={{ color: '#A7B2B7', fontSize: 14, marginTop: 6, lineHeight: 22 }}>
          مؤشرات هذه اللوحة مستخرجة من SQLite على الجهاز؛ لا تمثل توقعًا أو تشخيصًا آليًا.
        </Text>
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>مسار أمر العمل</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
          استقبال ← فرز وموافقة العميل ← تشخيص وقياس ← إصلاح وتتبع القطع ← فحص جودة مستقل ← تسليم وضمان.
        </Text>
      </Panel>
    </Screen>
  );
}
