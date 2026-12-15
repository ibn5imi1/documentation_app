import { icon } from '../icons.js';
import { fileIcon, fileType, formatSize } from '../file-icons.js';

// حماية النصوص التي يكتبها المستخدم قبل وضعها في الصفحة
const esc = (v = '') =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * صفحة سجل صادر كاملة: نموذج إدخال + مرفقات + جدول السجلات المحفوظة.
 * نفس التصميم يُستخدم للصفحات الثلاث، ويختلف فقط في الإعدادات.
 */
export function createOutgoingRegister({ collection, prefix, title, iconName, tone, extraFields = [] }) {
  const extraNames = extraFields.map((x) => x.name);

  let records = [];
  let form = null; // حالة النموذج الحالي
  let root = null;

  // الرقم التالي = أكبر رقم محفوظ بنفس البادئة + 1
  function nextNumber() {
    const nums = records
      .map((r) => String(r.number || '').trim())
      .filter((n) => n.startsWith(prefix))
      .map((n) => parseInt(n.slice(prefix.length).trim(), 10))
      .filter(Number.isFinite);
    return `${prefix} ${nums.length ? Math.max(...nums) + 1 : 1}`;
  }

  function emptyForm() {
    return { id: null, number: nextNumber(), date: today(), entity: '', subject: '', ...Object.fromEntries(extraNames.map((n) => [n, ''])), attachments: [], added: [], removed: [] };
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
            <input name="number" type="text" required />
          </label>
          <label class="field">
            <span>التاريخ</span>
            <input name="date" type="date" required />
          </label>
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
          <span class="form-msg" id="form-msg" role="status"></span>
        </div>
      </form>

      <section class="card table-card">
        <div class="form-head"><h2>السجلات المحفوظة <span class="count" id="rec-count"></span></h2></div>
        <div id="records"></div>
      </section>
    `;
  }

  // حقول إضافية (تظهر في المالية والبحثية فقط)
  function fieldHtml(x) {
    const cls = x.type === 'textarea' ? 'field field-full' : 'field';
    const input =
      x.type === 'textarea'
        ? `<textarea name="${x.name}" rows="4"></textarea>`
        : `<input name="${x.name}" type="${x.type || 'text'}" ${x.attrs || ''} />`;
    return `<label class="${cls}"><span>${x.label}</span>${input}</label>`;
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
      box.innerHTML = `<p class="file-empty">لم يتم حفظ أي سجل بعد.</p>`;
      return;
    }
    const sorted = [...records].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    box.innerHTML = `
      <table class="table">
        <thead><tr><th>رقم التقرير</th><th>التاريخ</th><th>اسم الجهة</th><th>الموضوع</th><th>المرفقات</th><th></th></tr></thead>
        <tbody>
          ${sorted
            .map(
              (r) => `
            <tr data-id="${r.id}" class="${form.id === r.id ? 'is-editing' : ''}">
              <td><span class="pill">${esc(r.number)}</span></td>
              <td>${esc(r.date)}</td>
              <td>${esc(r.entity) || '<span class="muted">—</span>'}</td>
              <td class="cell-subject">${esc(r.subject) || '<span class="muted">—</span>'}</td>
              <td>${r.attachments?.length ? `${icon('paperclip', 14)} ${r.attachments.length}` : '<span class="muted">—</span>'}</td>
              <td class="row-actions">
                <button type="button" class="icon-btn" data-act="edit" title="تعديل">${icon('edit', 18)}</button>
                <button type="button" class="icon-btn danger" data-act="delete" title="حذف">${icon('trash', 18)}</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  }

  function fillForm() {
    const f = root.querySelector('#record-form');
    f.number.value = form.number;
    f.date.value = form.date;
    f.entity.value = form.entity;
    f.subject.value = form.subject;
    extraNames.forEach((n) => (f[n].value = form[n] ?? ''));
    root.querySelector('#form-title').textContent = form.id ? `تعديل السجل ${form.number}` : 'إضافة سجل جديد';
    root.querySelector('#save-label').textContent = form.id ? 'حفظ التعديلات' : 'حفظ';
    root.querySelector('#btn-new').hidden = !form.id;
    renderFiles();
    renderRecords();
  }

  function flash(text, type = 'ok') {
    const el = root.querySelector('#form-msg');
    el.textContent = text;
    el.className = `form-msg show ${type}`;
    clearTimeout(flash.t);
    flash.t = setTimeout(() => (el.className = 'form-msg'), 3000);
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
    const number = f.number.value.trim();
    if (!number) return flash('رقم التقرير مطلوب', 'error');
    if (records.some((r) => r.number.trim() === number && r.id !== form.id)) {
      return flash(`الرقم ${number} مستخدم في سجل آخر`, 'error');
    }

    const saved = await window.api.records.save(collection, {
      ...(form.id ? { id: form.id } : {}),
      number,
      date: f.date.value,
      entity: f.entity.value.trim(),
      subject: f.subject.value.trim(),
      ...Object.fromEntries(extraNames.map((n) => [n, f[n].value.trim()])),
      attachments: form.attachments,
    });

    // حذف الملفات التي أزالها المستخدم فعلياً بعد الحفظ فقط
    for (const s of form.removed) await window.api.files.remove(s).catch(() => {});

    const i = records.findIndex((r) => r.id === saved.id);
    if (i >= 0) records[i] = saved;
    else records.push(saved);

    const wasEdit = !!form.id;
    form = emptyForm(); // لا نحذف الملفات المضافة لأنها أصبحت محفوظة
    fillForm();
    flash(wasEdit ? `تم حفظ تعديلات ${saved.number}` : `تم حفظ ${saved.number}`);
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
      flash('تعذر تنفيذ العملية: ' + err.message, 'error');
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

  async function onRecordAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const rec = records.find((r) => r.id === btn.closest('tr').dataset.id);

    if (btn.dataset.act === 'edit') {
      await loadForm({ ...rec, attachments: (rec.attachments || []).map((a) => ({ ...a })), added: [], removed: [] });
      root.querySelector('#record-form').scrollIntoView({ behavior: 'smooth' });
    }
    if (btn.dataset.act === 'delete') {
      if (!confirm(`هل تريد حذف السجل ${rec.number} وكل مرفقاته؟`)) return;
      await window.api.records.remove(collection, rec.id);
      records = records.filter((r) => r !== rec);
      if (form.id === rec.id) form = emptyForm();
      else if (!form.id) form.number = nextNumber();
      fillForm();
    }
  }

  async function mount(el) {
    root = el;
    if (!window.api) {
      el.querySelector('#record-form').innerHTML = '<p class="file-empty">هذه الصفحة تعمل داخل تطبيق Electron فقط (npm run dev).</p>';
      return;
    }
    records = await window.api.records.list(collection);
    form = emptyForm();
    fillForm();

    // حفظ ما يكتبه المستخدم في الحالة حتى لا يضيع عند تحديث القائمة
    const f = el.querySelector('#record-form');
    f.addEventListener('input', () => {
      form.number = f.number.value;
      form.date = f.date.value;
      form.entity = f.entity.value;
      form.subject = f.subject.value;
      extraNames.forEach((n) => (form[n] = f[n].value));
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
    unmount: discardForm, // عند مغادرة الصفحة بدون حفظ
  };
}
