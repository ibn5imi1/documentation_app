import { icon } from '../icons.js';
import { alertDialog, confirmDialog } from '../components/modal.js';
import { attachDatePicker, datePickerHtml, MONTHS, toIso } from '../components/date-picker.js';
import { avatarHtml, hydrateAvatars } from '../components/avatar.js';
import { getFiscalYear } from '../fiscal-year.js';
import { errMsg, esc } from '../utils.js';
import { formatDateLong } from '../components/date-picker.js';
import { bindTableTools, tableToolsHtml } from '../print/table-tools.js';

/**
 * الحضور اليومي: اختيار التاريخ ثم تحديد حالة كل موظف (تُحفظ فوراً عند الضغط).
 * زر "الجميع حاضر كل الشهر" يسجل كل الموظفين حاضرين في كل أيام شهر التاريخ المختار.
 */
const STATUSES = [
  { key: 'present', label: 'حاضر', icon: 'check' },
  { key: 'absent', label: 'غائب', icon: 'x' },
  { key: 'leave', label: 'إجازة', icon: 'clock' },
];

let employees = [];
let day = {}; // { employeeId: status }
let date = '';
let root = null;
let picker = null;

const notify = (message, tone = 'success') => alertDialog({ title: tone === 'success' ? 'تمت العملية بنجاح' : 'تنبيه', message, tone });

// التاريخ الافتراضي: اليوم الحالي بسنة السنة المالية المختارة
function defaultDate() {
  const n = new Date();
  const y = getFiscalYear();
  return toIso(y, n.getMonth(), Math.min(n.getDate(), new Date(y, n.getMonth() + 1, 0).getDate()));
}

const monthOf = (iso) => {
  const [y, m] = iso.split('-').map(Number);
  return { y, m, label: `${MONTHS[m - 1]} ${y}`, days: new Date(y, m, 0).getDate() };
};

function render() {
  return `
    <section class="page-header">
      <span class="dd-icon tone-rose">${icon('attendance', 26)}</span>
      <div>
        <p class="breadcrumb">سجل الحضور</p>
        <h1>الحضور</h1>
      </div>
    </section>

    <section class="card form-card att-toolbar">
      <div class="field att-date">
        <span>التاريخ</span>
        ${datePickerHtml('date')}
      </div>
      <div class="att-summary" id="att-summary"></div>
      <button type="button" class="btn btn-primary" id="btn-fill-month">${icon('checkAll', 18)} <span id="fill-label">الجميع حاضر كل الشهر</span></button>
    </section>

    <section class="card table-card">
      <div class="form-head">
        <h2>حضور الموظفين <span class="count" id="day-label"></span></h2>
        <div class="sort-toggle" id="scope-toggle" role="group" aria-label="نطاق التصدير والطباعة">
          <span>التصدير والطباعة:</span>
          <button type="button" data-scope="day" class="active">${icon('calendar', 16)} اليوم المختار</button>
          <button type="button" data-scope="month">${icon('layers', 16)} الشهر كامل</button>
        </div>
        ${tableToolsHtml()}
      </div>
      <div id="att-list"></div>
    </section>
  `;
}

function renderSummary() {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, 0]));
  let none = 0;
  for (const e of employees) day[e.id] ? counts[day[e.id]]++ : none++;
  root.querySelector('#att-summary').innerHTML =
    STATUSES.map((s) => `<span class="att-chip st-${s.key}">${s.label} <b>${counts[s.key]}</b></span>`).join('') +
    `<span class="att-chip st-none">غير مسجّل <b>${none}</b></span>`;
}

