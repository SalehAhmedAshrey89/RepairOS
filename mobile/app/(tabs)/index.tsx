import { Text, View } from 'react-native';
import { Metric } from '../../src/components/Metric';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';

export default function OverviewScreen() {
  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Text style={{ color: '#43D9A3', fontSize: 12, fontWeight: '700' }}>RepairOS / مختبر الإصلاح</Text>
        <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>نظرة تشغيلية</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Metric label="تذاكر مفتوحة" value="—" />
        <Metric label="حالات متوقفة" value="—" accent="#F0B429" />
      </View>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>سجّل القياس قبل الاستنتاج.</Text>
        <Text style={{ color: '#A7B2B7', fontSize: 14, marginTop: 6, lineHeight: 22 }}>
          ابدأ بتذكرة، وسيُبنى سجل الإصلاح من أدلة قابلة للمراجعة.
        </Text>
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>المخاطر الحالية</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6 }}>لا توجد بيانات كافية بعد.</Text>
      </Panel>
    </Screen>
  );
}
