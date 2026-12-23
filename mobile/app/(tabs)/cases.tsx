import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { findDiagnosticGuides } from '../../src/domain/diagnostics';

export default function CasesScreen() {
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const guides = findDiagnosticGuides(query);

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>Case Lab</Text>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>مختبر التشخيص</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
          المراجع المحلية اقتراحات للفحص وليست تشخيصًا آليًا أو إثباتًا.
        </Text>
      </Panel>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="ابحث عن عطل أو عرض"
        placeholderTextColor="#65747A"
        accessibilityLabel="البحث في أدلة التشخيص"
        style={{
          color: '#F4F7F8',
          backgroundColor: '#151C20',
          borderColor: '#2D3A40',
          borderWidth: 1,
          borderRadius: 10,
          paddingHorizontal: 12,
          paddingVertical: 10,
          textAlign: 'right',
        }}
      />
      {guides.length === 0 ? (
        <Panel>
          <Text style={{ color: '#A7B2B7' }}>لا توجد نتيجة مطابقة في الأدلة المحلية.</Text>
        </Panel>
      ) : null}
      {guides.map((guide) => {
        const expanded = expandedId === guide.id;
        return (
          <Panel key={guide.id}>
            <Pressable
              onPress={() => setExpandedId(expanded ? null : guide.id)}
              accessibilityRole="button"
              accessibilityLabel={`${expanded ? 'طي' : 'عرض'} دليل ${guide.title}`}
            >
              <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>{guide.title}</Text>
              <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
                العرض: {guide.reportedSymptom}
              </Text>
            </Pressable>
            {expanded ? (
              <View style={{ gap: 10, marginTop: 12 }}>
                <View style={{ gap: 4 }}>
                  <Text style={{ color: '#43D9A3', fontWeight: '800' }}>ترتيب الفحص المقترح</Text>
                  {guide.checks.map((check) => (
                    <Text key={check} style={{ color: '#F4F7F8', lineHeight: 21 }}>• {check}</Text>
                  ))}
                </View>
                <View style={{ gap: 4 }}>
                  <Text style={{ color: '#F97066', fontWeight: '800' }}>شروط الإيقاف والطوارئ</Text>
                  {guide.stopConditions.map((condition) => (
                    <Text key={condition} style={{ color: '#F4F7F8', lineHeight: 21 }}>• {condition}</Text>
                  ))}
                </View>
                <View style={{ gap: 4 }}>
                  <Text style={{ color: '#F0B429', fontWeight: '800' }}>أدلة يجب تسجيلها</Text>
                  {guide.evidenceToRecord.map((evidence) => (
                    <Text key={evidence} style={{ color: '#F4F7F8', lineHeight: 21 }}>• {evidence}</Text>
                  ))}
                </View>
              </View>
            ) : null}
          </Panel>
        );
      })}
    </Screen>
  );
}
