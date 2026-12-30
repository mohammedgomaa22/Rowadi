/* Site pages entry (Home, 404, future pages) — separate from Coming Soon main.js */

import { initLayoutExtras } from './modules/layout.js';
import { initNav } from './modules/nav.js';
import { initLocale } from './modules/locale.js';
import { initTheme } from './modules/theme.js';
import { applyCanonicalLink } from './modules/site-config.js';

import { initAnimations } from './modules/animation.js';

initAnimations(400);
document.addEventListener('DOMContentLoaded', () => {
  initLocale();
  initTheme();
  initLayoutExtras();
  initNav();
  if (!document.querySelector('meta[name="robots"][content*="noindex"]')) {
    applyCanonicalLink(window.location.pathname.replace(/index\.html$/, ''));
  }
});
