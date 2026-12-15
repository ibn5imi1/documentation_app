import { createOutgoingRegister } from '../components/outgoing-register.js';

export default createOutgoingRegister({
  collection: 'outgoing-books',
  prefix: 'ك', // بادئة رقم التقرير: ك 1، ك 2، ...
  title: 'كتب ومذكرات',
  iconName: 'books',
  tone: 'amber',
});
