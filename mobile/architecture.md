# معمارية RepairOS Mobile V3

## المنصة

- Expo SDK 58 وExpo Router وReact Native وTypeScript.
- NativeWind للواجهة RTL داكنة.
- SQLite محلي عبر `expo-sqlite`.
- النسخ والاستعادة JSON عبر Document Picker وSharing؛ بلا رفع خارجي.

## البنية

- `src/db`: فتح قاعدة البيانات، migrations، المعاملات والحواجز.
- `src/domain`: قواعد Risk وBoard والقياسات المنطقية الصافية.
- `src/repositories`: يضاف عند اكتمال CRUD المحلي.
- `app/(tabs)`: نظرة عامة، التذاكر، Case Lab، BoardView والمزيد.
- `docs`: القاموس والـschema وسياسة migrations والتشغيل.

## الهوية البصرية

خلفية حبر داكنة، بطاقات فحمية، أخضر لحام `#43D9A3` للحالة المثبتة، كهرماني للتحذير وأحمر للخطر.
