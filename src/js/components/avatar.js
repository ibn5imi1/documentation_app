import { icon } from '../icons.js';
import { esc } from '../utils.js';

// صور الموظفين تُقرأ من مجلد المرفقات مرة واحدة ثم تُحفظ في الذاكرة
const cache = new Map();

export function photoUrl(stored) {
  if (!stored) return Promise.resolve(null);
  if (!cache.has(stored)) cache.set(stored, window.api.files.image(stored).catch(() => null));
  return cache.get(stored);
}

/** صورة دائرية: الصورة إن وُجدت، وإلا أيقونة شخص */
export function avatarHtml(emp, size = 44) {
  return `<span class="avatar" style="--size:${size}px" data-photo="${esc(emp?.photo || '')}">${icon('user', Math.round(size * 0.5))}</span>`;
}

/** تحميل الصور الحقيقية داخل كل .avatar[data-photo] */
export function hydrateAvatars(root) {
  root.querySelectorAll('.avatar[data-photo]').forEach(async (el) => {
    const url = await photoUrl(el.dataset.photo);
    if (url && el.isConnected) el.innerHTML = `<img src="${url}" alt="" />`;
  });
}
