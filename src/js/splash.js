import '@fontsource-variable/cairo/wght.css';
import '../css/splash.css';

// تغيير نص الحالة أثناء التحميل
const steps = ['جارٍ التحميل...', 'تجهيز السجلات...', 'تحميل الإعدادات...', 'جاهز'];
const el = document.querySelector('.sp-status');
steps.forEach((text, i) => setTimeout(() => (el.textContent = text), 700 * i + 400));
