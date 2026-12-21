import { icon } from '../icons.js';
import { attachDatePicker, datePickerHtml, formatDateLong, MONTHS, toIso } from '../components/date-picker.js';
import { avatarHtml, hydrateAvatars } from '../components/avatar.js';
import { getFiscalYear } from '../fiscal-year.js';
import { esc } from '../utils.js';
import { bindTableTools, tableToolsHtml } from '../print/table-tools.js';

/**
 * تقرير سجل الحضور: أربع طرق عرض لنفس البيانات (السنة المالية المختارة)
 *  يومي: حالة كل موظف في يوم
 *  شهري: كشف الشهر (يوم في كل عمود) مع المجاميع والنسب
 *  لكل موظف: تقويم السنة كاملة للموظف + ملخص كل شهر
 *  سنوي: أيام الحضور لكل موظف في كل شهر + مخطط نسبة الحضور الشهرية
 */
const STATUSES = [
  { key: 'present', label: 'حاضر', code: 'ح', icon: 'check' },
  { key: 'absent', label: 'غائب', code: 'غ', icon: 'x' },
  { key: 'leave', label: 'إجازة', code: 'ج', icon: 'clock' },
];
const VIEWS = [
  { key: 'day', label: 'يومي', icon: 'calendar' },
  { key: 'month', label: 'شهري', icon: 'layers' },
  { key: 'employee', label: 'لكل موظف', icon: 'user' },
  { key: 'year', label: 'سنوي', icon: 'activity' },
];

const pad = (n) => String(n).padStart(2, '0');
const dash = '<span class="muted">—</span>';
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate(); // m من 0
const todayIso = () => {
  const n = new Date();
  return toIso(n.getFullYear(), n.getMonth(), n.getDate());
};
const pct = (c) => {
  const done = c.present + c.absent + c.leave;
  return done ? Math.round((c.present / done) * 100) : null;
};
const pctText = (p) => (p === null ? '—' : `${p}%`);

let root = null;
let view = 'day';
let year = 0;
let employees = [];
let marks = new Map(); // "employeeId|YYYY-MM-DD" ← الحالة
let day = '';
let month = 0;
let employeeId = null;
let picker = null;

const statusOf = (empId, iso) => marks.get(`${empId}|${iso}`);

// عدّ الحالات لموظف (أو للكل) في مجموعة أيام. الأيام غير المسجلة تُحسب حتى اليوم فقط
function countDays(empIds, isoDays) {
  const c = { present: 0, absent: 0, leave: 0, none: 0 };
  const today = todayIso();
  for (const id of empIds) {
    for (const iso of isoDays) {
      const s = statusOf(id, iso);
      if (s) c[s]++;
      else if (iso <= today) c.none++;
    }
  }
  return c;
}
const monthDays = (m) => Array.from({ length: daysIn(year, m) }, (_, i) => toIso(year, m, i + 1));
const yearDays = () => MONTHS.flatMap((_, m) => monthDays(m));

/* ================== العرض ================== */
function render() {
  return `
    <section class="page-header">
      <span class="dd-icon tone-emerald">${icon('attendance', 26)}</span>
      <div>
        <p class="breadcrumb">التقارير</p>
        <h1>تقرير سجل الحضور</h1>
      </div>
    </section>

    <div class="ar-tabs" role="tablist">
      ${VIEWS.map((v) => `<button type="button" class="ar-tab ${v.key === view ? 'active' : ''}" data-view="${v.key}">${icon(v.icon, 18)} ${v.label}</button>`).join('')}
    </div>

    <div class="card filter-card ar-controls" id="ar-controls"></div>
    <div class="ar-kpis" id="ar-kpis"></div>

    <section class="card table-card">
      <div class="form-head">
        <h2 id="ar-title"></h2>
        ${tableToolsHtml()}
      </div>
      <div id="ar-extra"></div>
      <div id="ar-body"></div>
    </section>
  `;
}

