import { createHubPage } from './hub.js';

export const reportPages = [
  { path: '/reports/outgoing-financial', label: 'سجل الصادر تقارير البيانات المالية', hint: 'تقرير', icon: 'financial', tone: 'emerald' },
  { path: '/reports/outgoing-research', label: 'سجل الصادر تقارير البيانات المرحلية', hint: 'تقرير', icon: 'research', tone: 'sky' },
  { path: '/reports/outgoing-books', label: 'سجل الصادر كتب ومذكرات', hint: 'تقرير', icon: 'books', tone: 'amber' },
  { path: '/reports/incoming', label: 'سجل الوارد', hint: 'تقرير', icon: 'incoming', tone: 'violet' },
  { path: '/reports/activity', label: 'سجل مراقبة النشاط', hint: 'تقرير', icon: 'activity', tone: 'rose' },
  { path: '/reports/audit-years', label: 'سجل متابعة سنوات التدقيق', hint: 'تقرير', icon: 'audit', tone: 'violet' },
  { path: '/reports/main', label: 'الملف الدائم والجاري', hint: 'تقرير', icon: 'layers', tone: 'indigo' },
  { path: '/reports/attendance', label: 'تقرير سجل الحضور', hint: 'يومي · شهري · لكل موظف · سنوي', icon: 'attendance', tone: 'emerald' },
];

export default createHubPage({
  title: 'التقارير',
  description: 'اختر التقرير الذي تريد عرضه.',
  sectionTitle: 'التقارير المتاحة',
  tiles: reportPages.map((p) => ({ ...p, href: '#' + p.path })),
});
