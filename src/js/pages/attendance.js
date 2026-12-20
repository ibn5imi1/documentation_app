import { createHubPage } from './hub.js';

// سجل الحضور: صفحتان، الموظفون ثم الحضور اليومي
export default createHubPage({
  title: 'سجل الحضور',
  description: 'أضف الموظفين أولاً، ثم سجّل حضورهم لكل يوم.',
  sectionTitle: 'أقسام سجل الحضور',
  tiles: [
    { href: '#/attendance/employees', label: 'إضافة الموظفين', hint: 'الاسم والمنصب والصورة', icon: 'users', tone: 'sky' },
    { href: '#/attendance/daily', label: 'الحضور', hint: 'تسجيل الحضور حسب التاريخ', icon: 'attendance', tone: 'rose' },
  ],
});
