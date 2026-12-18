// دوال مساعدة مشتركة

// حماية النصوص التي يكتبها المستخدم قبل وضعها في الصفحة
export const esc = (v = '') =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// 1234567.5 ← "1,234,567.5"
export function formatMoney(v) {
  const s = String(v ?? '').replace(/,/g, '');
  if (!s) return '';
  const [int, dec] = s.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

// طلب فتح سجل للتعديل في صفحة السجل (يُستخدم من صفحات التقارير)
const EDIT_KEY = (collection) => `pendingEdit:${collection}`;
export function requestEdit(collection, id) {
  sessionStorage.setItem(EDIT_KEY(collection), id);
}
export function takePendingEdit(collection) {
  const id = sessionStorage.getItem(EDIT_KEY(collection));
  sessionStorage.removeItem(EDIT_KEY(collection));
  return id;
}

// رسالة الخطأ القادمة من Electron بدون المقدمة التقنية
export const errMsg = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
