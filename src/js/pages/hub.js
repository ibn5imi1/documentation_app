import { icon } from '../icons.js';

/**
 * صفحة بطاقات مثل الرئيسية: بانر بعنوان ووصف، ثم بطاقة لكل صفحة فرعية.
 * تُستخدم لصفحتي سجل الصادر والتقارير.
 */
export function createHubPage({ title, heading, description, sectionTitle = 'الصفحات', tiles }) {
  return {
    title,
    render() {
      return `
        <section class="hero">
          <h1>${heading || title}</h1>
          <p>${description}</p>
        </section>
        <h2 class="section-title">${sectionTitle}</h2>
        <div class="home-grid">
          ${tiles
            .map(
              (t) => `
            <a class="home-tile" href="${t.href}">
              <span class="dd-icon tone-${t.tone}">${icon(t.icon, 24)}</span>
              <span><strong>${t.label}</strong><small>${t.hint}</small></span>
              <span class="go">${icon('arrow', 18)}</span>
            </a>`
            )
            .join('')}
        </div>
      `;
    },
  };
}
