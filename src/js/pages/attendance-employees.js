import { icon } from '../icons.js';
import { alertDialog, confirmDialog } from '../components/modal.js';
import { avatarHtml, hydrateAvatars } from '../components/avatar.js';
import { errMsg, esc } from '../utils.js';
import { bindTableTools, tableToolsHtml } from '../print/table-tools.js';

/**
 * إضافة الموظفين: الاسم والمنصب وصورة اختيارية، مع جدول الموظفين المضافين.
 */
let employees = [];
let form = null; // { id, name, position, photo, newPhoto } newPhoto = صورة اختيرت ولم تُحفظ بعد
let root = null;

const emptyForm = () => ({ id: null, name: '', position: '', photo: null, newPhoto: null });
const notify = (message, tone = 'success') => alertDialog({ title: tone === 'success' ? 'تمت العملية بنجاح' : 'تنبيه', message, tone });

function render() {
  return `
    <section class="page-header">
      <span class="dd-icon tone-sky">${icon('users', 26)}</span>
      <div>
        <p class="breadcrumb">سجل الحضور</p>
        <h1>إضافة الموظفين</h1>
      </div>
    </section>

    <form class="card form-card" id="emp-form" novalidate>
      <div class="form-head">
        <h2 id="form-title">إضافة موظف جديد</h2>
        <button type="button" class="btn btn-ghost" id="btn-new" hidden>${icon('plus', 18)} موظف جديد</button>
      </div>

      <div class="emp-form">
        <div class="photo-pick">
          <div id="photo-preview"></div>
          <div class="photo-actions">
            <button type="button" class="btn btn-soft" id="btn-photo">${icon('camera', 18)} <span id="photo-label">إضافة صورة</span></button>
            <button type="button" class="btn btn-ghost danger-text" id="btn-photo-remove" hidden>${icon('trash', 16)} إزالة الصورة</button>
          </div>
        </div>
        <div class="form-grid emp-fields">
          <label class="field field-wide">
            <span>اسم الموظف</span>
            <input name="name" type="text" autocomplete="off" />
          </label>
          <label class="field field-wide">
            <span>المنصب</span>
            <input name="position" type="text" autocomplete="off" />
          </label>
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn btn-primary">${icon('save', 18)} <span id="save-label">حفظ</span></button>
      </div>
    </form>

    <section class="card table-card">
      <div class="form-head"><h2>الموظفون <span class="count" id="emp-count"></span></h2>${tableToolsHtml()}</div>
      <div id="emp-list"></div>
    </section>
  `;
}

// الصورة المعروضة في النموذج: الجديدة إن وُجدت، وإلا المحفوظة
const shownPhoto = () => (form.newPhoto ? form.newPhoto.stored : form.photo);

function renderPhoto() {
  const box = root.querySelector('#photo-preview');
  box.innerHTML = avatarHtml({ photo: shownPhoto() }, 120);
  hydrateAvatars(box);
  root.querySelector('#photo-label').textContent = shownPhoto() ? 'تغيير الصورة' : 'إضافة صورة';
  root.querySelector('#btn-photo-remove').hidden = !shownPhoto();
}