function renderList() {
  const box = root.querySelector('#att-list');
  root.querySelector('#fill-label').textContent = `الجميع حاضر كل شهر ${MONTHS[monthOf(date).m - 1]}`;
  if (!employees.length) {
    box.innerHTML = `<p class="file-empty">لا يوجد موظفون. أضف الموظفين أولاً من صفحة <a href="#/attendance/employees">إضافة الموظفين</a>.</p>`;
    renderSummary();
    return;
  }
  box.innerHTML = `
    <div class="table-scroll">
    <table class="table att-table">
      <thead><tr><th>ت</th><th>الصورة</th><th>اسم الموظف</th><th>المنصب</th><th>الحالة</th></tr></thead>
      <tbody>
        ${employees
          .map(
            (e, i) => `
          <tr data-id="${e.id}">
            <td>${i + 1}</td>
            <td>${avatarHtml(e, 40)}</td>
            <td class="cell-wrap"><strong>${esc(e.name)}</strong></td>
            <td class="cell-wrap">${esc(e.position) || '<span class="muted">—</span>'}</td>
            <td><div class="status-toggle">${STATUSES.map(
              (s) => `<button type="button" class="st-btn st-${s.key} ${day[e.id] === s.key ? 'active' : ''}" data-status="${s.key}">${icon(s.icon, 15)} ${s.label}</button>`
            ).join('')}</div></td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
    </div>`;
  hydrateAvatars(box);
  renderSummary();
}

async function loadDay() {
  day = await window.api.attendance.day(date);
  renderList();
}

// الضغط على حالة: تُحفظ فوراً، والضغط على الحالة المختارة نفسها يلغيها
async function onStatusClick(e) {
  const btn = e.target.closest('[data-status]');
  if (!btn) return;
  const id = btn.closest('tr').dataset.id;
  const status = day[id] === btn.dataset.status ? null : btn.dataset.status;
  try {
    await window.api.attendance.set(date, id, status);
  } catch (err) {
    return notify(errMsg(err), 'error');
  }
  if (status) day[id] = status;
  else delete day[id];
  btn.closest('.status-toggle').querySelectorAll('.st-btn').forEach((b) => b.classList.toggle('active', b.dataset.status === status));
  renderSummary();
}

async function fillMonth() {
  if (!employees.length) return notify('لا يوجد موظفون. أضف الموظفين أولاً.', 'error');
  const m = monthOf(date);
  const ok = await confirmDialog({
    title: 'الجميع حاضر كل الشهر',
    message: `سيتم تسجيل جميع الموظفين (${employees.length}) حاضرين في كل أيام شهر ${m.label} (${m.days} يوماً). أي غياب أو إجازة مسجّلة في هذا الشهر ستتحول إلى حضور.`,
    confirmText: 'تسجيل الحضور',
    iconName: 'checkAll',
  });
  if (!ok) return;
  try {
    await window.api.attendance.fillMonth(m.y, m.m);
  } catch (err) {
    return notify(errMsg(err), 'error');
  }
  await loadDay();
  notify(`تم تسجيل جميع الموظفين حاضرين في كل أيام شهر ${m.label}.`);
}

// ===== التصدير والطباعة =====
let scope = 'day';
const CODES = { present: 'ح', absent: 'غ', leave: 'ج' };
const labelOf = (k) => STATUSES.find((s) => s.key === k)?.label ?? '';

function dayData() {
  const counts = STATUSES.map((s) => `${s.label}: ${employees.filter((e) => day[e.id] === s.key).length}`).join('   ');
  return {
    title: `حضور الموظفين - ${formatDateLong(date)}`,
    sheetName: `حضور ${date}`,
    notes: [counts],
    head: ['ت', 'اسم الموظف', 'المنصب', 'الحالة'],
    widths: [6, 32, 26, 14],
    rows: employees.map((e, i) => [i + 1, e.name, e.position, labelOf(day[e.id]) || 'غير مسجّل']),
  };
}

// كشف الشهر: يوم في كل عمود (ح حاضر، غ غائب، ج إجازة) + المجاميع
async function monthData() {
  const m = monthOf(date);
  const list = await window.api.attendance.month(m.y, m.m);
  const map = new Map(list.map((a) => [`${a.employeeId}|${Number(a.date.slice(8))}`, a.status]));
  const days = Array.from({ length: m.days }, (_, i) => i + 1);
  return {
    title: `كشف حضور شهر ${m.label}`,
    sheetName: `حضور ${m.label}`,
    notes: ['ح = حاضر   غ = غائب   ج = إجازة'],
    head: ['ت', 'اسم الموظف', 'المنصب', ...days.map(String), 'حاضر', 'غائب', 'إجازة'],
    widths: [5, 24, 18, ...days.map(() => 4), 7, 7, 7],
    rows: employees.map((e, i) => {
      const st = days.map((d) => map.get(`${e.id}|${d}`));
      const count = (k) => st.filter((s) => s === k).length;
      return [i + 1, e.name, e.position, ...st.map((s) => CODES[s] ?? ''), count('present'), count('absent'), count('leave')];
    }),
  };
}

export default {
  title: 'الحضور',
  render,
  async mount(el) {
    root = el;
    if (!window.api) return;
    date = defaultDate();
    const field = el.querySelector('.date-field');
    field.querySelector('input').value = date;
    picker = attachDatePicker(field, (iso) => {
      date = iso;
      loadDay();
    });
    picker.refresh();
    employees = await window.api.employees.list();
    await loadDay();
    el.querySelector('#att-list').addEventListener('click', onStatusClick);
    el.querySelector('#btn-fill-month').addEventListener('click', fillMonth);
    scope = 'day';
    el.querySelector('#scope-toggle').addEventListener('click', (e) => {
      const b = e.target.closest('[data-scope]');
      if (!b) return;
      scope = b.dataset.scope;
      el.querySelectorAll('#scope-toggle [data-scope]').forEach((x) => x.classList.toggle('active', x === b));
    });
    bindTableTools(el.querySelector('.table-card'), () => (scope === 'month' ? monthData() : dayData()));
  },
  unmount() {
    picker?.destroy();
    picker = null;
  },
};
