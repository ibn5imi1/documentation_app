import { createOutgoingReport } from '../components/outgoing-report.js';
import { financialFields } from './financial-fields.js';
import { col, FINANCIAL } from './report-columns.js';

// سجل مراقبة النشاط: من تقارير البيانات المالية، مع عدد النقاط المستهلكة (الأجر ÷ السعر)
export default createOutgoingReport({
  ...FINANCIAL,
  prefix: 'ت ب',
  title: 'سجل مراقبة النشاط',
  iconName: 'activity',
  tone: 'rose',
  extraFields: financialFields,
  columns: [col.entity, col.number, col.date, col.fee, col.points, col.auditYear],
});
