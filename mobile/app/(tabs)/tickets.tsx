import { Text } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';

export default function TicketsScreen() {
  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>التذاكر</Text>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>لا توجد تذاكر</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6 }}>سيظهر استقبال العميل والجهاز ودورة الإصلاح هنا.</Text>
      </Panel>
    </Screen>
  );
}
