import { createOutgoingReport } from '../components/outgoing-report.js';
import { financialFields } from './financial-fields.js';

export default createOutgoingReport({
  collection: 'outgoing-research',
  prefix: 'ت م',
  registerPath: '/outgoing/research', // صفحة السجل التي يُفتح فيها التعديل
  title: 'سجل الصادر تقارير البيانات المرحلية',
  registerTitle: 'تقارير بيانات مرحلية',
  iconName: 'research',
  tone: 'sky',
  extraFields: financialFields, // تظهر في نافذة العرض الكامل
});
