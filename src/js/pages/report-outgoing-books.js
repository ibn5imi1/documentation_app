import { createOutgoingReport } from '../components/outgoing-report.js';

export default createOutgoingReport({
  collection: 'outgoing-books',
  registerPath: '/outgoing/books', // صفحة السجل التي يُفتح فيها التعديل
  title: 'سجل الصادر كتب ومذكرات',
  registerTitle: 'كتب ومذكرات',
  iconName: 'books',
  tone: 'amber',
});
