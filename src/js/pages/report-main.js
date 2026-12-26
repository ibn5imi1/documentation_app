import { createOutgoingReport } from '../components/outgoing-report.js';
import { financialFields } from './financial-fields.js';
import { col, FINANCIAL } from './report-columns.js';

// الملف الدائم والجاري (كان اسمه السجل الرئيسي): من تقارير البيانات المالية
export default createOutgoingReport({
  ...FINANCIAL,
  prefix: 'ت ب',
  title: 'الملف الدائم والجاري',
  iconName: 'layers',
  tone: 'indigo',
  extraFields: financialFields,
  columns: [col.entity, col.number, col.date, col.fee, col.points, col.auditYear, col.yearsCount],
});
