# سياسة migrations

- يستخدم التطبيق `PRAGMA user_version`.
- الفتح الأول ينشئ migration الإصدار 1 داخل معاملة واحدة.
- كل migration جديدة يجب أن تستخدم معاملة صريحة وتزيد `user_version`.
- القياسات لا يجوز تحديثها أو حذفها؛ التصحيح قياس جديد.
- لا يخفض `reflow_count` في لوحات Donor Board.
