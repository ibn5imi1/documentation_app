import { createOutgoingRegister } from '../components/outgoing-register.js';
import { financialFields } from './financial-fields.js';

export default createOutgoingRegister({
  collection: 'outgoing-research',
  prefix: 'ت م', // بادئة رقم التقرير: ت م 1، ت م 2، ...
  title: 'تقارير بيانات مرحلية',
  iconName: 'research',
  extraFields: financialFields,
  tone: 'sky',
});
