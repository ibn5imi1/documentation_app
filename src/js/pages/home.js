import { icon } from '../icons.js';

const tiles = [
  { href: '#/outgoing/financial', label: 'تقارير بيانات مالية', hint: 'سجل الصادر', icon: 'financial', tone: 'emerald' },
  { href: '#/outgoing/research', label: 'تقارير بيانات مرحلية', hint: 'سجل الصادر', icon: 'research', tone: 'sky' },
  { href: '#/outgoing/books', label: 'كتب ومذكرات', hint: 'سجل الصادر', icon: 'books', tone: 'amber' },
  { href: '#/incoming', label: 'سجل الوارد', hint: 'المراسلات الواردة', icon: 'incoming', tone: 'violet' },
  { href: '#/attendance', label: 'سجل الحضور', hint: 'متابعة الحضور والانصراف', icon: 'attendance', tone: 'rose' },
  { href: '#/reports', label: 'التقارير', hint: 'ملخصات وإحصائيات', icon: 'reports', tone: 'indigo' },
];

export default {
  title: 'الرئيسية',
  render() {
    return `
      <section class="hero">
        <h1>مرحباً بك في التوثيق</h1>
        <p>نظّم الصادر والوارد، وتابع الحضور، واستخرج التقارير من مكان واحد.</p>
      </section>
      <h2 class="section-title">الوصول السريع</h2>
      <div class="home-grid">
        ${tiles
          .map(
            (t) => `
          <a class="home-tile" href="${t.href}">
            <span class="dd-icon tone-${t.tone}">${icon(t.icon, 24)}</span>
            <span><strong>${t.label}</strong><small>${t.hint}</small></span>
            <span class="go">${icon('arrow', 18)}</span>
          </a>`
          )
          .join('')}
      </div>
    `;
  },
};
