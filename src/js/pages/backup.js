import { icon } from '../icons.js';
import { alertDialog, confirmDialog } from '../components/modal.js';
import { errMsg } from '../utils.js';

const actions = [
  {
    key: 'export',
    title: 'حفظ نسخة احتياطية',
    text: 'ينشئ مجلداً في المكان الذي تختاره، فيه كل السجلات وكل المرفقات.',
    icon: 'download',
    tone: 'emerald',
    btn: 'btn-success',
  },
  {
    key: 'merge',
    title: 'إضافة بيانات من نسخة',
    text: 'يضيف سجلات النسخة إلى بياناتك الحالية دون حذف شيء. السجلات الموجودة أو المكررة الرقم تُتخطى.',
    icon: 'merge',
    tone: 'sky',
    btn: 'btn-primary',
  },
  {
    key: 'replace',
    title: 'استبدال البيانات بنسخة',
    text: 'يحذف كل البيانات الحالية ويضع بيانات النسخة مكانها. تُحفظ نسخة تلقائية من بياناتك الحالية قبل الاستبدال.',
    icon: 'replace',
    tone: 'rose',
    btn: 'btn-danger',
  },
];

// بعد الاستيراد: تحديث التطبيق ثم رسالة النتيجة
function reloadWithMessage(message) {
  sessionStorage.setItem('afterImportMessage', message);
  location.reload();
}

export function showPendingImportMessage() {
  const msg = sessionStorage.getItem('afterImportMessage');
  if (!msg) return;
  sessionStorage.removeItem('afterImportMessage');
  alertDialog({ title: 'تم الاستيراد بنجاح', message: msg });
}

export default {
  title: 'النسخ الاحتياطي',
  render() {
    return `
      <section class="page-header">
        <span class="dd-icon tone-indigo">${icon('database', 26)}</span>
        <div><h1>النسخ الاحتياطي</h1></div>
      </section>
      <div class="backup-grid">
        ${actions
          .map(
            (a) => `
          <div class="card backup-card">
            <span class="dd-icon tone-${a.tone}">${icon(a.icon, 26)}</span>
            <h2>${a.title}</h2>
            <p>${a.text}</p>
            <button type="button" class="btn ${a.btn}" data-action="${a.key}">${a.title}</button>
          </div>`
          )
          .join('')}
      </div>
      <div class="loader" id="backup-loader" hidden><span class="spinner"></span><span id="backup-loader-text"></span></div>
    `;
  },
  mount(el) {
    const loader = el.querySelector('#backup-loader');
    const busy = (text) => {
      el.querySelector('#backup-loader-text').textContent = text;
      loader.hidden = !text;
    };

    el.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn || !window.api) return;
      const action = btn.dataset.action;

      try {
        if (action === 'export') {
          busy('جارٍ حفظ النسخة الاحتياطية...');
          const res = await window.api.backup.export();
          busy('');
          if (res) alertDialog({ title: 'تم حفظ النسخة الاحتياطية', message: `تم الحفظ في:\n${res.folder}` });
          return;
        }

        if (action === 'replace') {
          const ok = await confirmDialog({
            title: 'استبدال كل البيانات',
            message: 'سيتم حذف كل السجلات والمرفقات الحالية ووضع بيانات النسخة مكانها.\nستُحفظ نسخة تلقائية من بياناتك الحالية قبل ذلك.',
            confirmText: 'متابعة',
            tone: 'danger',
            iconName: 'replace',
          });
          if (!ok) return;
        }

        busy('جارٍ استيراد البيانات...');
        const res = await window.api.backup.import(action);
        busy('');
        if (!res) return;
        let msg = `تمت إضافة ${res.added} سجل.`;
        if (res.skipped) msg += `\nتم تخطي ${res.skipped} سجل موجود مسبقاً.`;
        if (res.safety) msg += `\nنسخة بياناتك السابقة محفوظة في:\n${res.safety}`;
        reloadWithMessage(msg);
      } catch (err) {
        busy('');
        alertDialog({ title: 'تعذر إتمام العملية', message: errMsg(err), tone: 'error' });
      }
    });
  },
};