function renderList() {
  const box = root.querySelector('#emp-list');
  root.querySelector('#emp-count').textContent = employees.length ? `(${employees.length})` : '';
  if (!employees.length) {
    box.innerHTML = '<p class="file-empty">لا يوجد موظفون بعد. أضف أول موظف من النموذج أعلاه.</p>';
    return;
  }
  box.innerHTML = `
    <div class="table-scroll">
    <table class="table att-table">
      <thead><tr><th>ت</th><th>الصورة</th><th>اسم الموظف</th><th>المنصب</th><th>إجراءات</th></tr></thead>
      <tbody>
        ${employees
          .map(
            (e, i) => `
          <tr data-id="${e.id}" class="${form.id === e.id ? 'is-editing' : ''}">
            <td>${i + 1}</td>
            <td>${avatarHtml(e, 44)}</td>
            <td class="cell-wrap"><strong>${esc(e.name)}</strong></td>
            <td class="cell-wrap">${esc(e.position) || '<span class="muted">—</span>'}</td>
            <td class="row-actions">
              <button type="button" class="icon-btn" data-act="edit" title="تعديل">${icon('edit', 18)}</button>
              <button type="button" class="icon-btn danger" data-act="delete" title="حذف">${icon('trash', 18)}</button>
            </td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
    </div>`;
  hydrateAvatars(box);
}

function fillForm() {
  const f = root.querySelector('#emp-form');
  f.name.value = form.name;
  f.position.value = form.position;
  root.querySelector('#form-title').textContent = form.id ? `تعديل بيانات ${form.name}` : 'إضافة موظف جديد';
  root.querySelector('#save-label').textContent = form.id ? 'حفظ التعديلات' : 'حفظ';
  root.querySelector('#btn-new').hidden = !form.id;
  renderPhoto();
  renderList();
}

// صورة اختيرت ولم تُحفظ: تُحذف عند الإلغاء أو مغادرة الصفحة
async function discardNewPhoto() {
  if (form?.newPhoto) await window.api.files.remove(form.newPhoto.stored).catch(() => {});
  if (form) form.newPhoto = null;
}

async function loadForm(next) {
  await discardNewPhoto();
  form = next;
  fillForm();
}

async function pickPhoto() {
  try {
    const [file] = await window.api.files.add({ multiple: false, images: true });
    if (!file) return;
    if (!['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(file.ext)) {
      await window.api.files.remove(file.stored);
      return notify('يرجى اختيار صورة (JPG أو PNG أو WEBP).', 'error');
    }
    await discardNewPhoto();
    form.newPhoto = file;
    renderPhoto();
  } catch (err) {
    notify('تعذر إضافة الصورة: ' + errMsg(err), 'error');
  }
}

async function removePhoto() {
  await discardNewPhoto();
  form.photo = null; // تُحذف الصورة القديمة من القرص بعد الحفظ
  renderPhoto();
}

async function onSubmit(e) {
  e.preventDefault();
  const f = e.target;
  const name = f.name.value.trim();
  if (!name) return notify('يرجى إدخال اسم الموظف.', 'error');

  let saved;
  try {
    saved = await window.api.employees.save({
      ...(form.id ? { id: form.id } : {}),
      name,
      position: f.position.value.trim(),
      photo: form.newPhoto ? form.newPhoto.stored : form.photo,
    });
  } catch (err) {
    return notify(errMsg(err), 'error');
  }

  const i = employees.findIndex((x) => x.id === saved.id);
  if (i >= 0) employees[i] = saved;
  else employees.push(saved);

  const wasEdit = !!form.id;
  form = emptyForm(); // الصورة الجديدة أصبحت محفوظة فلا نحذفها
  fillForm();
  notify(wasEdit ? `تم حفظ تعديلات الموظف ${saved.name}.` : `تمت إضافة الموظف ${saved.name}.`);
}

function formDirty() {
  if (form.newPhoto) return true;
  if (form.id) {
    const emp = employees.find((x) => x.id === form.id);
    return form.name !== emp?.name || form.position !== emp?.position || form.photo !== emp?.photo;
  }
  return !!(form.name || form.position);
}

async function onListAction(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const emp = employees.find((x) => x.id === btn.closest('tr').dataset.id);

  if (btn.dataset.act === 'edit') {
    const ok = await confirmDialog({
      title: 'تعديل بيانات الموظف',
      message: `هل تريد فتح بيانات ${emp.name} للتعديل؟` + (formDirty() ? ' سيتم تجاهل ما كتبته في النموذج الحالي ولم تحفظه.' : ''),
      confirmText: 'تعديل',
      iconName: 'edit',
    });
    if (!ok) return;
    await loadForm({ ...emp, newPhoto: null });
    root.querySelector('#emp-form').scrollIntoView({ behavior: 'smooth' });
  }

  if (btn.dataset.act === 'delete') {
    const ok = await confirmDialog({
      title: 'حذف الموظف',
      message: `هل تريد حذف الموظف ${emp.name}؟ سيتم حذف صورته وكل سجلات حضوره. لا يمكن التراجع عن هذا.`,
      confirmText: 'حذف',
      tone: 'danger',
      iconName: 'trash',
    });
    if (!ok) return;
    try {
      await window.api.employees.remove(emp.id);
    } catch (err) {
      return notify(errMsg(err), 'error');
    }
    employees = employees.filter((x) => x !== emp);
    if (form.id === emp.id) await loadForm(emptyForm());
    else renderList();
    notify(`تم حذف الموظف ${emp.name}.`);
  }
}

export default {
  title: 'إضافة الموظفين',
  render,
  async mount(el) {
    root = el;
    if (!window.api) return;
    employees = await window.api.employees.list();
    form = emptyForm();
    fillForm();

    const f = el.querySelector('#emp-form');
    f.addEventListener('input', () => {
      form.name = f.name.value;
      form.position = f.position.value;
    });
    f.addEventListener('submit', onSubmit);
    el.querySelector('#btn-new').addEventListener('click', () => loadForm(emptyForm()));
    el.querySelector('#btn-photo').addEventListener('click', pickPhoto);
    el.querySelector('#btn-photo-remove').addEventListener('click', removePhoto);
    el.querySelector('#emp-list').addEventListener('click', onListAction);
    bindTableTools(el.querySelector('.table-card'), () => ({
      title: 'قائمة الموظفين',
      notes: [`عدد الموظفين: ${employees.length}`],
      head: ['ت', 'اسم الموظف', 'المنصب'],
      widths: [6, 34, 30],
      rows: employees.map((e, i) => [i + 1, e.name, e.position]),
    }));
  },
  unmount() {
    return discardNewPhoto();
  },
};
