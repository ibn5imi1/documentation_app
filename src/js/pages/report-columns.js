// أعمدة مشتركة لتقارير البيانات المالية (مراقبة النشاط، الملف الدائن والجاري، سنوات التدقيق)
import { dateNumHtml, formatDateNum } from '../components/date-picker.js';
import { esc, formatMoney } from '../utils.js';

const dash = '<span class="muted">—</span>';
const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

/** عدد النقاط المستهلكة = الأجر بموجب البيانات ÷ السعر */
export function pointsOf(r) {
  const fee = num(r.feeByData);
  const price = num(r.price);
  if (fee === null || !price) return null;
  return Math.round((fee / price) * 100) / 100;
}

export const col = {
  entity: { label: 'اسم الجهة', html: (r) => esc(r.entity) || dash, text: (r) => r.entity, cls: 'cell-wrap-sm', w: 30 },
  number: { label: 'رقم التقرير', html: (r) => `<span class="pill">${esc(r.number)}</span>`, text: (r) => r.number, sort: true, w: 12 },
  date: { label: 'تاريخه', html: (r) => dateNumHtml(r.date) || dash, text: (r) => formatDateNum(r.date), w: 13 },
  fee: {
    label: 'الأجر بموجب البيانات',
    html: (r) => (r.feeByData ? `<span class="money">${esc(formatMoney(r.feeByData))}</span>` : dash),
    text: (r) => num(r.feeByData) ?? '',
    cls: 'cell-num',
    w: 18,
  },
  points: {
    label: 'عدد النقاط المستهلكة',
    html: (r) => {
      const p = pointsOf(r);
      return p === null ? dash : `<span class="points">${esc(formatMoney(String(p)))}</span>`;
    },
    text: (r) => pointsOf(r) ?? '',
    cls: 'cell-num',
    w: 16,
  },
  auditYear: { label: 'سنة التدقيق', html: (r) => esc(r.auditYear) || dash, text: (r) => r.auditYear, cls: 'cell-num', w: 11 },
  yearsCount: { label: 'عدد السنوات', html: (r) => esc(r.yearsCount) || dash, text: (r) => r.yearsCount, cls: 'cell-num', w: 11 },
};

// المصادر: تقارير البيانات المالية (ومعها المرحلية لسنوات التدقيق)
export const FINANCIAL = { collection: 'outgoing-financial', registerPath: '/outgoing/financial', registerTitle: 'تقارير بيانات مالية', label: 'المالية' };
export const RESEARCH = { collection: 'outgoing-research', registerPath: '/outgoing/research', registerTitle: 'تقارير بيانات مرحلية', label: 'المرحلية' };
