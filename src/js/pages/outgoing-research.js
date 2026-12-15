import { createOutgoingRegister } from '../components/outgoing-register.js';
import { financialFields } from './financial-fields.js';

export default createOutgoingRegister({
  collection: 'outgoing-research',
  prefix: 'ت ب', // بادئة رقم التقرير: ت ب 1، ت ب 2، ...
  title: 'تقارير بيانات بحثية',
  iconName: 'research',
  extraFields: financialFields,
  tone: 'sky',
});
