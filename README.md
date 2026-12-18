# التوثيق

تطبيق سطح مكتب مبني بـ Electron + Vite (HTML / CSS / JavaScript بدون إطار عمل).

## التصميم
الخط: IBM Plex Sans Arabic (مضمّن محلياً، يعمل بدون إنترنت). الألوان تُعدّل من متغيرات `:root` في أعلى `src/css/main.css`.

## المتطلبات
- Node.js 20 أو أحدث

## التشغيل

```bash
npm install      # تثبيت الحزم (مرة واحدة)
npm run dev      # وضع التطوير: يفتح نافذة Electron مع تحديث فوري عند الحفظ
npm start        # بناء الواجهة ثم تشغيلها في Electron بدون خادم تطوير
npm run build    # إنشاء ملف التثبيت release/documentation.exe (يختار المستخدم مكان التثبيت)
```

## هيكل المشروع

```
electron/
  main.cjs        العملية الرئيسية: إنشاء النافذة وتحميل الواجهة
  preload.cjs     جسر آمن بين Electron والواجهة
src/
  index.html      الصفحة الأساسية والنافبار
  css/main.css    التنسيقات (RTL)
  js/main.js      نقطة البداية
  js/navbar.js    منطق القائمة المنسدلة
  js/router.js    التنقل بين الصفحات (#/...)
  js/icons.js     أيقونات SVG المستخدمة في الواجهة
  js/pages/       كل صفحة في ملف مستقل
vite.config.js
```

## المسارات

| الصفحة | المسار |
|---|---|
| الرئيسية | `#/` |
| سجل الصادر ← تقارير بيانات مالية | `#/outgoing/financial` |
| سجل الصادر ← تقارير بيانات بحثية | `#/outgoing/research` |
| سجل الصادر ← كتب ومذكرات | `#/outgoing/books` |
| سجل الوارد | `#/incoming` |
| سجل الحضور | `#/attendance` |
| التقارير | `#/reports` |

## إضافة صفحة جديدة
1. أنشئ ملفاً في `src/js/pages/` يصدّر كائناً فيه `title` و `render()` (و `mount()` اختيارياً لربط الأحداث).
2. سجّله في `routes` داخل `src/js/router.js`.
3. أضف رابطاً له في النافبار داخل `src/index.html`.
