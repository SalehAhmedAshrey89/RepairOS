import { Text } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';

export default function CasesScreen() {
  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>Case Lab</Text>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>مختبر التشخيص</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
          الحالات المشابهة اقتراحات، وليست إثباتًا.
        </Text>
      </Panel>
    </Screen>
  );
}
