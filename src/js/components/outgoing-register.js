import { icon } from '../icons.js';
import { fileIcon, fileType, formatSize } from '../file-icons.js';
import { alertDialog, confirmDialog, promptDialog } from './modal.js';
import { ATTACHMENT_CATEGORIES, categoryOf, cleanFileName, fileColumns, onFileChipClick } from '../attachment-types.js';
import { attachDatePicker, dateNumHtml, datePickerHtml, formatDateNum, toIso } from './date-picker.js';
import { getFiscalYear } from '../fiscal-year.js';
import { errMsg, esc, formatMoney, takePendingEdit } from '../utils.js';
import { bindTableTools, tableToolsHtml } from '../print/table-tools.js';


const MAX_ROWS = 100;     // أقصى عدد سجلات في الجدول
const VISIBLE_ROWS = 10;  // عدد الصفوف الظاهرة قبل السكرول

// تحويل الأرقام العربية (٠١٢...) إلى (012...)
const toLatinDigits = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));


// القيمة المحفوظة بدون فواصل
function rawValue(input) {
  const v = input.value.trim();
  return input.dataset.format === 'money' ? v.replace(/,/g, '') : v;
}

// تنظيف وتنسيق حقول الأرقام أثناء الكتابة مع الحفاظ على مكان المؤشر
function onNumberInput(e) {
  const el = e.target;
  const fmt = el.dataset?.format;
  if (!fmt) return;

  const caret = el.selectionStart ?? el.value.length;
  // عدد الأرقام قبل المؤشر، لنعيد المؤشر لنفس المكان بعد التنسيق
  const digitsBefore = toLatinDigits(el.value.slice(0, caret)).replace(/[^\d.]/g, '').length;
  let v = toLatinDigits(el.value).replace(/٫/g, '.');

  if (fmt === 'integer') {
    v = v.replace(/\D/g, '');
  } else {
    v = v.replace(/[^\d.]/g, '');
    const dot = v.indexOf('.');
    if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, ''); // نقطة عشرية واحدة فقط
    v = formatMoney(v);
  }
  el.value = v;

  let pos = 0, seen = 0;
  while (pos < v.length && seen < digitsBefore) {
    if (/[\d.]/.test(v[pos])) seen++;
    pos++;
  }
  el.setSelectionRange(pos, pos);
}


/**
 * صفحة سجل صادر كاملة: نموذج إدخال + مرفقات + جدول السجلات المحفوظة.
 * نفس التصميم يُستخدم للصفحات الثلاث، ويختلف فقط في الإعدادات.
 */
