// الحقول الإضافية المشتركة بين تقارير البيانات المالية والبحثية
export const financialFields = [
  { name: 'feeByData', label: 'الأجر بموجب البيانات', type: 'number', attrs: 'min="0" step="any"' },
  { name: 'price', label: 'السعر', type: 'number', attrs: 'min="0" step="any"' },
  { name: 'auditYear', label: 'سنة التدقيق', type: 'number', attrs: 'min="1900" max="2100" step="1"' },
  { name: 'yearsCount', label: 'عدد السنوات', type: 'number', attrs: 'min="0" step="1"' },
  { name: 'notes', label: 'ملاحظات', type: 'textarea' },
];
