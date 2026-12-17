// منطق القائمة المنسدلة لـ "سجل الصادر"
export function initNavbar() {
  const dropdowns = document.querySelectorAll('.dropdown');

  const closeAll = () => {
    dropdowns.forEach((d) => {
      d.classList.remove('open');
      d.querySelector('.dropdown-toggle').setAttribute('aria-expanded', 'false');
    });
  };

  dropdowns.forEach((dropdown) => {
    const toggle = dropdown.querySelector('.dropdown-toggle');

    toggle.addEventListener('click', () => {
      const willOpen = !dropdown.classList.contains('open');
      closeAll();
      dropdown.classList.toggle('open', willOpen);
      toggle.setAttribute('aria-expanded', String(willOpen));
    });

    // إغلاق القائمة بعد اختيار صفحة
    dropdown.querySelectorAll('.dropdown-link').forEach((link) => link.addEventListener('click', closeAll));
  });

  // إغلاق عند الضغط خارج القائمة أو زر Escape
  // الضغط خارج القائمة يغلقها (بدون stopPropagation حتى تُغلق القوائم الأخرى أيضاً)
  document.addEventListener('click', (e) => {
    if (!e.composedPath().some((el) => el.classList?.contains('dropdown'))) closeAll();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
}
