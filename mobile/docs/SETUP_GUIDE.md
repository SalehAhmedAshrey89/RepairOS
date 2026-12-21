# دليل التشغيل على Windows وWSL وAndroid

## المتطلبات

- Node.js 20 أو أحدث.
- npm.
- Python 3 (لاختبارات مخطط SQLite فقط).
- Expo Go متوافق مع SDK 58.

## التثبيت والتشغيل

```bash
cd /root/repairos-mobile-v3
npm install
npm run check
npm test
npm run test:db
npx expo start --tunnel
```

امسح QR من Expo Go. لا تشغّل أوامر db للخادم؛ SQLite يُنشأ داخل قاعدة التطبيق عند تشغيله.
