import { icon } from '../icons.js';

/**
 * نافذة تأكيد بتصميم التطبيق بدل confirm() الافتراضية.
 * تُرجع Promise: true عند التأكيد، false عند الإلغاء.
 */
const TONES = {
  primary: { chip: 'tone-indigo', btn: 'btn-primary' },
  danger: { chip: 'tone-rose', btn: 'btn-danger' },
  success: { chip: 'tone-emerald', btn: 'btn-success' },
  error: { chip: 'tone-rose', btn: 'btn-danger' },
};

// نافذة إشعار بزر واحد (نجاح الحفظ، خطأ، ...)
export function alertDialog({ title, message, tone = 'success', iconName, okText = 'حسناً' }) {
  return confirmDialog({
    title,
    message,
    tone,
    iconName: iconName || (tone === 'success' ? 'check' : 'x'),
    confirmText: okText,
    cancelText: null,
  });
}

export function confirmDialog({ title, message, confirmText = 'تأكيد', cancelText = 'إلغاء', tone = 'primary', iconName = 'edit' }) {
  const t = TONES[tone] || TONES.primary;
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <span class="modal-icon ${t.chip}">${icon(iconName, 26)}</span>
        <h3 id="modal-title"></h3>
        <p class="modal-text"></p>
        <div class="modal-actions">
          <button type="button" class="btn ${t.btn}" data-res="1"></button>
          ${cancelText ? '<button type="button" class="btn btn-ghost" data-res="0"></button>' : ''}
        </div>
      </div>`;
    // النصوص تُضاف كنص عادي (آمن)
    overlay.querySelector('#modal-title').textContent = title;
    overlay.querySelector('.modal-text').textContent = message;
    overlay.querySelector('[data-res="1"]').textContent = confirmText;
    if (cancelText) overlay.querySelector('[data-res="0"]').textContent = cancelText;

    const prevFocus = document.activeElement;
    const close = (result) => {
      document.removeEventListener('keydown', onKey, true);
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 180);
      prevFocus?.focus?.();
      resolve(result);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
    };

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) return close(false); // الضغط خارج النافذة = إلغاء
      const btn = e.target.closest('[data-res]');
      if (btn) close(btn.dataset.res === '1');
    });
    document.addEventListener('keydown', onKey, true);

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));
    overlay.querySelector('[data-res="1"]').focus();
  });
}

/**
 * نافذة كبيرة بمحتوى حر (مثل عرض تفاصيل سجل). تُرجع عنصر المحتوى ودالة الإغلاق.
 */
export function openPanel({ title, iconName = 'eye', tone = 'primary', bodyHtml, onClose }) {
  const t = TONES[tone] || TONES.primary;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal modal-wide" role="dialog" aria-modal="true">
      <div class="panel-head">
        <span class="modal-icon ${t.chip}">${icon(iconName, 22)}</span>
        <h3 class="panel-title"></h3>
        <button type="button" class="icon-btn panel-close" title="إغلاق">${icon('x', 20)}</button>
      </div>
      <div class="panel-body">${bodyHtml}</div>
    </div>`;
  overlay.querySelector('.panel-title').textContent = title;

  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.remove('show');
    setTimeout(() => overlay.remove(), 180);
    onClose?.();
  };
  const onKey = (e) => {
    // Esc يغلق النافذة فقط إذا لم تكن فوقها نافذة أخرى
    if (e.key === 'Escape' && document.querySelector('.modal-overlay:last-of-type') === overlay) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('.panel-close')) close();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('show'));
  return { body: overlay.querySelector('.panel-body'), close };
}
