import { Link } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { Panel } from '../../src/components/Panel';
import { Screen } from '../../src/components/Screen';

function MoreLink({ href, title, description }: { href: '/donors' | '/learning' | '/operators'; title: string; description: string }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="button" style={{ backgroundColor: '#0B1014', borderRadius: 9, padding: 12 }}>
        <Text style={{ color: '#43D9A3', fontSize: 16, fontWeight: '800', textAlign: 'right' }}>{title}</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 4, textAlign: 'right' }}>{description}</Text>
      </Pressable>
    </Link>
  );
}

export default function MoreScreen() {
  return (
    <Screen>
      <Text style={{ color: '#F4F7F8', fontSize: 22, fontWeight: '800', textAlign: 'right' }}>المزيد</Text>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800', textAlign: 'right' }}>المعرفة والقطع</Text>
        <MoreLink href="/donors" title="Donor DNA · لوحات المتبرعين" description="تتبع مصدر اللوحة والقطعة وتحققها واستخدامها." />
        <MoreLink href="/learning" title="Learning · سجل التعلم" description="سجل الافتراض والحقيقة والفحص المبكر." />
        <MoreLink href="/operators" title="المشغل الحالي" description="إدارة سياق الدور التشغيلي المحلي." />
      </Panel>
      <Panel>
        <Text style={{ color: '#F4F7F8', fontSize: 16, fontWeight: '800', textAlign: 'right' }}>البيانات والخصوصية</Text>
        <Text style={{ color: '#A7B2B7', marginTop: 6, lineHeight: 22, textAlign: 'right' }}>
          SQLite هو المستودع الأساسي والوحيد لبيانات الصيانة على الجهاز، ولا مزامنة سحابية. Supabase Auth قد يُستخدم لاحقًا كهوية اختيارية فقط، دون رفع بيانات الأعطال والقياسات والقطع أو سجل الإصلاح ودون فرض تسجيل الدخول. قاعدة البيانات والملفات المحلية غير مشفرة حاليًا؛ لا تحفظ بيانات عميل حقيقية قبل اعتماد سياسة حماية ونسخ احتياطي.
        </Text>
      </Panel>
    </Screen>
  );
}
