import { fileIcon, fileType } from './file-icons.js';
import { esc } from './utils.js';

// أنواع الملفات: كل ملف يتبع نوعاً واحداً (نفسها في كل الصفحات)
export const ATTACHMENT_CATEGORIES = [
  { key: 'report', label: 'ملف التقرير', icon: 'books' },
  { key: 'creditor', label: 'الملف الدائم', icon: 'financial' },
  { key: 'current', label: 'الملف الجاري', icon: 'layers' },
];

// الملفات القديمة (بدون نوع أو بنوع لم يعد موجوداً) تُعتبر من ملف التقرير
const KEYS = new Set(ATTACHMENT_CATEGORIES.map((c) => c.key));
export const categoryOf = (f) => (KEYS.has(f.category) ? f.category : 'report');

// أحرف لا يُسمح بها في أسماء الملفات
export const cleanFileName = (v) => String(v).replace(/[\\/:*?"<>|]/g, '');

const fullName = (f) => (f.ext ? `${f.name}.${f.ext}` : f.name);
const filesOf = (r, key) => (r.attachments || []).filter((f) => categoryOf(f) === key);

/** أيقونات ملفات نوع معيّن داخل خلية جدول (الضغط على الأيقونة يفتح الملف) */
export function fileChipsHtml(files) {
  if (!files.length) return '<span class="muted">—</span>';
  return `<div class="file-chips">${files
    .map(
      (f) => `<button type="button" class="file-chip" data-open-file="${esc(f.stored)}" title="${esc(fullName(f))} — ${fileType(f.ext).kind}">${fileIcon(f.ext, 28)}</button>`
    )
    .join('')}</div>`;
}

/** ثلاثة أعمدة للجداول: ملف التقرير، الملف الدائم، الملف الجاري */
export const fileColumns = () =>
  ATTACHMENT_CATEGORIES.map((c) => ({
    label: c.label,
    html: (r) => fileChipsHtml(filesOf(r, c.key)),
    text: (r) => filesOf(r, c.key).map(fullName).join('، '),
    cls: 'cell-files',
    w: 22,
  }));

/** فتح الملف عند الضغط على أيقونته في أي جدول */
export async function onFileChipClick(e) {
  const chip = e.target.closest('[data-open-file]');
  if (!chip) return false;
  try {
    await window.api.files.open(chip.dataset.openFile);
  } catch (err) {
    const { alertDialog } = await import('./components/modal.js');
    alertDialog({ title: 'تنبيه', message: 'تعذر فتح الملف: ' + (err?.message || err), tone: 'error' });
  }
  return true;
}
