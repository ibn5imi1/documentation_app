import home from './pages/home.js';
import outgoingFinancial from './pages/outgoing-financial.js';
import outgoingResearch from './pages/outgoing-research.js';
import outgoingBooks from './pages/outgoing-books.js';
import incoming from './pages/incoming.js';
import attendance from './pages/attendance.js';
import reports from './pages/reports.js';

// كل مسار يقابله صفحة. لإضافة صفحة جديدة: أنشئ ملفاً في pages/ وأضفه هنا.
const routes = {
  '/': home,
  '/outgoing/financial': outgoingFinancial,
  '/outgoing/research': outgoingResearch,
  '/outgoing/books': outgoingBooks,
  '/incoming': incoming,
  '/attendance': attendance,
  '/reports': reports,
};

function currentPath() {
  return location.hash.replace(/^#/, '') || '/';
}

function updateActiveLinks(path) {
  document.querySelectorAll('.nav-link, .dropdown-link').forEach((el) => el.classList.remove('active'));

  document.querySelectorAll(`a[href="#${path}"]`).forEach((link) => {
    if (link.closest('.navbar')) link.classList.add('active');
  });

  // تمييز "سجل الصادر" عند فتح أي صفحة فرعية تابعة له
  if (path.startsWith('/outgoing/')) {
    document.querySelector('[data-section="outgoing"] .dropdown-toggle')?.classList.add('active');
  }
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

export function startRouter() {
  window.addEventListener('hashchange', render);
  render();
}
