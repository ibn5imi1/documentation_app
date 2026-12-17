// الحقول الإضافية المشتركة بين تقارير البيانات المالية والمرحلية
// format: 'money'  رقم مع فواصل الآلاف أثناء الكتابة
// format: 'integer' أرقام صحيحة فقط
export const financialFields = [
  { name: 'feeByData', label: 'الأجر بموجب البيانات', format: 'money' },
  { name: 'price', label: 'السعر', format: 'money' },
  { name: 'auditYear', label: 'سنة التدقيق', format: 'integer', maxLength: 4 },
  { name: 'yearsCount', label: 'عدد السنوات', format: 'integer', maxLength: 3 },
  { name: 'notes', label: 'ملاحظات', type: 'textarea' },
];
