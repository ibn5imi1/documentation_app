import { createOutgoingReport } from '../components/outgoing-report.js';
import { dateNumHtml, formatDateLong, formatDateNum } from '../components/date-picker.js';
import { esc } from '../utils.js';

const dash = '<span class="muted">—</span>';
const dateHtml = (v) => dateNumHtml(v) || dash; // في الجدول: سنة/شهر/يوم

// تقرير سجل الوارد: نفس فلتر التاريخ (حسب تاريخ الوارد) والبحث برقم الوارد
export default createOutgoingReport({
  collection: 'incoming',
  registerPath: '/incoming',
  title: 'سجل الوارد',
  registerTitle: 'سجل الوارد',
  iconName: 'incoming',
  tone: 'violet',
  numberLabel: 'رقم الوارد',
  categories: [
    { key: 'report', label: 'مرفقات الوارد', icon: 'incoming' },
    { key: 'other', label: 'مرفقات أخرى', icon: 'paperclip' },
  ],
  columns: [
    { label: 'رقم الكتاب', html: (r) => esc(r.bookNumber) || dash, text: (r) => r.bookNumber, cls: 'cell-wrap-sm', w: 14 },
    { label: 'تاريخ الكتاب', html: (r) => dateHtml(r.bookDate), text: (r) => formatDateNum(r.bookDate), w: 13 },
    { label: 'اسم الجهة', html: (r) => esc(r.entity) || dash, text: (r) => r.entity, cls: 'cell-wrap-sm', w: 30 },
    { label: 'الموضوع', html: (r) => esc(r.subject) || dash, text: (r) => r.subject, cls: 'cell-long-sm', w: 50 },
    { label: 'رقم الوارد', html: (r) => `<span class="pill">${esc(r.number)}</span>`, text: (r) => r.number, sort: true, w: 12 },
    { label: 'تاريخ الوارد', html: (r) => dateHtml(r.date), text: (r) => formatDateNum(r.date), w: 13 },
  ],
  viewFields: [
    { label: 'رقم الكتاب', html: (r) => esc(r.bookNumber) },
    { label: 'تاريخ الكتاب', html: (r) => esc(formatDateLong(r.bookDate)) },
    { label: 'رقم الوارد', html: (r) => `<span class="pill">${esc(r.number)}</span>` },
    { label: 'تاريخ الوارد', html: (r) => esc(formatDateLong(r.date)) },
    { label: 'اسم الجهة', html: (r) => esc(r.entity), cls: 'wide' },
    { label: 'الموضوع', html: (r) => esc(r.subject), cls: 'full pre' },
  ],
  extraFields: [{ name: 'notes', label: 'ملاحظات', type: 'textarea' }],
});
