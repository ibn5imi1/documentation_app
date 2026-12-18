import { icon } from './icons.js';
import { alertDialog, confirmDialog } from './components/modal.js';
import { teardownCurrentPage } from './router.js';
import { addFiscalYear, getFiscalYear, getFiscalYears, isValidYear, setFiscalYear } from './fiscal-year.js';

const toLatin = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

// قائمة السنة المالية في النافبار: اختيار من القائمة، أو كتابة سنة جديدة وإضافتها
export function initFiscalYearPicker(root) {
  root.innerHTML = `
    <button type="button" class="fy-toggle" aria-haspopup="listbox" aria-expanded="false">
      ${icon('calendar', 18)}
      <span class="fy-label">السنة المالية</span>
      <strong class="fy-value"></strong>
      <span class="caret">${icon('chevron', 16)}</span>
    </button>
    <div class="fy-panel">
      <label class="fy-search">
        <span>اكتب سنة للبحث أو الإضافة</span>
        <input type="text" inputmode="numeric" maxlength="4" dir="ltr" autocomplete="off" />
      </label>
      <ul class="fy-list" role="listbox"></ul>
    </div>`;

  const toggle = root.querySelector('.fy-toggle');
  const input = root.querySelector('input');
  const list = root.querySelector('.fy-list');

  const refreshValue = () => (root.querySelector('.fy-value').textContent = getFiscalYear());

  function renderList() {
    const q = input.value;
    const years = getFiscalYears().filter((y) => String(y).includes(q));
    const typed = Number(q);
    const canAdd = q.length === 4 && isValidYear(typed) && !getFiscalYears().includes(typed);

    list.innerHTML =
      (canAdd ? `<li class="fy-item fy-add" data-year="${typed}">${icon('plus', 16)} إضافة السنة ${typed}</li>` : '') +
      years
        .map((y) => `<li class="fy-item ${y === getFiscalYear() ? 'selected' : ''}" data-year="${y}" role="option">${y}${y === getFiscalYear() ? icon('check', 16) : ''}</li>`)
        .join('') +
      (!years.length && !canAdd ? `<li class="fy-empty">${q.length === 4 ? 'سنة غير صالحة' : 'أكمل كتابة السنة (4 أرقام)'}</li>` : '');
  }

  const open = () => {
    root.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    input.value = '';
    renderList();
    setTimeout(() => input.focus(), 0);
  };
  const close = () => {
    root.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  // تغيير السنة: تأكيد ← حفظ ← تحديث التطبيق كاملاً ← رسالة نجاح بعد التحديث
  const choose = async (y) => {
    close();
    addFiscalYear(y);
    if (y === getFiscalYear()) return;
    const ok = await confirmDialog({
      title: 'تغيير السنة المالية',
      message: `سيتم التحويل إلى السنة المالية ${y} وتحديث التطبيق.\nأي بيانات لم تحفظها في النموذج الحالي ستضيع.`,
      confirmText: 'تغيير وتحديث',
      iconName: 'calendar',
    });
    if (!ok) return;
    setFiscalYear(y);
    sessionStorage.setItem('fiscalYearChanged', String(y));
    await teardownCurrentPage(); // حذف الملفات المرفقة غير المحفوظة قبل التحديث
    location.reload();
  };

  toggle.addEventListener('click', (e) => {
    root.classList.contains('open') ? close() : open();
  });
  root.querySelector('.fy-panel').addEventListener('click', (e) => {
    const item = e.target.closest('[data-year]');
    if (item) choose(Number(item.dataset.year));
  });
  input.addEventListener('input', () => {
    input.value = toLatin(input.value).replace(/\D/g, '');
    renderList();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = list.querySelector('[data-year]');
      if (first) choose(Number(first.dataset.year));
    }
    if (e.key === 'Escape') close();
  });
  document.addEventListener('click', (e) => {
    if (!e.composedPath().includes(root)) close();
  });

  // بعد التحديث: رسالة في منتصف الشاشة تؤكد تغيير السنة
  const changed = sessionStorage.getItem('fiscalYearChanged');
  if (changed) {
    sessionStorage.removeItem('fiscalYearChanged');
    alertDialog({ title: 'تم تغيير السنة المالية', message: `أنت الآن تعمل على السنة المالية ${changed}.` });
  }

  refreshValue();

  // إضافة السنوات الموجودة في قاعدة البيانات (مثلاً بعد استيراد نسخة احتياطية)
  window.api?.records?.years?.().then((ys) => ys.forEach((y) => addFiscalYear(y)));
}
