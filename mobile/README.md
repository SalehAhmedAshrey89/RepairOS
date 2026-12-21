# RepairOS Mobile V3

تطبيق Expo/React Native عربي وإصدار RTL لإدارة ورشة إصلاح لوحات الهواتف مع تخزين SQLite محليًا داخل الجهاز.

## الوضع الحالي

- تأسيس Expo SDK 58 مع Expo Router وخمس مسارات سفليّة.
- NativeWind ومكوّنات واجهة تشغيلية داكنة.
- قاعدة SQLite وmigration للصيغة 1 مع foreign keys ومعاملات.
- قياسات append-only ومحافظة على عدم خفض `reflow_count`.
- Domain أولي لـ Risk Score والتحقق من القياسات وإحصاءات BoardView.
- لا مزامنة سحابية ولا API ولا analytics ولا بيانات مزروعة.

## التشغيل

```bash
npm install
npm run check
npx expo start
```

لا يشغّل المشروع `pnpm db:push` أو أي أمر قاعدة بيانات للخادم.

## التحقق الحالي

- `npm run check` ينجح.
- migration الإصدار 1 نفذ في SQLite عابر وأنشأ 21 جدولًا، وحَرَس ثلاث triggers ودون أخطاء foreign keys.
- Expo Doctor تعذر جزئيًا بسبب الشبكة؛ 18 من 20 فحصًا نجحت، وفشل فحصان يحتاجان معلومات Expo API.

## الأمان والقيود

SQLite غير مشفر في هذا الإصدار ولا توجد ادعاءات SQLCipher. نسخ JSON المستقبلية غير مشفرة ويجب حفظها في مكان آمن.
