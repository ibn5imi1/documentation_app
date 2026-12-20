// أنواع المرفقات: كل مرفق يتبع نوعاً واحداً
export const ATTACHMENT_CATEGORIES = [
  { key: 'report', label: 'مرفقات التقرير', icon: 'books' },
  { key: 'other', label: 'مرفقات أخرى', icon: 'paperclip' },
];

// المرفقات القديمة (قبل التقسيم) تُعتبر من مرفقات التقرير
export const categoryOf = (f) => (f.category === 'other' ? 'other' : 'report');

// أحرف لا يُسمح بها في أسماء الملفات
export const cleanFileName = (v) => String(v).replace(/[\\/:*?"<>|]/g, '');
