import { createOutgoingRegister } from '../components/outgoing-register.js';
import { financialFields } from './financial-fields.js';

export default createOutgoingRegister({
  collection: 'outgoing-financial',
  prefix: 'ت ب', // بادئة رقم التقرير: ت ب 1، ت ب 2، ...
  title: 'تقارير بيانات مالية',
  iconName: 'financial',
  extraFields: financialFields,
  tone: 'emerald',
});