/* ---------- عناصر التحكم لكل طريقة عرض ---------- */
function renderControls() {
  picker?.destroy();
  picker = null;
  const box = root.querySelector('#ar-controls');

  if (view === 'day') {
    box.innerHTML = `
      <div class="filter-title">${icon('calendar', 18)} اختر اليوم</div>
      <div class="filter-fields"><div class="field ar-date"><span>التاريخ</span>${datePickerHtml('ar-day')}</div></div>`;
    const field = box.querySelector('.date-field');
    field.querySelector('input').value = day;
    picker = attachDatePicker(field, (iso) => {
      day = iso;
      renderView();
    });
    picker.refresh();
  }

  if (view === 'month') {
    box.innerHTML = `
      <div class="filter-title">${icon('layers', 18)} اختر الشهر <span class="fy-badge">${year}</span></div>
      <div class="ar-chips">${MONTHS.map((m, i) => `<button type="button" class="ar-chip ${i === month ? 'active' : ''}" data-month="${i}">${m}</button>`).join('')}</div>`;
  }

  if (view === 'employee') {
    box.innerHTML = employees.length
      ? `<div class="filter-title ar-emp-head">${icon('user', 18)} اختر الموظف <span class="fy-badge">${year}</span>
           <label class="ar-search">${icon('search', 16)}<input type="search" id="ar-emp-search" autocomplete="off" aria-label="بحث عن موظف" /></label></div>
         <div class="ar-people">${employees
           .map(
             (e) => `<button type="button" class="ar-person ${e.id === employeeId ? 'active' : ''}" data-emp="${e.id}" data-find="${esc(`${e.name} ${e.position || ''}`.toLowerCase())}">
               ${avatarHtml(e, 34)}<span><strong>${esc(e.name)}</strong><small>${esc(e.position) || '—'}</small></span></button>`
           )
           .join('')}<p class="file-empty ar-no-match" hidden>لا يوجد موظف بهذا الاسم.</p></div>`
      : `<p class="file-empty">لا يوجد موظفون. أضفهم من <a href="#/attendance/employees">إضافة الموظفين</a>.</p>`;
    hydrateAvatars(box);
    const search = box.querySelector('#ar-emp-search');
    search?.addEventListener('input', () => filterPeople(box, search.value));
    search?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      box.querySelector('.ar-person:not([hidden])')?.click();
    });
  }

  if (view === 'year') {
    box.innerHTML = `<div class="filter-title">${icon('activity', 18)} السنة المالية <span class="fy-badge">${year}</span></div>
      <p class="ar-note">ملخص حضور كل الموظفين في كل أشهر السنة المالية المختارة من النافبار.</p>`;
  }
}

/* ---------- بطاقات الأرقام ---------- */
function renderKpis(c, caption) {
  const p = pct(c);
  root.querySelector('#ar-kpis').innerHTML = `
    <div class="ar-kpi ar-ring-card">
      <div class="ar-ring" style="--p:${p ?? 0}"><span>${pctText(p)}</span></div>
      <div><strong>نسبة الحضور</strong><small>${caption}</small></div>
    </div>
    ${STATUSES.map((s) => `<div class="ar-kpi st-${s.key}"><span class="ar-kpi-icon">${icon(s.icon, 20)}</span><div><b>${c[s.key]}</b><small>${s.label}</small></div></div>`).join('')}
    <div class="ar-kpi st-none"><span class="ar-kpi-icon">${icon('calendar', 20)}</span><div><b>${c.none}</b><small>غير مسجّل</small></div></div>`;
}

const badge = (s) => {
  const st = STATUSES.find((x) => x.key === s);
  return st ? `<span class="ar-badge st-${s}">${icon(st.icon, 14)} ${st.label}</span>` : '<span class="ar-badge st-none">غير مسجّل</span>';
};
const cell = (s) => {
  const st = STATUSES.find((x) => x.key === s);
  return `<td class="ar-cell ${st ? `st-${s}` : ''}">${st ? st.code : ''}</td>`;
};
const pctBar = (p) =>
  p === null ? dash : `<div class="ar-pct"><span style="width:${p}%"></span><b>${p}%</b></div>`;

