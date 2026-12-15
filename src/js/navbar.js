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

    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !dropdown.classList.contains('open');
      closeAll();
      dropdown.classList.toggle('open', willOpen);
      toggle.setAttribute('aria-expanded', String(willOpen));
    });

    // إغلاق القائمة بعد اختيار صفحة
    dropdown.querySelectorAll('.dropdown-link').forEach((link) => link.addEventListener('click', closeAll));
  });

  // إغلاق عند الضغط خارج القائمة أو زر Escape
  document.addEventListener('click', closeAll);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
}