export function createOutgoingRegister({
  collection,
  prefix = '', // بدون بادئة: أرقام فقط (مثل رقم الوارد)
  title,
  iconName,
  tone,
  breadcrumb = 'سجل الصادر',
  numberLabel = 'رقم التقرير',
  dateLabel = 'التاريخ',
  entityLabel = 'اسم الجهة',
  categories = ATTACHMENT_CATEGORIES, // أنواع المرفقات وأسماؤها
  leadFields = [], // حقول تظهر قبل الرقم (مثل رقم الكتاب وتاريخه في الوارد)
  extraFields = [],
}) {
  const allFields = [...leadFields, ...extraFields];
  const FILE_COLS = fileColumns(); // ملف التقرير، الملف الدائم، الملف الجاري
  const extraNames = allFields.map((x) => x.name);
  const dateFields = allFields.filter((x) => x.type === 'date');
  let fieldPickers = [];
  const fmtNumber = (n) => (prefix ? `${prefix} ${n}` : String(n));

  let records = [];
  let form = null; // حالة النموذج الحالي
  let root = null;
  let datePicker = null;

  // استخراج الرقم من "ت م 12" ← 12
  function numOf(number) {
    const n = String(number || '').trim();
    if (!prefix) return /^\d+$/.test(n) ? parseInt(n, 10) : NaN;
    if (!n.startsWith(prefix)) return NaN;
    return parseInt(n.slice(prefix.length).trim(), 10);
  }

  // الرقم التالي = رقم آخر سجل تم حفظه (جديد أو معدّل) + 1
  // وإن كان هذا الرقم مستخدماً نتخطاه إلى أول رقم غير مستخدم
  function nextNumber() {
    const withNum = records.filter((r) => Number.isFinite(numOf(r.number)));
    if (!withNum.length) return fmtNumber(1);

    const used = new Set(withNum.map((r) => numOf(r.number)));
    const last = withNum.reduce((a, b) => ((b.updatedAt || '') > (a.updatedAt || '') ? b : a));
    let next = numOf(last.number) + 1;
    while (used.has(next)) next++;
    return fmtNumber(next);
  }

  function emptyForm() {
    return { id: null, number: nextNumber(), date: defaultDate(), entity: '', subject: '', ...Object.fromEntries(extraNames.map((n) => [n, ''])), attachments: [], added: [], removed: [] };
  }

  // ===== العرض =====
  function render() {
    return `
      <section class="page-header">
        <span class="dd-icon tone-${tone}">${icon(iconName, 26)}</span>
        <div>
          <p class="breadcrumb">${breadcrumb}</p>
          <h1>${title}</h1>
        </div>
      </section>

      <form class="card form-card" id="record-form" novalidate>
        <div class="form-head">
          <h2 id="form-title">إضافة سجل جديد</h2>
          <button type="button" class="btn btn-ghost" id="btn-new" hidden>${icon('plus', 18)} سجل جديد</button>
        </div>

        <div class="form-grid">
          ${leadFields.map(fieldHtml).join('')}
          <label class="field">
            <span>${numberLabel}</span>
            ${
              prefix
                ? `<div class="prefix-input">
              <span class="prefix">${prefix}</span>
              <input name="number" type="text" inputmode="numeric" dir="ltr" data-format="integer" maxlength="7" autocomplete="off" required />
            </div>`
                : `<input name="number" type="text" inputmode="numeric" dir="ltr" class="num-input" data-format="integer" maxlength="7" autocomplete="off" required />`
            }
          </label>
          <div class="field">
            <span>${dateLabel}</span>
            ${datePickerHtml('date')}
          </div>
          <label class="field field-wide">
            <span>${entityLabel}</span>
            <input name="entity" type="text" />
          </label>
          <label class="field field-full">
            <span>الموضوع</span>
            <textarea name="subject" rows="6"></textarea>
          </label>
          ${extraFields.map(fieldHtml).join('')}
        </div>

        <div class="attachments">
          <div class="attachments-head">
            <h3>${icon('paperclip', 18)} الملفات <span class="count" id="att-count"></span></h3>
            <div class="att-add-buttons">
              ${categories.map(
                (c) => `<button type="button" class="btn btn-soft" data-add-category="${c.key}">${icon('plus', 18)} ${c.label}</button>`
              ).join('')}
            </div>
          </div>
          ${categories.map(
            (c) => `
            <div class="att-group">
              <h4 class="att-group-title">${icon(c.icon, 16)} ${c.label} <span class="count" data-count="${c.key}"></span></h4>
              <ul class="file-list" data-list="${c.key}"></ul>
            </div>`
          ).join('')}
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('save', 18)} <span id="save-label">حفظ</span></button>
        </div>
      </form>

      <section class="card table-card">
        <div class="form-head"><h2>السجلات المحفوظة <span class="fy-badge">${getFiscalYear()}</span> <span class="count" id="rec-count"></span></h2>${tableToolsHtml()}</div>
        <div id="records"></div>
      </section>
    `;
  }

  // حقول إضافية (تظهر في المالية والمرحلية فقط)
  function fieldHtml(x) {
    if (x.type === 'date') return `<div class="field" data-date-field="${x.name}"><span>${x.label}</span>${datePickerHtml(x.name)}</div>`;
    const cls = x.type === 'textarea' ? 'field field-full' : 'field';
    let input;
    if (x.type === 'textarea') input = `<textarea name="${x.name}" rows="4"></textarea>`;
    else if (x.format === 'money') input = `<input name="${x.name}" type="text" inputmode="decimal" dir="ltr" class="num-input" data-format="money" autocomplete="off" />`;
    else if (x.format === 'integer') input = `<input name="${x.name}" type="text" inputmode="numeric" dir="ltr" class="num-input" data-format="integer" maxlength="${x.maxLength || 10}" autocomplete="off" />`;
    else input = `<input name="${x.name}" type="text" />`;
    return `<label class="${cls}"><span>${x.label}</span>${input}</label>`;
  }

  // عرض قيمة حقل في الجدول (الأرقام المالية بفواصل الآلاف)
  function displayValue(x, v) {
    if (!v) return '<span class="muted">—</span>';
    if (x.type === 'date') return dateNumHtml(v);
    return esc(x.format === 'money' ? formatMoney(v) : v);
  }

  function renderFiles() {
    const all = form.attachments;
    root.querySelector('#att-count').textContent = all.length ? `(${all.length})` : '';
    for (const c of categories) {
      const files = all.filter((f) => categoryOf(f) === c.key);
      root.querySelector(`[data-count="${c.key}"]`).textContent = files.length ? `(${files.length})` : '';
      renderFileList(root.querySelector(`[data-list="${c.key}"]`), files, c);
    }
  }

  function renderFileList(list, files, c) {
    if (!files.length) {
      list.innerHTML = `<li class="file-empty">لا توجد ملفات في "${c.label}". اضغط زر "${c.label}" للإضافة.</li>`;
      return;
    }

    list.innerHTML = files
      .map(
        (f) => `
      <li class="file-item" data-id="${f.id}">
        ${fileIcon(f.ext, 40)}
        <div class="file-info">
          <div class="file-name" title="${esc(f.name)}">${esc(f.name)}</div>
          <div class="file-meta">${fileType(f.ext).kind}${f.ext && fileType(f.ext).kind !== f.ext.toUpperCase() ? ` · <span class="file-ext">${esc(f.ext.toUpperCase())}</span>` : ''} · ${formatSize(f.size)}</div>
        </div>
        <div class="file-actions">
          <button type="button" class="icon-btn" data-act="open" title="فتح">${icon('open', 18)}</button>
          <button type="button" class="icon-btn" data-act="download" title="تحميل">${icon('download', 18)}</button>
          <button type="button" class="icon-btn" data-act="rename" title="تغيير الاسم">${icon('edit', 18)}</button>
          <button type="button" class="icon-btn danger" data-act="remove" title="حذف">${icon('trash', 18)}</button>
        </div>
      </li>`
      )
      .join('');
  }

  function renderRecords() {
    const box = root.querySelector('#records');
    root.querySelector('#rec-count').textContent = records.length ? `(${records.length})` : '';
    if (!records.length) {
      box.innerHTML = `<p class="file-empty">لا توجد سجلات في السنة المالية ${getFiscalYear()}.</p>`;
      return;
    }
    // آخر 100 سجل فقط (الأحدث أولاً)
    const sorted = [...records].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, MAX_ROWS);
    if (records.length > MAX_ROWS) root.querySelector('#rec-count').textContent = `(آخر ${MAX_ROWS} من ${records.length})`;
    const leadCols = leadFields.filter((x) => x.type !== 'textarea');
    const extraCols = extraFields.filter((x) => x.type !== 'textarea');
    const notesCols = allFields.filter((x) => x.type === 'textarea');
    box.innerHTML = `
      <div class="table-scroll">
      <table class="table">
        <thead><tr>
          <th>${numberLabel}</th><th>${dateLabel}</th>
          ${leadCols.map((x) => `<th>${x.label}</th>`).join('')}
          <th>${entityLabel}</th><th>الموضوع</th>
          ${extraCols.map((x) => `<th>${x.label}</th>`).join('')}
          ${notesCols.map((x) => `<th>${x.label}</th>`).join('')}
          ${FILE_COLS.map((c) => `<th>${c.label}</th>`).join('')}<th>إجراءات</th>
        </tr></thead>
        <tbody>
          ${sorted
            .map(
              (r) => `
            <tr data-id="${r.id}" class="${form.id === r.id ? 'is-editing' : ''}">
              <td><span class="pill">${esc(r.number)}</span></td>
              <td>${dateNumHtml(r.date) || '<span class="muted">—</span>'}</td>
              ${leadCols.map((x) => `<td class="${x.type === 'date' ? '' : 'cell-wrap'}">${displayValue(x, r[x.name])}</td>`).join('')}
              <td class="cell-wrap">${esc(r.entity) || '<span class="muted">—</span>'}</td>
              <td class="cell-long">${esc(r.subject) || '<span class="muted">—</span>'}</td>
              ${extraCols.map((x) => `<td class="${x.format ? 'cell-num' : ''}">${displayValue(x, r[x.name])}</td>`).join('')}
              ${notesCols.map((x) => `<td class="cell-long">${displayValue(x, r[x.name])}</td>`).join('')}
              ${FILE_COLS.map((c) => `<td class="cell-files">${c.html(r)}</td>`).join('')}
              <td class="row-actions">
                <button type="button" class="icon-btn" data-act="edit" title="تعديل">${icon('edit', 18)}</button>
                <button type="button" class="icon-btn danger" data-act="delete" title="حذف">${icon('trash', 18)}</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
      </div>`;
    fitTableHeight();
  }

  // ارتفاع الجدول = العنوان + أول 10 صفوف، والباقي بالسكرول
  function fitTableHeight() {
    const wrap = root.querySelector('.table-scroll');
    if (!wrap) return;
    const head = wrap.querySelector('thead').offsetHeight;
    const rows = [...wrap.querySelectorAll('tbody tr')].slice(0, VISIBLE_ROWS);
    const scrollbar = wrap.scrollWidth > wrap.clientWidth ? 12 : 0; // ارتفاع السكرول الأفقي
    const h = head + rows.reduce((sum, tr) => sum + tr.offsetHeight, 0) + 2 + scrollbar;
    wrap.style.maxHeight = `${h}px`;
  }

  function fillForm() {
    const f = root.querySelector('#record-form');
    f.number.value = Number.isFinite(numOf(form.number)) ? numOf(form.number) : '';
    f.date.value = form.date;
    datePicker?.refresh();
    f.entity.value = form.entity;
    f.subject.value = form.subject;
    allFields.forEach((x) => (f[x.name].value = x.format === 'money' ? formatMoney(form[x.name]) : form[x.name] ?? ''));
    fieldPickers.forEach((p) => p.refresh());
    root.querySelector('#form-title').textContent = form.id ? `تعديل السجل ${form.number}` : 'إضافة سجل جديد';
    root.querySelector('#save-label').textContent = form.id ? 'حفظ التعديلات' : 'حفظ';
    root.querySelector('#btn-new').hidden = !form.id;
    renderFiles();
    renderRecords();
  }

  // كل الرسائل تظهر كنافذة في منتصف الشاشة
  function notify(text, type = 'success') {
    return alertDialog({ title: type === 'success' ? 'تمت العملية بنجاح' : 'تنبيه', message: text, tone: type });
  }


  // الملفات التي أُضيفت ولم يُحفظ السجل: تُحذف عند الإلغاء
  async function discardForm() {
    if (!form) return;
    for (const f of form.added) await window.api.files.remove(f.stored).catch(() => {});
    form = null;
  }

  async function loadForm(next) {
    await discardForm();
    form = next;
    fillForm();
  }

  // ===== الأحداث =====
  async function onSubmit(e) {
    e.preventDefault();
    const f = e.target;
    const digits = parseInt(f.number.value.trim(), 10);
    if (!Number.isFinite(digits) || digits < 1) return notify(`يرجى إدخال ${numberLabel}.`, 'error');
    const number = fmtNumber(digits);
    if (records.some((r) => r.number.trim() === number && r.id !== form.id)) {
      return notify(`الرقم ${number} مستخدم مسبقاً في سجل آخر. اختر رقماً مختلفاً.`, 'error');
    }

    let saved;
    try {
      saved = await window.api.records.save(collection, {
      ...(form.id ? { id: form.id } : {}),
      number,
      date: f.date.value,
      entity: f.entity.value.trim(),
      subject: f.subject.value.trim(),
      ...Object.fromEntries(extraNames.map((n) => [n, rawValue(f[n])])),
      attachments: form.attachments,
      });
    } catch (err) {
      return notify(errMsg(err), 'error');
    }

    // حذف الملفات التي أزالها المستخدم فعلياً بعد الحفظ فقط
    for (const s of form.removed) await window.api.files.remove(s).catch(() => {});

    const i = records.findIndex((r) => r.id === saved.id);
    if (!inFiscalYear(saved)) records = records.filter((r) => r.id !== saved.id); // نُقل لسنة أخرى
    else if (i >= 0) records[i] = saved;
    else records.push(saved);

    const wasEdit = !!form.id;
    form = emptyForm(); // لا نحذف الملفات المضافة لأنها أصبحت محفوظة
    fillForm();
    notify(wasEdit ? `تم حفظ تعديلات السجل ${saved.number}.` : `تم حفظ السجل ${saved.number}.`);
  }

  async function onFileAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const item = btn.closest('.file-item');
    const file = form.attachments.find((x) => x.id === item.dataset.id);
    const act = btn.dataset.act;

    try {
      if (act === 'open') await window.api.files.open(file.stored);
      if (act === 'download') await window.api.files.download(file.stored, file.ext ? `${file.name}.${file.ext}` : file.name);
      if (act === 'remove') {
        form.attachments = form.attachments.filter((x) => x !== file);
        if (form.added.includes(file)) {
          form.added = form.added.filter((x) => x !== file);
          await window.api.files.remove(file.stored);
        } else {
          form.removed.push(file.stored);
        }
        renderFiles();
      }
      if (act === 'rename') startRename(item, file);
    } catch (err) {
      notify('تعذر تنفيذ العملية: ' + err.message, 'error');
    }
  }

  // تغيير الاسم داخل القائمة نفسها
  function startRename(item, file) {
    const nameEl = item.querySelector('.file-name');
    nameEl.innerHTML = `<input class="rename-input" type="text" value="${esc(file.name)}" />`;
    const input = nameEl.querySelector('input');
    input.focus();
    input.select();

    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const v = input.value.trim().replace(/[\\/:*?"<>|]/g, '');
      if (save && v) file.name = v;
      renderFiles();
    };
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      if (ev.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
  }

  // هل في النموذج تغييرات لم تُحفظ؟
  function formDirty() {
    if (!form) return false;
    if (form.added.length || form.removed.length) return true;
    if (form.id) {
      const rec = records.find((r) => r.id === form.id);
      return ['number', 'date', 'entity', 'subject', ...extraNames].some((k) => String(form[k] ?? '') !== String(rec?.[k] ?? ''));
    }
    return !!(form.entity || form.subject || extraNames.some((n) => form[n]));
  }

  // إضافة مرفق: كتابة الاسم أولاً (إلزامي) ثم اختيار الملف
  async function addAttachment(category) {
    const c = categories.find((x) => x.key === category);
    const name = await promptDialog({
      title: `إضافة ${c.label}`,
      label: 'اسم الملف',
      confirmText: 'اختيار الملف',
      iconName: 'paperclip',
      sanitize: cleanFileName,
    });
    if (!name) return;
    try {
      const [file] = await window.api.files.add({ multiple: false });
      if (!file) return;
      const att = { ...file, name, category };
      form.attachments.push(att);
      form.added.push(att);
      renderFiles();
    } catch (err) {
      notify('تعذر إضافة الملف: ' + errMsg(err), 'error');
    }
  }

  async function onRecordAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const rec = records.find((r) => r.id === btn.closest('tr').dataset.id);

    if (btn.dataset.act === 'edit') {
      const ok = await confirmDialog({
        title: 'تعديل السجل',
        message: `هل تريد فتح السجل ${rec.number} للتعديل؟` + (formDirty() ? ' سيتم تجاهل ما كتبته في النموذج الحالي ولم تحفظه.' : ''),
        confirmText: 'تعديل',
        iconName: 'edit',
      });
      if (!ok) return;
      await loadForm({ ...rec, attachments: (rec.attachments || []).map((a) => ({ ...a })), added: [], removed: [] });
      root.querySelector('#record-form').scrollIntoView({ behavior: 'smooth' });
    }
    if (btn.dataset.act === 'delete') {
      const ok = await confirmDialog({
        title: 'حذف السجل',
        message: `هل تريد حذف السجل ${rec.number} وكل مرفقاته؟ لا يمكن التراجع عن هذا.`,
        confirmText: 'حذف',
        tone: 'danger',
        iconName: 'trash',
      });
      if (!ok) return;
      await window.api.records.remove(collection, rec.id);
      records = records.filter((r) => r !== rec);
      if (form.id === rec.id) form = emptyForm();
      else if (!form.id) form.number = nextNumber();
      fillForm();
      notify(`تم حذف السجل ${rec.number}.`);
    }
  }

  // بيانات التصدير والطباعة: كل سجلات السنة المالية مرتبة حسب الرقم
  function exportData() {
    const cols = [
      { label: numberLabel, get: (r) => r.number, w: 12 },
      { label: dateLabel, get: (r) => formatDateNum(r.date), w: 13 },
      ...leadFields.filter((x) => x.type !== 'textarea').map((x) => ({ label: x.label, get: (r) => (x.type === 'date' ? formatDateNum(r[x.name]) : r[x.name]), w: 14 })),
      { label: entityLabel, get: (r) => r.entity, w: 28 },
      { label: 'الموضوع', get: (r) => r.subject, w: 50 },
      ...extraFields.filter((x) => x.type !== 'textarea').map((x) => ({ label: x.label, get: (r) => (x.format === 'money' ? formatMoney(r[x.name]) : r[x.name]), w: 16 })),
      ...allFields.filter((x) => x.type === 'textarea').map((x) => ({ label: x.label, get: (r) => r[x.name], w: 30 })),
      ...FILE_COLS.map((c) => ({ label: c.label, get: c.text, w: c.w })),
    ];
    const sorted = [...records].sort((a, b) => (numOf(a.number) || 0) - (numOf(b.number) || 0));
    return {
      title: `${title} - السنة المالية ${getFiscalYear()}`,
      sheetName: title,
      notes: [`عدد السجلات: ${sorted.length}`],
      head: ['ت', ...cols.map((c) => c.label)],
      widths: [6, ...cols.map((c) => c.w)],
      rows: sorted.map((r, i) => [i + 1, ...cols.map((c) => c.get(r) ?? '')]),
    };
  }

  const inFiscalYear = (r) => String(r.date || '').slice(0, 4) === String(getFiscalYear());

  // التاريخ الافتراضي: اليوم والشهر الحاليان، بسنة السنة المالية المختارة
  function defaultDate() {
    const n = new Date();
    const y = getFiscalYear();
    const day = Math.min(n.getDate(), new Date(y, n.getMonth() + 1, 0).getDate());
    return toIso(y, n.getMonth(), day);
  }

  // عند تغيير السنة المالية من النافبار: السجل الجديد يأخذ السنة الجديدة
  function onFiscalYearChange() {
    if (!form || form.id) return; // لا نغيّر تاريخ سجل محفوظ أثناء تعديله
    const [, m, d] = (form.date || defaultDate()).split('-').map(Number);
    const y = getFiscalYear();
    form.date = toIso(y, m - 1, Math.min(d, new Date(y, m, 0).getDate()));
    root.querySelector('#record-form').date.value = form.date;
    datePicker?.refresh();
  }

  async function mount(el) {
    root = el;
    if (!window.api) {
      el.querySelector('#record-form').innerHTML = '<p class="file-empty">هذه الصفحة تعمل داخل تطبيق Electron فقط (npm run dev).</p>';
      return;
    }
    datePicker = attachDatePicker(el.querySelector('input[name="date"]').closest('.date-field'), (iso) => (form.date = iso));
    // تواريخ إضافية (مثل تاريخ الكتاب): السنة حرة لأن الكتاب قد يكون من سنة سابقة
    fieldPickers = dateFields.map((x) =>
      attachDatePicker(el.querySelector(`[data-date-field="${x.name}"] .date-field`), (iso) => (form[x.name] = iso), { freeYear: true })
    );
    window.addEventListener('fiscalyearchange', onFiscalYearChange);
    // نعرض ونرقّم سجلات السنة المالية المختارة فقط (حسب سنة تاريخ السجل)
    // قاعدة البيانات تُرجع سجلات السنة المالية المختارة فقط
    records = await window.api.records.list(collection, { year: getFiscalYear() });
    form = emptyForm();
    fillForm();

    // فتح سجل للتعديل إذا جاء الطلب من صفحة التقارير
    const editId = takePendingEdit(collection);
    const editRec = editId && records.find((r) => r.id === editId);
    if (editRec) {
      form = { ...editRec, attachments: (editRec.attachments || []).map((a) => ({ ...a })), added: [], removed: [] };
      fillForm();
    }

    // حفظ ما يكتبه المستخدم في الحالة حتى لا يضيع عند تحديث القائمة
    const f = el.querySelector('#record-form');
    f.addEventListener('input', onNumberInput, true); // تنسيق حقول الأرقام أولاً
    f.addEventListener('input', () => {
      form.number = fmtNumber(f.number.value);
      form.date = f.date.value;
      form.entity = f.entity.value;
      form.subject = f.subject.value;
      extraNames.forEach((n) => (form[n] = rawValue(f[n])));
    });
    f.addEventListener('submit', onSubmit);
    el.querySelector('#btn-new').addEventListener('click', () => loadForm(emptyForm()));
    el.querySelectorAll('[data-add-category]').forEach((b) => b.addEventListener('click', () => addAttachment(b.dataset.addCategory)));
    el.querySelectorAll('[data-list]').forEach((l) => l.addEventListener('click', onFileAction));
    el.querySelector('#records').addEventListener('click', async (e) => {
      if (await onFileChipClick(e)) return; // فتح الملف من أيقونته
      onRecordAction(e);
    });
    bindTableTools(el.querySelector('.table-card'), exportData);
  }

  return {
    title,
    render,
    mount,
    // عند مغادرة الصفحة: حذف الملفات غير المحفوظة وإزالة المستمعين
    unmount() {
      window.removeEventListener('fiscalyearchange', onFiscalYearChange);
      datePicker?.destroy();
      datePicker = null;
      fieldPickers.forEach((p) => p.destroy());
      fieldPickers = [];
      return discardForm();
    },
  };
}