/* ---------- يومي ---------- */
function viewDay() {
  const ids = employees.map((e) => e.id);
  renderKpis(countDays(ids, [day]), formatDateLong(day));
  root.querySelector('#ar-title').innerHTML = `حضور يوم <span class="fy-badge">${formatDateLong(day)}</span>`;
  root.querySelector('#ar-extra').innerHTML = '';
  root.querySelector('#ar-body').innerHTML = employees.length
    ? `<div class="table-scroll"><table class="table att-table">
        <thead><tr><th>ت</th><th>الصورة</th><th>اسم الموظف</th><th>المنصب</th><th>الحالة</th></tr></thead>
        <tbody>${employees
          .map((e, i) => `<tr><td>${i + 1}</td><td>${avatarHtml(e, 38)}</td><td><strong>${esc(e.name)}</strong></td><td>${esc(e.position) || dash}</td><td>${badge(statusOf(e.id, day))}</td></tr>`)
          .join('')}</tbody></table></div>`
    : noEmployees();
}
function exportDay() {
  const label = (s) => STATUSES.find((x) => x.key === s)?.label ?? 'غير مسجّل';
  const c = countDays(employees.map((e) => e.id), [day]);
  return {
    title: `تقرير الحضور اليومي - ${formatDateLong(day)}`,
    sheetName: `حضور ${day}`,
    notes: [`حاضر: ${c.present}   غائب: ${c.absent}   إجازة: ${c.leave}   غير مسجّل: ${c.none}   نسبة الحضور: ${pctText(pct(c))}`],
    head: ['ت', 'اسم الموظف', 'المنصب', 'الحالة'],
    widths: [6, 32, 26, 14],
    rows: employees.map((e, i) => [i + 1, e.name, e.position, label(statusOf(e.id, day))]),
  };
}

/* ---------- شهري ---------- */
function monthRows() {
  const days = monthDays(month);
  return employees.map((e) => {
    const c = countDays([e.id], days);
    return { e, days, c, p: pct(c) };
  });
}
function viewMonth() {
  const days = monthDays(month);
  renderKpis(countDays(employees.map((e) => e.id), days), `${MONTHS[month]} ${year}`);
  root.querySelector('#ar-title').innerHTML = `كشف حضور شهر <span class="fy-badge">${MONTHS[month]} ${year}</span>`;
  root.querySelector('#ar-extra').innerHTML = legend();
  if (!employees.length) return (root.querySelector('#ar-body').innerHTML = noEmployees());
  const weekend = (iso) => [5, 6].includes(new Date(iso).getDay()); // الجمعة والسبت
  root.querySelector('#ar-body').innerHTML = `
    <div class="table-scroll ar-grid-scroll"><table class="table ar-grid">
      <thead><tr><th>ت</th><th class="ar-name">الموظف</th>${days
        .map((d) => `<th class="${weekend(d) ? 'ar-weekend' : ''}">${Number(d.slice(8))}</th>`)
        .join('')}<th>حاضر</th><th>غائب</th><th>إجازة</th><th>النسبة</th></tr></thead>
      <tbody>${monthRows()
        .map(
          ({ e, c, p }, i) => `<tr><td>${i + 1}</td><td class="ar-name"><strong>${esc(e.name)}</strong><small>${esc(e.position)}</small></td>
          ${days.map((d) => cell(statusOf(e.id, d))).join('')}
          <td class="ar-sum st-present">${c.present}</td><td class="ar-sum st-absent">${c.absent}</td><td class="ar-sum st-leave">${c.leave}</td><td>${pctBar(p)}</td></tr>`
        )
        .join('')}</tbody></table></div>`;
}
function exportMonth() {
  const days = monthDays(month);
  const code = (s) => STATUSES.find((x) => x.key === s)?.code ?? '';
  return {
    title: `كشف حضور شهر ${MONTHS[month]} ${year}`,
    sheetName: `حضور ${MONTHS[month]}`,
    notes: ['ح = حاضر   غ = غائب   ج = إجازة'],
    head: ['ت', 'اسم الموظف', 'المنصب', ...days.map((d) => String(Number(d.slice(8)))), 'حاضر', 'غائب', 'إجازة', 'النسبة'],
    widths: [5, 24, 18, ...days.map(() => 4), 7, 7, 7, 8],
    rows: monthRows().map(({ e, days: ds, c, p }, i) => [i + 1, e.name, e.position, ...ds.map((d) => code(statusOf(e.id, d))), c.present, c.absent, c.leave, pctText(p)]),
  };
}

