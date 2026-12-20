import { icon } from '../icons.js';
import { getFiscalYear } from '../fiscal-year.js';

export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const pad = (n) => String(n).padStart(2, '0');
export const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parse(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}

// تاريخ رقمي للجداول: سنة/شهر/يوم ← "2026/12/20"
export function formatDateNum(iso) {
  const p = parse(iso);
  return p ? `${p.y}/${pad(p.m + 1)}/${pad(p.d)}` : '';
}
// نفس التاريخ داخل HTML باتجاه ثابت من اليسار لليمين حتى لا ينقلب ترتيبه في الصفحة العربية
export const dateNumHtml = (iso) => (formatDateNum(iso) ? `<span class="date-num" dir="ltr">${formatDateNum(iso)}</span>` : '');

// "الثلاثاء 15 كانون الأول 2026"
export function formatDateLong(iso) {
  const p = parse(iso);
  if (!p) return '';
  const day = DAYS[new Date(p.y, p.m, p.d).getDay()];
  return `${day} ${p.d} ${MONTHS[p.m]} ${p.y}`;
}

/**
 * تقويم مخصص: يختار المستخدم اليوم والشهر فقط، والسنة تأتي من السنة المالية في النافبار.
 * القيمة تُحفظ في input مخفي بصيغة YYYY-MM-DD.
 */
export function datePickerHtml(name) {
  return `
    <div class="date-field">
      <input type="hidden" name="${name}" />
      <button type="button" class="date-display">
        <span class="date-icon">${icon('calendar', 18)}</span>
        <span class="date-text"></span>
      </button>
      <div class="cal-pop" hidden></div>
    </div>`;
}

/**
 * options.freeYear: السنة غير مقيدة بالسنة المالية (مثل تاريخ كتاب وارد من سنة سابقة)
 * ويمكن تغييرها من داخل التقويم.
 */
export function attachDatePicker(field, onChange, { freeYear = false } = {}) {
  const hidden = field.querySelector('input[type=hidden]');
  const display = field.querySelector('.date-display');
  const pop = field.querySelector('.cal-pop');
  let viewMonth = 0;
  let viewYear = getFiscalYear();

  const year = () => (freeYear ? viewYear : getFiscalYear());

  function refresh() {
    field.querySelector('.date-text').textContent = formatDateLong(hidden.value) || 'اختر التاريخ';
  }

  function set(iso) {
    hidden.value = iso;
    refresh();
    onChange?.(iso);
  }

  function renderCalendar() {
    const y = year();
    const sel = parse(hidden.value);
    const now = new Date();
    const first = new Date(y, viewMonth, 1).getDay();
    const days = new Date(y, viewMonth + 1, 0).getDate();

    let cells = '';
    for (let i = 0; i < first; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const isSel = sel && sel.y === y && sel.m === viewMonth && sel.d === d;
      const isToday = now.getFullYear() === y && now.getMonth() === viewMonth && now.getDate() === d;
      cells += `<button type="button" class="cal-day ${isSel ? 'selected' : ''} ${isToday ? 'today' : ''}" data-day="${d}">${d}</button>`;
    }

    pop.innerHTML = `
      <div class="cal-head">
        <button type="button" class="cal-nav" data-nav="-1" ${viewMonth === 0 && !freeYear ? 'disabled' : ''} title="الشهر السابق">${icon('chevron', 18)}</button>
        <div class="cal-title"><strong>${MONTHS[viewMonth]}</strong>${
          freeYear
            ? `<span class="cal-year"><button type="button" class="cal-year-btn" data-year="-1" title="السنة السابقة">${icon('chevron', 14)}</button><small>${y}</small><button type="button" class="cal-year-btn next" data-year="1" title="السنة التالية">${icon('chevron', 14)}</button></span>`
            : `<small>السنة المالية ${y}</small>`
        }</div>
        <button type="button" class="cal-nav next" data-nav="1" ${viewMonth === 11 && !freeYear ? 'disabled' : ''} title="الشهر التالي">${icon('chevron', 18)}</button>
      </div>
      <div class="cal-months">
        ${MONTHS.map((m, i) => `<button type="button" class="cal-month ${i === viewMonth ? 'active' : ''}" data-month="${i}">${m}</button>`).join('')}
      </div>
      <div class="cal-week">${DAYS.map((d) => `<span>${d.replace(/^ال/, '')}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      ${now.getFullYear() === y ? '<button type="button" class="cal-today" data-today>اليوم</button>' : ''}`;
  }

  const open = () => {
    const sel = parse(hidden.value);
    if (freeYear) viewYear = sel ? sel.y : getFiscalYear();
    viewMonth = sel && sel.y === year() ? sel.m : year() === new Date().getFullYear() ? new Date().getMonth() : 0;
    renderCalendar();
    pop.hidden = false;
    field.classList.add('open');
  };
  const close = () => {
    pop.hidden = true;
    field.classList.remove('open');
  };

  display.addEventListener('click', () => {
    pop.hidden ? open() : close();
  });

  pop.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.nav) {
      const m = viewMonth + Number(t.dataset.nav);
      if (freeYear) {
        viewYear += Math.floor(m / 12);
        viewMonth = (m + 12) % 12;
      } else viewMonth = Math.min(11, Math.max(0, m));
    }
    if (t.dataset.year) viewYear += Number(t.dataset.year);
    if (t.dataset.month) viewMonth = Number(t.dataset.month);
    if (t.dataset.day) {
      set(toIso(year(), viewMonth, Number(t.dataset.day)));
      return close();
    }
    if (t.hasAttribute('data-today')) {
      const n = new Date();
      set(toIso(n.getFullYear(), n.getMonth(), n.getDate()));
      return close();
    }
    renderCalendar();
  });

  // يُغلق التقويم عند الضغط في أي مكان خارجه (بما فيه النافبار)
  const onDocClick = (e) => {
    if (!e.composedPath().includes(field)) close();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);

  return {
    refresh,
    set,
    destroy() {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    },
  };
}
