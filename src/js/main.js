import '@fontsource-variable/cairo/wght.css'; // خط Cairo (يعمل بدون إنترنت)

import '../css/forms.css';

import { hydrateIcons } from './icons.js';
import { initNavbar } from './navbar.js';
import { initTitlebar } from './titlebar.js';
import { initFiscalYearPicker } from './fiscal-year-picker.js';
import { startRouter } from './router.js';
import { showPendingImportMessage } from './pages/backup.js';

hydrateIcons();
initTitlebar();
initNavbar();
initFiscalYearPicker(document.getElementById('fiscal-year'));
startRouter();
showPendingImportMessage();