/* ---------- لكل موظف ---------- */
function employeeMonths() {
  return MONTHS.map((name, m) => {
    const c = countDays([employeeId], monthDays(m));
    return { name, m, c, p: pct(c) };
  });
}
function viewEmployee() {
  const emp = employees.find((e) => e.id === employeeId);
  if (!emp) {
    root.querySelector('#ar-kpis').innerHTML = '';
    root.querySelector('#ar-title').textContent = 'تقرير الموظف';
    root.querySelector('#ar-extra').innerHTML = '';
    return (root.querySelector('#ar-body').innerHTML = noEmployees());
  }
  renderKpis(countDays([emp.id], yearDays()), `السنة ${year}`);
  root.querySelector('#ar-title').innerHTML = `تقرير الموظف <span class="fy-badge">${esc(emp.name)}</span>`;

  // تقويم السنة: 12 شهراً، كل يوم مربع ملوّن بحالته
  const cal = MONTHS.map((name, m) => {
    const first = new Date(year, m, 1).getDay();
    const blanks = '<i></i>'.repeat(first);
    const cells = monthDays(m)
      .map((d) => {
        const s = statusOf(emp.id, d);
        const st = STATUSES.find((x) => x.key === s);
        return `<i class="${s ? `st-${s}` : ''}" data-goto-day="${d}" title="${d} ${st ? st.label : 'غير مسجّل'}">${Number(d.slice(8))}</i>`;
      })
      .join('');
    return `<div class="ar-cal"><h4>${name}</h4><div class="ar-cal-grid">${blanks}${cells}</div></div>`;
  }).join('');
  root.querySelector('#ar-extra').innerHTML = `${legend()}<div class="ar-cals">${cal}</div>`;

  root.querySelector('#ar-body').innerHTML = `
    <h3 class="ar-sub">${icon('layers', 18)} ملخص الأشهر</h3>
    <div class="table-scroll"><table class="table">
      <thead><tr><th>الشهر</th><th>حاضر</th><th>غائب</th><th>إجازة</th><th>غير مسجّل</th><th>نسبة الحضور</th></tr></thead>
      <tbody>${employeeMonths()
        .map(({ name, c, p }) => `<tr><td><strong>${name}</strong></td><td class="ar-sum st-present">${c.present}</td><td class="ar-sum st-absent">${c.absent}</td><td class="ar-sum st-leave">${c.leave}</td><td>${c.none}</td><td>${pctBar(p)}</td></tr>`)
        .join('')}</tbody></table></div>`;
}
function exportEmployee() {
  const emp = employees.find((e) => e.id === employeeId);
  if (!emp) return null;
  const c = countDays([emp.id], yearDays());
  return {
    title: `تقرير حضور الموظف ${emp.name} - ${year}`,
    sheetName: emp.name,
    notes: [`المنصب: ${emp.position || '—'}`, `حاضر: ${c.present}   غائب: ${c.absent}   إجازة: ${c.leave}   نسبة الحضور: ${pctText(pct(c))}`],
    head: ['الشهر', 'حاضر', 'غائب', 'إجازة', 'غير مسجّل', 'نسبة الحضور'],
    widths: [18, 10, 10, 10, 12, 14],
    rows: employeeMonths().map(({ name, c: mc, p }) => [name, mc.present, mc.absent, mc.leave, mc.none, pctText(p)]),
  };
}

/* ---------- سنوي ---------- */
function yearRows() {
  return employees.map((e) => {
    const perMonth = MONTHS.map((_, m) => countDays([e.id], monthDays(m)).present);
    const c = countDays([e.id], yearDays());
    return { e, perMonth, c, p: pct(c) };
  });
}
function viewYear() {
  const ids = employees.map((e) => e.id);
  renderKpis(countDays(ids, yearDays()), `كل الموظفين ${year}`);
  root.querySelector('#ar-title').innerHTML = `الحضور السنوي <span class="fy-badge">${year}</span>`;

  // مخطط أعمدة: نسبة حضور كل الموظفين في كل شهر
  const bars = MONTHS.map((name, m) => {
    const p = pct(countDays(ids, monthDays(m)));
    return `<div class="ar-bar" title="${name}: ${pctText(p)}"><b>${p === null ? '' : `${p}%`}</b><span style="height:${p ?? 0}%"></span><small>${name}</small></div>`;
  }).join('');
  root.querySelector('#ar-extra').innerHTML = `<h3 class="ar-sub">${icon('activity', 18)} نسبة الحضور الشهرية</h3><div class="ar-bars">${bars}</div>`;

  if (!employees.length) return (root.querySelector('#ar-body').innerHTML = noEmployees());
  root.querySelector('#ar-body').innerHTML = `
    <h3 class="ar-sub">${icon('users', 18)} أيام الحضور لكل موظف</h3>
    <div class="table-scroll"><table class="table ar-year">
      <thead><tr><th>ت</th><th class="ar-name">الموظف</th>${MONTHS.map((m) => `<th>${m}</th>`).join('')}<th>حاضر</th><th>غائب</th><th>إجازة</th><th>النسبة</th></tr></thead>
      <tbody>${yearRows()
        .map(
          ({ e, perMonth, c, p }, i) => `<tr><td>${i + 1}</td><td class="ar-name"><strong>${esc(e.name)}</strong><small>${esc(e.position)}</small></td>
          ${perMonth.map((n) => `<td class="ar-num">${n || '<span class="muted">0</span>'}</td>`).join('')}
          <td class="ar-sum st-present">${c.present}</td><td class="ar-sum st-absent">${c.absent}</td><td class="ar-sum st-leave">${c.leave}</td><td>${pctBar(p)}</td></tr>`
        )
        .join('')}</tbody></table></div>`;
}
function exportYear() {
  return {
    title: `تقرير الحضور السنوي - ${year}`,
    sheetName: `حضور ${year}`,
    notes: ['الأرقام = عدد أيام الحضور في كل شهر'],
    head: ['ت', 'اسم الموظف', 'المنصب', ...MONTHS, 'حاضر', 'غائب', 'إجازة', 'النسبة'],
    widths: [5, 24, 18, ...MONTHS.map(() => 9), 8, 8, 8, 8],
    rows: yearRows().map(({ e, perMonth, c, p }, i) => [i + 1, e.name, e.position, ...perMonth, c.present, c.absent, c.leave, pctText(p)]),
  };
}

