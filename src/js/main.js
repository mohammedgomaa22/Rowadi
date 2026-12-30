import { initAnimations } from './modules/animation.js';
import { applyCanonicalLink } from './modules/site-config.js';

initAnimations(500);
applyCanonicalLink('/');

// Preserve the original hourly cache key for the shared utilities.
const utils = document.createElement('script');
utils.src = 'https://cdn.jsdelivr.net/gh/mohammedgomaa22/core-assets@main/global-utils.v2.js?v='
  + Math.floor(Date.now() / 3600000);
utils.async = true;
document.body.appendChild(utils);
