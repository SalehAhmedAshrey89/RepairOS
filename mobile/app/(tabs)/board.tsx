import { Text } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';

export default function BoardScreen() {
  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>ذكاء البورد</Text>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>لوحة قياس لا حكمًا</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
          أقل من 5 عينات = بيانات غير كافية. لن تُخلط حالات الألواح أو أوضاع القياس.
        </Text>
      </Panel>
    </Screen>
  );
}