const legend = () =>
  `<div class="ar-legend">${STATUSES.map((s) => `<span><i class="st-${s.key}"></i>${s.code} = ${s.label}</span>`).join('')}<span><i></i>غير مسجّل</span></div>`;
// بحث عن موظف بالاسم أو المنصب: يخفي غير المطابقين، وإن بقي واحد فقط يُختار تلقائياً.
function filterPeople(box, text) {
  const q = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const people = [...box.querySelectorAll('.ar-person')];
  people.forEach((b) => (b.hidden = !!q && !b.dataset.find.includes(q)));
  const shown = people.filter((b) => !b.hidden);
  box.querySelector('.ar-no-match').hidden = shown.length > 0;
  if (shown.length === 1 && shown[0].dataset.emp !== employeeId) shown[0].click();
}

const noEmployees = () => `<p class="file-empty">لا يوجد موظفون. أضفهم من <a href="#/attendance/employees">إضافة الموظفين</a>.</p>`;

function renderView() {
  ({ day: viewDay, month: viewMonth, employee: viewEmployee, year: viewYear })[view]();
  hydrateAvatars(root);
}
const exportData = () => ({ day: exportDay, month: exportMonth, employee: exportEmployee, year: exportYear })[view]();

function switchView(next) {
  view = next;
  root.querySelectorAll('.ar-tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
  renderControls();
  renderView();
}

export default {
  title: 'تقرير سجل الحضور',
  render,
  async mount(el) {
    root = el;
    if (!window.api) return;
    year = getFiscalYear();
    const n = new Date();
    month = year === n.getFullYear() ? n.getMonth() : 0;
    day = toIso(year, month, Math.min(n.getDate(), daysIn(year, month)));

    const [list, rows] = await Promise.all([window.api.employees.list(), window.api.attendance.range(`${year}-01-01`, `${year}-12-31`)]);
    employees = list;
    marks = new Map(rows.map((r) => [`${r.employeeId}|${r.date}`, r.status]));
    employeeId = employees[0]?.id ?? null;

    el.querySelector('.ar-tabs').addEventListener('click', (e) => {
      const t = e.target.closest('[data-view]');
      if (t) switchView(t.dataset.view);
    });
    // الضغط على يوم في تقويم الموظف يفتح التقرير اليومي لذلك اليوم
    el.querySelector('#ar-extra').addEventListener('click', (e) => {
      const g = e.target.closest('[data-goto-day]');
      if (!g) return;
      day = g.dataset.gotoDay;
      month = Number(day.slice(5, 7)) - 1;
      switchView('day');
    });
    el.querySelector('#ar-controls').addEventListener('click', (e) => {
      const m = e.target.closest('[data-month]');
      const p = e.target.closest('[data-emp]');
      if (m) month = Number(m.dataset.month);
      if (p) employeeId = p.dataset.emp;
      if (!m && !p) return;
      el.querySelectorAll('[data-month]').forEach((b) => b.classList.toggle('active', Number(b.dataset.month) === month));
      el.querySelectorAll('[data-emp]').forEach((b) => b.classList.toggle('active', b.dataset.emp === employeeId));
      renderView();
    });
    bindTableTools(el.querySelector('.table-card'), exportData);
    switchView(view);
  },
  unmount() {
    picker?.destroy();
    picker = null;
  },
};
