import { createOutgoingReport } from '../components/outgoing-report.js';
import { financialFields } from './financial-fields.js';

export default createOutgoingReport({
  collection: 'outgoing-financial',
  prefix: 'ت ب',
  registerPath: '/outgoing/financial', // صفحة السجل التي يُفتح فيها التعديل
  title: 'سجل الصادر تقارير البيانات المالية',
  registerTitle: 'تقارير بيانات مالية',
  iconName: 'financial',
  tone: 'emerald',
  extraFields: financialFields, // تظهر في نافذة العرض الكامل
});
