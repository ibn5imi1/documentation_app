import { icon } from '../icons.js';

// قالب مؤقت لأي صفحة لم يُبنَ محتواها بعد
export function placeholderPage({ title, breadcrumb = '', iconName = 'logo', tone = 'indigo' }) {
  return {
    title,
    render() {
      return `
        <section class="page-header">
          <span class="dd-icon tone-${tone}">${icon(iconName, 26)}</span>
          <div>
            ${breadcrumb ? `<p class="breadcrumb">${breadcrumb}</p>` : ''}
            <h1>${title}</h1>
          </div>
        </section>
        <div class="card empty-state">
          <span class="dd-icon tone-${tone}">${icon(iconName, 30)}</span>
          <h2>لا توجد بيانات بعد</h2>
          <p>هذه الصفحة قيد الإنشاء، وسيظهر محتواها هنا قريباً.</p>
        </div>
      `;
    },
  };
}
