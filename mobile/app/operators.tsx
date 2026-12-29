import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { ActionButton } from '../src/components/ActionButton';
import { Field } from '../src/components/Field';
import { Panel } from '../src/components/Panel';
import { Screen } from '../src/components/Screen';
import { createOperator, getCurrentOperator, listOperators, setCurrentOperator, type OperatorProfile } from '../src/repositories/operators';
import { type OperatorRole } from '../src/domain/workflow';

const roles: OperatorRole[] = ['technician', 'manager', 'owner', 'auditor'];

function loadOperatorData() {
  try {
    return { operators: listOperators(), currentId: getCurrentOperator()?.id ?? '', error: null as string | null };
  } catch (caught) {
    return {
      operators: [] as OperatorProfile[],
      currentId: '',
      error: caught instanceof Error ? caught.message : 'تعذر تحميل ملفات المشغلين.',
    };
  }
}

export default function OperatorsScreen() {
  const [initialData] = useState(loadOperatorData);
  const [operators, setOperators] = useState(initialData.operators);
  const [currentId, setCurrentId] = useState(initialData.currentId);
  const [name, setName] = useState('');
  const [role, setRole] = useState<OperatorRole>('technician');
  const [error, setError] = useState<string | null>(initialData.error);

  const refresh = () => {
    try {
      setOperators(listOperators());
      setCurrentId(getCurrentOperator()?.id ?? '');
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر تحميل ملفات المشغلين.');
    }
  };
  const select = (id: string) => {
    try {
      setCurrentOperator(id);
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر اختيار المشغل.');
    }
  };
  const create = () => {
    try {
      const id = createOperator(name, role);
      setName('');
      setCurrentOperator(id);
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذر إنشاء ملف المشغل.');
    }
  };

  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>المشغل الحالي</Text>
      <ActionButton label="تحديث ملفات المشغلين" onPress={refresh} />
      <Panel>
        <Text style={{ color: '#F0B429', textAlign: 'right', lineHeight: 22 }}>
          الملفات التالية سياق تشغيل ومساءلة محلي، وليست تسجيل دخول أو حاجزًا أمنيًا على الجهاز.
        </Text>
      </Panel>
      {error ? <Panel accessibilityRole="alert"><Text style={{ color: '#F97066', textAlign: 'right' }}>{error}</Text></Panel> : null}
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>إضافة ملف مشغل</Text>
        <Field label="الاسم الظاهر" value={name} onChangeText={setName} />
        {roles.map((value) => (
          <Pressable key={value} onPress={() => setRole(value)} style={{ backgroundColor: role === value ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 9 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{value}</Text>
          </Pressable>
        ))}
        <ActionButton label="إنشاء واختيار هذا الملف" onPress={create} disabled={!name.trim()} />
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontWeight: '800', textAlign: 'right' }}>اختيار السياق التشغيلي</Text>
        {operators.map((operator) => (
          <Pressable key={operator.id} onPress={() => select(operator.id)} style={{ backgroundColor: currentId === operator.id ? '#167A5B' : '#0B1014', borderRadius: 8, padding: 10 }}>
            <Text style={{ color: '#F4F7F8', textAlign: 'right' }}>{operator.displayName} · {operator.role} {currentId === operator.id ? '· الحالي' : ''}</Text>
          </Pressable>
        ))}
        {operators.length === 0 ? <Text style={{ color: '#A7B2B7', textAlign: 'right' }}>أنشئ أول ملف لتفعيل إجراءات سير العمل.</Text> : null}
      </Panel>
    </Screen>
  );
}
