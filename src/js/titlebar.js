// شريط العنوان المخصص: أزرار التصغير والتكبير والإغلاق
export function initTitlebar() {
  const bar = document.getElementById('titlebar');
  const win = window.api?.win;
  if (!bar) return;

  // على الماك نستخدم أزرار النظام (الدوائر الملونة) ونخفي أزرارنا
  if (window.appInfo?.platform === 'darwin') bar.classList.add('is-mac');
  if (!win) return bar.classList.add('no-controls');

  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-win]');
    if (!btn) return;
    if (btn.dataset.win === 'minimize') win.minimize();
    if (btn.dataset.win === 'maximize') win.toggleMaximize();
    if (btn.dataset.win === 'close') win.close();
  });

  const setMax = (isMax) => {
    bar.classList.toggle('is-max', isMax);
    bar.querySelector('[data-win="maximize"]').title = isMax ? 'استعادة' : 'تكبير';
  };
  win.isMaximized().then(setMax);
  win.onMaximizeChange(setMax);
}
