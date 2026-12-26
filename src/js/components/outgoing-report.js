import { icon } from '../icons.js';
import { fileIcon, fileType, formatSize } from '../file-icons.js';
import { alertDialog, confirmDialog, openPanel } from './modal.js';
import { attachDatePicker, datePickerHtml, dateNumHtml, formatDateLong, formatDateNum, toIso } from './date-picker.js';
import { getFiscalYear } from '../fiscal-year.js';
import { esc, formatMoney, requestEdit } from '../utils.js';
import { bindTableTools, tableToolsHtml } from '../print/table-tools.js';
import { ATTACHMENT_CATEGORIES, categoryOf, fileColumns, onFileChipClick } from '../attachment-types.js';

const dash = '<span class="muted">—</span>';

/**
 * صفحة تقرير لسجل صادر: فلتر التاريخ من/إلى + جدول السجلات + إجراءات (عرض، تعديل، حذف).
 */
export function createOutgoingReport({
  collection,
  prefix = '', // بدون بادئة: أرقام فقط (مثل رقم الوارد)
  registerPath,
  title,
  registerTitle,
  iconName,
  tone,
  extraFields = [],
  numberLabel = 'رقم التقرير', // اسم الرقم في البحث والترتيب
  categories = ATTACHMENT_CATEGORIES,
  columns, // أعمدة الجدول (اختياري) — الافتراضي أعمدة الصادر
  viewFields, // حقول نافذة العرض الكامل (اختياري)
  // تقرير يجمع أكثر من سجل (مثل المالية والمرحلية): [{ collection, registerPath, registerTitle, label }]
  sources = [{ collection, registerPath, registerTitle }],
  breadcrumb = 'التقارير',
}) {
  let sourceFilter = 'all'; // المصدر المختار عند وجود أكثر من سجل
  const srcOf = (r) => sources[r._src ?? 0];
  const sortIcon = () => icon(sortDir === 'asc' ? 'sortAsc' : 'sortDesc', 14);
  // عمود: label، html(r) للجدول، text(r) للتصدير والطباعة، w عرضه في Excel، sort = عمود الرقم
  const cols = columns ?? [
    { label: 'اسم الجهة', html: (r) => esc(r.entity) || dash, text: (r) => r.entity, cls: 'cell-wrap', w: 30 },
    { label: 'رقم الكتاب', html: (r) => `<span class="pill">${esc(r.number)}</span>`, text: (r) => r.number, sort: true, w: 14 },
    { label: 'تاريخ الكتاب', html: (r) => dateNumHtml(r.date) || dash, text: (r) => formatDateNum(r.date), w: 13 },
    { label: 'الموضوع', html: (r) => esc(r.subject) || dash, text: (r) => r.subject, cls: 'cell-long', w: 60 },
  ];
  // أعمدة الملفات الثلاثة (ملف التقرير، الملف الدائم، الملف الجاري) بأيقونات أنواعها في كل التقارير
  const allCols = [...cols, ...fileColumns()];
  const view = viewFields ?? [
    { label: 'رقم الكتاب', html: (r) => `<span class="pill">${esc(r.number)}</span>` },
    { label: 'تاريخ الكتاب', html: (r) => esc(formatDateLong(r.date)) },
    { label: 'اسم الجهة', html: (r) => esc(r.entity), cls: 'wide' },
    { label: 'الموضوع', html: (r) => esc(r.subject), cls: 'full pre' },
  ];
  let root = null;
  let all = []; // نتائج آخر بحث (من قاعدة البيانات)
  let range = { from: '', to: '' };
  let sortDir = 'asc'; // ترتيب حسب رقم التقرير: asc تصاعدي، desc تنازلي
  let pickers = [];

  function render() {
    return `
      <section class="page-header">
        <span class="dd-icon tone-${tone}">${icon(iconName, 26)}</span>
        <div>
          <p class="breadcrumb">${breadcrumb}</p>
          <h1>${title}</h1>
        </div>
      </section>

      <div class="card filter-card">
        <div class="filter-title">${icon('filter', 18)} فترة التقرير</div>
        <div class="filter-fields">
          <div class="field"><span>من تاريخ</span><div data-picker="from">${datePickerHtml('from')}</div></div>
          <div class="field"><span>إلى تاريخ</span><div data-picker="to">${datePickerHtml('to')}</div></div>
          <div class="field">
            <span>${numberLabel} (اختياري)</span>
            ${
              prefix
                ? `<div class="prefix-input">
              <span class="prefix">${prefix}</span>
              <input id="search-num" type="text" inputmode="numeric" dir="ltr" maxlength="7" autocomplete="off" />
            </div>`
                : `<input id="search-num" type="text" inputmode="numeric" dir="ltr" class="num-input" maxlength="7" autocomplete="off" />`
            }
          </div>
          ${
            sources.length > 1
              ? `<div class="field"><span>المصدر</span>
              <div class="sort-toggle src-toggle" id="src-toggle">
                <button type="button" data-src="all" class="active">الكل</button>
                ${sources.map((s, i) => `<button type="button" data-src="${i}">${s.label}</button>`).join('')}
              </div></div>`
              : ''
          }
          <button type="button" class="btn btn-primary" id="btn-search">${icon('search', 18)} بحث</button>
        </div>
      </div>

      <section class="card table-card">
        <div class="form-head">
          <h2>النتائج <span class="fy-badge">${getFiscalYear()}</span> <span class="count" id="rep-count"></span></h2>
          <div class="sort-toggle" role="group" aria-label="ترتيب حسب ${numberLabel}">
            <span>الترتيب حسب ${numberLabel}:</span>
            <button type="button" data-sort="asc" class="active">${icon('sortAsc', 16)} تصاعدي</button>
            <button type="button" data-sort="desc">${icon('sortDesc', 16)} تنازلي</button>
          </div>
          ${tableToolsHtml()}
        </div>
        <div class="rep-body">
          <div id="rep-table"></div>
          <div class="loader" id="rep-loader" hidden>
            <span class="spinner"></span>
            <span>جارٍ تحميل البيانات...</span>
          </div>
        </div>
      </section>
    `;
  }

  const numOf = (n) => Number(/(\d+)\s*$/.exec(String(n || ''))?.[1] ?? 0);

  // ترتيب النتائج حسب رقم التقرير
  function filtered() {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...all].sort((a, b) => (numOf(a.number) - numOf(b.number)) * dir || (a.date || '').localeCompare(b.date || ''));
  }

  function setSort(dir) {
    sortDir = dir;
    root.querySelectorAll('.sort-toggle [data-sort]').forEach((b) => b.classList.toggle('active', b.dataset.sort === dir));
    renderTable();
  }

  function renderTable() {
    const box = root.querySelector('#rep-table');
    const rows = filtered();
    root.querySelector('#rep-count').textContent = `(${rows.length})`;

    if (range.from && range.to && range.from > range.to) {
      box.innerHTML = `<p class="file-empty">تاريخ "من" يجب أن يكون قبل تاريخ "إلى".</p>`;
      return;
    }
    if (!rows.length) {
      box.innerHTML = `<p class="file-empty">لا توجد سجلات مطابقة للبحث.</p>`;
      return;
    }

    box.innerHTML = `
      <div class="table-scroll report-scroll">
        <table class="table">
          <thead><tr><th class="cell-idx">ت</th>${allCols
            .map((c) => (c.sort ? `<th class="th-sort" data-sort-toggle title="تغيير الترتيب">${c.label} ${sortIcon()}</th>` : `<th>${c.label}</th>`))
            .join('')}<th>إجراءات</th></tr></thead>
          <tbody>
            ${rows
              .map(
                (r, i) => `
              <tr data-id="${r.id}">
                <td class="cell-idx">${i + 1}</td>
                ${allCols.map((c) => `<td class="${c.cls || ''}">${c.html(r)}</td>`).join('')}
                <td class="row-actions">
                  <button type="button" class="icon-btn view" data-act="view" title="عرض كامل">${icon('eye', 18)}</button>
                  <button type="button" class="icon-btn" data-act="edit" title="تعديل">${icon('edit', 18)}</button>
                  <button type="button" class="icon-btn danger" data-act="delete" title="حذف">${icon('trash', 18)}</button>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  // ===== عرض السجل كاملاً (قراءة فقط) =====
  function viewRecord(r) {
    const item = (label, value, cls = '') => `
      <div class="view-item ${cls}"><span>${label}</span><div>${value || dash}</div></div>`;

    const extras = extraFields
      .map((x) => {
        const v = r[x.name];
        const shown = x.format === 'money' && v ? formatMoney(v) : v;
        return item(x.label, esc(shown), x.type === 'textarea' ? 'full pre' : x.format ? 'num' : '');
      })
      .join('');

    const files = r.attachments || [];
    const fileItem = (f) => `
          <li class="file-item" data-stored="${esc(f.stored)}" data-name="${esc(f.ext ? `${f.name}.${f.ext}` : f.name)}">
            ${fileIcon(f.ext, 40)}
            <div class="file-info">
              <div class="file-name" title="${esc(f.name)}">${esc(f.name)}</div>
              <div class="file-meta">${fileType(f.ext).kind} · ${formatSize(f.size)}</div>
            </div>
            <div class="file-actions always">
              <button type="button" class="icon-btn" data-file="open" title="فتح">${icon('open', 18)}</button>
              <button type="button" class="icon-btn" data-file="download" title="تحميل">${icon('download', 18)}</button>
            </div>
          </li>`;
    // المرفقات في قسمين: مرفقات التقرير ومرفقات أخرى
    const filesHtml = categories.map((c) => {
      const list = files.filter((f) => categoryOf(f) === c.key);
      return `
        <h4 class="view-sub">${icon(c.icon, 16)} ${c.label} <span class="count">(${list.length})</span></h4>
        ${list.length ? `<ul class="file-list">${list.map(fileItem).join('')}</ul>` : `<p class="file-empty">لا توجد ملفات في "${c.label}".</p>`}`;
    }).join('');

    const { body } = openPanel({
      title: `السجل ${r.number}`,
      iconName: 'eye',
      bodyHtml: `
        <p class="view-note">${icon('eye', 14)} عرض فقط، لا يمكن التعديل من هنا.</p>
        <div class="view-grid">
          ${view.map((v) => item(v.label, v.html(r), v.cls || '')).join('')}
          ${extras}
        </div>
        ${filesHtml}`,
    });

    body.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-file]');
      if (!btn) return;
      const li = btn.closest('.file-item');
      try {
        if (btn.dataset.file === 'open') await window.api.files.open(li.dataset.stored);
        else await window.api.files.download(li.dataset.stored, li.dataset.name);
      } catch (err) {
        alertDialog({ title: 'تنبيه', message: 'تعذر فتح الملف: ' + err.message, tone: 'error' });
      }
    });
  }

  async function onAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const rec = all.find((r) => r.id === btn.closest('tr').dataset.id);
    if (!rec) return;

    if (btn.dataset.act === 'view') viewRecord(rec);

    if (btn.dataset.act === 'edit') {
      const ok = await confirmDialog({
        title: 'تعديل السجل',
        message: `سيتم فتح السجل ${rec.number} للتعديل في صفحة "${srcOf(rec).registerTitle}".`,
        confirmText: 'تعديل',
        iconName: 'edit',
      });
      if (!ok) return;
      requestEdit(srcOf(rec).collection, rec.id);
      location.hash = '#' + srcOf(rec).registerPath;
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
      await window.api.records.remove(srcOf(rec).collection, rec.id);
      all = all.filter((r) => r !== rec); // بدون إعادة تحميل كل البيانات
      renderTable();
      alertDialog({ title: 'تمت العملية بنجاح', message: `تم حذف السجل ${rec.number}.` });
    }
  }

  // التواريخ المختارة في الحقول (تُطبق فقط عند الضغط على بحث)
  let pending = { from: '', to: '' };

  function setPickers(from, to) {
    pending = { from, to };
    root.querySelector('[data-picker="from"] input').value = from;
    root.querySelector('[data-picker="to"] input').value = to;
    pickers.forEach((p) => p.refresh());
  }

  // إظهار اللودر أثناء تجهيز النتائج
  const LOADER_MIN_MS = 400;
  let searching = false;
  async function withLoader(work) {
    const loader = root.querySelector('#rep-loader');
    const btn = root.querySelector('#btn-search');
    searching = true;
    loader.hidden = false;
    btn.disabled = true;
    const started = performance.now();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); // يرسم اللودر أولاً
    try {
      await work();
    } finally {
      const left = LOADER_MIN_MS - (performance.now() - started);
      if (left > 0) await new Promise((r) => setTimeout(r, left));
      if (root?.isConnected) {
        loader.hidden = true;
        btn.disabled = false;
      }
      searching = false;
    }
  }

  // البحث في قاعدة البيانات مباشرة: السنة المالية + الفترة + رقم التقرير
  async function query() {
    const num = root.querySelector('#search-num').value.trim();
    const filters = { year: getFiscalYear(), from: range.from, to: range.to, num: num || undefined };
    const chosen = sources.map((s, i) => [s, i]).filter(([, i]) => sourceFilter === 'all' || String(i) === sourceFilter);
    const lists = await Promise.all(chosen.map(([s, i]) => window.api.records.list(s.collection, filters).then((l) => l.map((r) => ({ ...r, _src: i })))));
    all = lists.flat();
  }

  function search() {
    if (searching) return;
    return withLoader(async () => {
      range = { ...pending };
      if (range.from && range.to && range.from > range.to) all = [];
      else await query();
      renderTable();
    });
  }

  // بيانات التصدير والطباعة: نفس نتائج البحث وبنفس الترتيب
  function exportData() {
    const rows = filtered();
    const notes = [];
    if (range.from || range.to) notes.push(`الفترة: من ${formatDateLong(range.from) || 'البداية'} إلى ${formatDateLong(range.to) || 'النهاية'}`);
    notes.push(`عدد السجلات: ${rows.length}`);
    return {
      title: `${title} - السنة المالية ${getFiscalYear()}`,
      sheetName: title,
      notes,
      head: ['ت', ...allCols.map((c) => c.label)],
      widths: [6, ...allCols.map((c) => c.w || 16)],
      rows: rows.map((r, i) => [i + 1, ...allCols.map((c) => c.text(r) ?? '')]),
    };
  }

  async function mount(el) {
    root = el;
    if (!window.api) {
      el.querySelector('#rep-table').innerHTML = '<p class="file-empty">هذه الصفحة تعمل داخل تطبيق Electron فقط.</p>';
      return;
    }
    pickers = ['from', 'to'].map((k) =>
      attachDatePicker(el.querySelector(`[data-picker="${k}"] .date-field`), (iso) => {
        pending[k] = iso;
      })
    );
    el.querySelector('#btn-search').addEventListener('click', search);
    el.querySelector('#src-toggle')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]');
      if (!b) return;
      sourceFilter = b.dataset.src;
      el.querySelectorAll('#src-toggle [data-src]').forEach((x) => x.classList.toggle('active', x === b));
      search();
    });
    const numInput = el.querySelector('#search-num');
    numInput.addEventListener('input', () => {
      numInput.value = numInput.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
    });
    numInput.addEventListener('keydown', (e) => e.key === 'Enter' && search());
    el.querySelector('.sort-toggle').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sort]');
      if (b) setSort(b.dataset.sort);
    });
    el.querySelector('#rep-table').addEventListener('click', (e) => {
      if (e.target.closest('[data-sort-toggle]')) setSort(sortDir === 'asc' ? 'desc' : 'asc');
    });
    el.querySelector('#rep-table').addEventListener('click', async (e) => {
      if (await onFileChipClick(e)) return; // فتح الملف من أيقونته
      onAction(e);
    });
    bindTableTools(el.querySelector('.table-card'), exportData);

    // الافتراضي: السنة المالية كاملة، مع اللودر أثناء تحميل السجلات
    setPickers(toIso(getFiscalYear(), 0, 1), toIso(getFiscalYear(), 11, 31));
    await search();
  }

  return {
    title,
    render,
    mount,
    unmount() {
      pickers.forEach((p) => p.destroy());
      pickers = [];
    },
  };
}
