import { createOutgoingRegister } from '../components/outgoing-register.js';

// سجل الوارد: نفس نموذج سجلات الصادر مع حقول الكتاب الوارد.
// رقم الوارد تسلسلي لكل سنة مالية (1، 2، 3...) وتاريخ الوارد يحدد السنة.
export default createOutgoingRegister({
  collection: 'incoming',
  title: 'سجل الوارد',
  breadcrumb: 'سجل الوارد',
  iconName: 'incoming',
  tone: 'violet',
  numberLabel: 'رقم الوارد',
  dateLabel: 'تاريخ الوارد',
  entityLabel: 'الجهة',
  leadFields: [
    { name: 'bookNumber', label: 'رقم الكتاب' },
    { name: 'bookDate', label: 'تاريخ الكتاب', type: 'date' },
  ],
  extraFields: [{ name: 'notes', label: 'ملاحظات', type: 'textarea' }],
  categories: [
    { key: 'report', label: 'مرفقات الوارد', icon: 'incoming' },
    { key: 'other', label: 'مرفقات أخرى', icon: 'paperclip' },
  ],
});
