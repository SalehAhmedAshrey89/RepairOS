import { Text } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';

export default function MoreScreen() {
  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>المزيد</Text>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>البيانات والنسخ</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
          SQLite على الجهاز فقط. النسخ الاحتياطي JSON غير مشفر؛ احفظه في مكان آمن.
        </Text>
      </Panel>
    </Screen>
  );
}
