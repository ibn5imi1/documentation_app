import { createOutgoingReport } from '../components/outgoing-report.js';
import { financialFields } from './financial-fields.js';
import { col, FINANCIAL, RESEARCH } from './report-columns.js';

// سجل متابعة سنوات التدقيق: من تقارير البيانات المالية والمرحلية (فيهما سنة التدقيق وعدد السنوات)
export default createOutgoingReport({
  collection: FINANCIAL.collection,
  sources: [FINANCIAL, RESEARCH],
  title: 'سجل متابعة سنوات التدقيق',
  iconName: 'audit',
  tone: 'violet',
  extraFields: financialFields,
  columns: [col.entity, col.number, col.date, col.auditYear, col.yearsCount],
});
