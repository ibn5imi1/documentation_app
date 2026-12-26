# التوثيق | Altawtheeq

[العربية](#العربية) · [English](#english)

---

<div dir="rtl">

## العربية

**التوثيق** تطبيق سطح مكتب لويندوز يحفظ الكتب الصادرة والواردة مع ملفاتها، ويسجّل حضور الموظفين، ويستخرج التقارير إلى Excel والطباعة. يعمل بدون إنترنت، وتبقى كل البيانات على جهازك.

### المميزات

- **سجل الصادر:** تقارير بيانات مالية (ت ب)، وتقارير بيانات مرحلية (ت م)، وكتب ومذكرات (ك)، بترقيم تلقائي لكل سنة.
- **سجل الوارد:** رقم الكتاب وتاريخه، ورقم الوارد وتاريخه، والجهة والموضوع.
- **الملفات:** ملف التقرير والملف الدائم والملف الجاري لكل سجل، بأي صيغة.
- **سجل الحضور:** الموظفون وصورهم، والحضور اليومي (حاضر، غائب، إجازة).
- **التقارير:** ثمانية تقارير مع بحث وترتيب.
- **Excel والطباعة:** تصدير أي جدول، ومصمم طباعة برأس وتذييل وشعار وعلامة مائية.
- **السنة المالية:** بيانات كل سنة وترقيمها مستقلان.
- **النسخ الاحتياطي:** حفظ البيانات والملفات، ثم دمجها أو استبدالها.

### صور من البرنامج

| السجل | التقارير | الحضور |
|---|---|---|
| ![نموذج السجل](docs/images/register.png) | ![تقرير الملف الدائم والجاري](docs/images/report.png) | ![تقرير حضور الموظف](docs/images/attendance.png) |

### التشغيل

المتطلبات: Node.js 22.12 أو أحدث.

</div>

```bash
npm install      # تثبيت الحزم (مرة واحدة)
npm run dev      # وضع التطوير مع تحديث فوري
npm start        # بناء الواجهة ثم فتحها في Electron
npm run build    # إنشاء ملف التثبيت release/documentation.exe
```

<div dir="rtl">

نفّذ <code dir="ltr">npm run build</code> على ويندوز. ثبّت البرنامج من الملف الناتج، ويمكنك اختيار مجلد التثبيت.

### التقنيات

Electron 45، وVite 8، وHTML وCSS وJavaScript بدون إطار عمل، وSQLite المدمج مع Electron (<code dir="ltr">node:sqlite</code>)، ومكتبة ExcelJS، وخط Cairo المضمّن.

### هيكل المشروع

| المسار | المحتوى |
|---|---|
| <code dir="ltr">electron/main.cjs</code> | العملية الرئيسية: النوافذ والملفات والنسخ الاحتياطي |
| <code dir="ltr">electron/preload.cjs</code> | الجسر الآمن <code dir="ltr">window.api</code> بين الواجهة والنظام |
| <code dir="ltr">electron/db.cjs</code> | قاعدة بيانات SQLite |
| <code dir="ltr">src/js/router.js</code> | مسارات الصفحات |
| <code dir="ltr">src/js/pages/</code> | ملف لكل صفحة |
| <code dir="ltr">src/js/components/</code> | نموذج السجل وصفحة التقرير والتقويم والنوافذ |
| <code dir="ltr">src/js/print/</code> | مصمم الطباعة وتصدير Excel |
| <code dir="ltr">src/css/main.css</code> | التنسيقات، والألوان في <code dir="ltr">:root</code> |

### مكان البيانات

تُحفظ البيانات على ويندوز في <code dir="ltr">%APPDATA%\التوثيق</code>: قاعدة البيانات <code dir="ltr">documentation.db</code>، والملفات في <code dir="ltr">attachments</code>. البيانات غير مشفّرة ولا يوجد تسجيل دخول، لذلك احمِ حساب ويندوز واحفظ نسخة احتياطية بانتظام.

### إضافة صفحة

1. أنشئ ملفاً في <code dir="ltr">src/js/pages/</code> يصدّر <code dir="ltr">title</code> و<code dir="ltr">render()</code>، واختيارياً <code dir="ltr">mount(el)</code> و<code dir="ltr">unmount()</code>.
2. سجّله في <code dir="ltr">routes</code> داخل <code dir="ltr">src/js/router.js</code>.
3. أضف رابطه في <code dir="ltr">src/index.html</code> أو في صفحة البطاقات المناسبة.

### المطوّر

محمد أحمد

</div>

---

## English

**Altawtheeq** (التوثيق, "documentation") is a Windows desktop app that stores outgoing and incoming correspondence with its files, records employee attendance, and produces reports for Excel and print. It works offline, and all data stays on your computer. The interface is in Arabic.

### Features

- **Outgoing register:** financial reports, interim reports, and letters and memos, numbered automatically each year.
- **Incoming register:** letter number and date, incoming number and date, entity and subject.
- **Files:** a report file, permanent file and current file for each record, in any format.
- **Attendance:** employees with photos, and daily attendance (present, absent, leave).
- **Reports:** eight reports with search and sorting.
- **Excel and printing:** export any table, and design print pages with a header, footer, logo and watermark.
- **Fiscal year:** each year has its own data and numbering.
- **Backup:** save data and files, then merge or replace them.

### Screenshots

| Register | Reports | Attendance |
|---|---|---|
| ![Register form](docs/images/register.png) | ![Permanent and current file report](docs/images/report.png) | ![Employee attendance report](docs/images/attendance.png) |

### Getting started

Requires Node.js 22.12 or later.

```bash
npm install      # install packages (once)
npm run dev      # development mode with live reload
npm start        # build the interface, then open it in Electron
npm run build    # create the installer release/documentation.exe
```

Run `npm run build` on Windows. Install the app from the resulting file; you can choose the installation folder.

### Tech stack

Electron 45, Vite 8, plain HTML, CSS and JavaScript, the SQLite built into Electron (`node:sqlite`), ExcelJS, and the bundled Cairo font.

### Project structure

| Path | Contents |
|---|---|
| `electron/main.cjs` | Main process: windows, files and backups |
| `electron/preload.cjs` | The safe `window.api` bridge between the interface and the system |
| `electron/db.cjs` | SQLite database |
| `src/js/router.js` | Page routes |
| `src/js/pages/` | One file per page |
| `src/js/components/` | Register form, report page, date picker and dialogs |
| `src/js/print/` | Print designer and Excel export |
| `src/css/main.css` | Styles, with colors in `:root` |

### Where data is stored

On Windows, data is kept in `%APPDATA%\التوثيق`: the database is `documentation.db`, and files are in `attachments`. The data is not encrypted and there is no login, so protect your Windows account and save backups regularly.

### Adding a page

1. Create a file in `src/js/pages/` that exports `title` and `render()`, and optionally `mount(el)` and `unmount()`.
2. Register it in `routes` in `src/js/router.js`.
3. Link to it from `src/index.html` or the matching card page.

### Developer

Mohammed Ahmed
