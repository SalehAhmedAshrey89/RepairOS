import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';
import { getBoardReferenceSummaries } from '../../src/repositories/board';

function loadBoardSummaries() {
  try {
    return { summaries: getBoardReferenceSummaries(), error: null };
  } catch (caught) {
    return {
      summaries: [],
      error: caught instanceof Error ? caught.message : 'تعذر تحميل مكتبة القياسات.',
    };
  }
}

export default function BoardScreen() {
  const [board, setBoard] = useState(loadBoardSummaries);

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800' }}>ذكاء البورد</Text>
      <Text style={{ color: '#A7B2B7', lineHeight: 22 }}>
        مراجع القياس من قراءات الورشة الموثقة، وليست تشخيصًا أو حكمًا آليًا.
      </Text>
      <Pressable
        onPress={() => setBoard(loadBoardSummaries())}
        accessibilityRole="button"
        accessibilityLabel="تحديث مكتبة القياسات"
        style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#151C20', borderRadius: 9 }}
      >
        <Text style={{ color: '#43D9A3', fontWeight: '700' }}>تحديث القياسات</Text>
      </Pressable>
      {board.error ? (
        <Panel accessibilityRole="alert">
          <Text style={{ color: '#F97066', fontWeight: '700' }}>{board.error}</Text>
        </Panel>
      ) : null}
      {!board.error && board.summaries.length === 0 ? (
        <Panel>
          <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>لا توجد قياسات مسجلة بعد</Text>
          <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22 }}>
            ستظهر هنا القراءات بعد حفظها في أوامر العمل. لا تُستخدم بيانات افتراضية أو مختلطة.
          </Text>
        </Panel>
      ) : null}
      {board.summaries.map(({ key, stats }) => (
        <Panel key={JSON.stringify(key)}>
          <View style={{ gap: 5 }}>
            <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800' }}>
              {key.model} · {key.boardRevision}
            </Text>
            <Text style={{ color: '#A7B2B7' }}>
              {key.testPoint} · {key.mode} · {key.boardState}
            </Text>
            <Text style={{ color: '#A7B2B7' }}>
              {stats.status === 'field_data'
                ? `مرجع ميداني · ${stats.count} عينة موثقة`
                : `بيانات غير كافية · ${stats.count} عينة موثقة (يلزم 5)`}
            </Text>
            {stats.status === 'field_data' ? (
              <Text style={{ color: '#43D9A3', fontWeight: '700' }}>
                الوسيط: {stats.median} {key.unit} · نطاق P10–P90: {stats.p10}–{stats.p90} {key.unit}
              </Text>
            ) : null}
          </View>
        </Panel>
      ))}
    </Screen>
  );
}
