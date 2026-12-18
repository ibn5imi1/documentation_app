import { icon } from '../icons.js';
import { fileIcon, fileType, formatSize } from '../file-icons.js';
import { alertDialog, confirmDialog } from './modal.js';
import { attachDatePicker, datePickerHtml, toIso } from './date-picker.js';
import { getFiscalYear } from '../fiscal-year.js';
import { errMsg, esc, formatMoney, takePendingEdit } from '../utils.js';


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
export function createOutgoingRegister({ collection, prefix, title, iconName, tone, extraFields = [] }) {
  const extraNames = extraFields.map((x) => x.name);

  let records = [];
  let form = null; // حالة النموذج الحالي
  let root = null;
  let datePicker = null;

  // استخراج الرقم من "ت م 12" ← 12
  function numOf(number) {
    const n = String(number || '').trim();
    if (!n.startsWith(prefix)) return NaN;
    return parseInt(n.slice(prefix.length).trim(), 10);
  }

  // الرقم التالي = رقم آخر سجل تم حفظه (جديد أو معدّل) + 1
  // وإن كان هذا الرقم مستخدماً نتخطاه إلى أول رقم غير مستخدم
  function nextNumber() {
    const withNum = records.filter((r) => Number.isFinite(numOf(r.number)));
    if (!withNum.length) return `${prefix} 1`;

    const used = new Set(withNum.map((r) => numOf(r.number)));
    const last = withNum.reduce((a, b) => ((b.updatedAt || '') > (a.updatedAt || '') ? b : a));
    let next = numOf(last.number) + 1;
    while (used.has(next)) next++;
    return `${prefix} ${next}`;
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
          <p class="breadcrumb">سجل الصادر</p>
          <h1>${title}</h1>
        </div>
      </section>

      <form class="card form-card" id="record-form" novalidate>
        <div class="form-head">
          <h2 id="form-title">إضافة سجل جديد</h2>
          <button type="button" class="btn btn-ghost" id="btn-new" hidden>${icon('plus', 18)} سجل جديد</button>
        </div>

        <div class="form-grid">
          <label class="field">
            <span>رقم التقرير</span>
            <div class="prefix-input">
              <span class="prefix">${prefix}</span>
              <input name="number" type="text" inputmode="numeric" dir="ltr" data-format="integer" maxlength="7" autocomplete="off" required />
            </div>
          </label>
          <div class="field">
            <span>التاريخ</span>
            ${datePickerHtml('date')}
          </div>
          <label class="field field-wide">
            <span>اسم الجهة</span>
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
            <h3>${icon('paperclip', 18)} المرفقات <span class="count" id="att-count"></span></h3>
            <button type="button" class="btn btn-soft" id="btn-add-files">${icon('plus', 18)} إضافة ملفات</button>
          </div>
          <ul class="file-list" id="file-list"></ul>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('save', 18)} <span id="save-label">حفظ</span></button>
        </div>
      </form>

      <section class="card table-card">
        <div class="form-head"><h2>السجلات المحفوظة <span class="fy-badge">${getFiscalYear()}</span> <span class="count" id="rec-count"></span></h2></div>
        <div id="records"></div>
      </section>
    `;
  }

  // حقول إضافية (تظهر في المالية والمرحلية فقط)
  function fieldHtml(x) {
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
    return esc(x.format === 'money' ? formatMoney(v) : v);
  }

  function renderFiles() {
    const list = root.querySelector('#file-list');
    const files = form.attachments;
    root.querySelector('#att-count').textContent = files.length ? `(${files.length})` : '';

    if (!files.length) {
      list.innerHTML = `<li class="file-empty">لا توجد مرفقات. اضغط "إضافة ملفات" لإرفاق وورد أو إكسل أو PDF أو صور أو غيرها.</li>`;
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
    const extraCols = extraFields.filter((x) => x.type !== 'textarea');
    const notesCols = extraFields.filter((x) => x.type === 'textarea');
    box.innerHTML = `
      <div class="table-scroll">
      <table class="table">
        <thead><tr>
          <th>رقم التقرير</th><th>التاريخ</th><th>اسم الجهة</th><th>الموضوع</th>
          ${extraCols.map((x) => `<th>${x.label}</th>`).join('')}
          ${notesCols.map((x) => `<th>${x.label}</th>`).join('')}
          <th>المرفقات</th><th>إجراءات</th>
        </tr></thead>
        <tbody>
          ${sorted
            .map(
              (r) => `
            <tr data-id="${r.id}" class="${form.id === r.id ? 'is-editing' : ''}">
              <td><span class="pill">${esc(r.number)}</span></td>
              <td>${esc(r.date)}</td>
              <td class="cell-wrap">${esc(r.entity) || '<span class="muted">—</span>'}</td>
              <td class="cell-long">${esc(r.subject) || '<span class="muted">—</span>'}</td>
              ${extraCols.map((x) => `<td class="${x.format ? 'cell-num' : ''}">${displayValue(x, r[x.name])}</td>`).join('')}
              ${notesCols.map((x) => `<td class="cell-long">${displayValue(x, r[x.name])}</td>`).join('')}
              <td>${r.attachments?.length ? `${icon('paperclip', 14)} ${r.attachments.length}` : '<span class="muted">—</span>'}</td>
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
    extraFields.forEach((x) => (f[x.name].value = x.format === 'money' ? formatMoney(form[x.name]) : form[x.name] ?? ''));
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
    if (!Number.isFinite(digits) || digits < 1) return notify('يرجى إدخال رقم التقرير.', 'error');
    const number = `${prefix} ${digits}`;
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
    datePicker = attachDatePicker(el.querySelector('.date-field'), (iso) => (form.date = iso));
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
      form.number = `${prefix} ${f.number.value}`;
      form.date = f.date.value;
      form.entity = f.entity.value;
      form.subject = f.subject.value;
      extraNames.forEach((n) => (form[n] = rawValue(f[n])));
    });
    f.addEventListener('submit', onSubmit);
    el.querySelector('#btn-new').addEventListener('click', () => loadForm(emptyForm()));
    el.querySelector('#btn-add-files').addEventListener('click', async () => {
      const added = await window.api.files.add();
      form.attachments.push(...added);
      form.added.push(...added);
      renderFiles();
    });
    el.querySelector('#file-list').addEventListener('click', onFileAction);
    el.querySelector('#records').addEventListener('click', onRecordAction);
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
      return discardForm();
    },
  };
}
