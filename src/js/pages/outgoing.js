import { createHubPage } from './hub.js';

export default createHubPage({
  title: 'سجل الصادر',
  description: 'اختر نوع السجل الصادر لإضافة السجلات ومتابعتها.',
  sectionTitle: 'أقسام سجل الصادر',
  tiles: [
    { href: '#/outgoing/financial', label: 'تقارير بيانات مالية', hint: 'ترقيم ت ب', icon: 'financial', tone: 'emerald' },
    { href: '#/outgoing/research', label: 'تقارير بيانات مرحلية', hint: 'ترقيم ت م', icon: 'research', tone: 'sky' },
    { href: '#/outgoing/books', label: 'كتب ومذكرات', hint: 'ترقيم ك', icon: 'books', tone: 'amber' },
  ],
});
