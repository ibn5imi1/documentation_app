import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';

import '../css/forms.css';

import { hydrateIcons } from './icons.js';
import { initNavbar } from './navbar.js';
import { startRouter } from './router.js';

hydrateIcons();
initNavbar();
startRouter();
