import home from './pages/home.js';
import outgoingFinancial from './pages/outgoing-financial.js';
import outgoingResearch from './pages/outgoing-research.js';
import outgoingBooks from './pages/outgoing-books.js';
import incoming from './pages/incoming.js';
import attendance from './pages/attendance.js';
import attendanceEmployees from './pages/attendance-employees.js';
import attendanceDaily from './pages/attendance-daily.js';
import reports, { reportPages } from './pages/reports.js';
import outgoing from './pages/outgoing.js';
import backup from './pages/backup.js';
import { placeholderPage } from './pages/placeholder.js';
import reportOutgoingFinancial from './pages/report-outgoing-financial.js';
import reportOutgoingResearch from './pages/report-outgoing-research.js';
import reportOutgoingBooks from './pages/report-outgoing-books.js';
import reportIncoming from './pages/report-incoming.js';
import reportActivity from './pages/report-activity.js';
import reportAuditYears from './pages/report-audit-years.js';
import reportMain from './pages/report-main.js';
import reportAttendance from './pages/report-attendance.js';

// كل مسار يقابله صفحة. لإضافة صفحة جديدة: أنشئ ملفاً في pages/ وأضفه هنا.
const routes = {
  '/': home,
  '/outgoing': outgoing,
  '/outgoing/financial': outgoingFinancial,
  '/outgoing/research': outgoingResearch,
  '/outgoing/books': outgoingBooks,
  '/incoming': incoming,
  '/attendance': attendance,
  '/attendance/employees': attendanceEmployees,
  '/attendance/daily': attendanceDaily,
  '/reports': reports,
  '/backup': backup,
  // صفحات التقارير الست (مؤقتة حتى يُحدَّد محتواها)
  ...Object.fromEntries(
    reportPages.map((p) => [p.path, placeholderPage({ title: p.label, breadcrumb: 'التقارير', iconName: p.icon, tone: p.tone })])
  ),
  // التقارير الجاهزة (تحل محل الصفحات المؤقتة)
  '/reports/outgoing-financial': reportOutgoingFinancial,
  '/reports/outgoing-research': reportOutgoingResearch,
  '/reports/outgoing-books': reportOutgoingBooks,
  '/reports/incoming': reportIncoming,
  '/reports/activity': reportActivity,
  '/reports/audit-years': reportAuditYears,
  '/reports/main': reportMain,
  '/reports/attendance': reportAttendance,
};

function currentPath() {
  return location.hash.replace(/^#/, '') || '/';
}

function updateActiveLinks(path) {
  // الرابط يبقى مميزاً في صفحته وكل صفحاته الفرعية (مثل /outgoing/financial)
  document.querySelectorAll('.navbar .nav-link, .navbar .nav-tool').forEach((link) => {
    const href = link.getAttribute('href')?.replace(/^#/, '');
    link.classList.toggle('active', !!href && (path === href || path.startsWith(href + '/')));
  });
}

let currentPage = null;

function render() {
  currentPage?.unmount?.(); // تنظيف الصفحة السابقة (مثل الملفات غير المحفوظة)
  const path = currentPath();
  const page = routes[path];
  const app = document.getElementById('app');

  if (!page) {
    app.innerHTML = `<div class="card placeholder"><p>الصفحة غير موجودة.</p><p><a href="#/">العودة للرئيسية</a></p></div>`;
  } else {
    app.innerHTML = page.render();
    page.mount?.(app); // ربط الأحداث الخاصة بالصفحة
  }

  // إعادة تشغيل حركة الظهور عند كل تنقل
  app.style.animation = 'none';
  void app.offsetHeight;
  app.style.animation = '';

  currentPage = page;
  document.title = page ? `${page.title} | التوثيق` : 'التوثيق';
  updateActiveLinks(path);
}

// تنظيف الصفحة الحالية (يُستخدم قبل تحديث التطبيق كاملاً)
export async function teardownCurrentPage() {
  await currentPage?.unmount?.();
  currentPage = null;
}

export function startRouter() {
  window.addEventListener('hashchange', render);
  render();
}
