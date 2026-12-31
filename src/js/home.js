import { initTheme } from './modules/theme.js';
import { initLayoutExtras } from './modules/layout.js';
import { applyCanonicalLink } from './modules/site-config.js';
import { initStudioHeader } from './modules/studio-header.js';

initTheme();
initLayoutExtras();
applyCanonicalLink(document.documentElement.lang === 'en' ? '/en/home/' : '/home/');
const header = initStudioHeader();
const art = document.querySelector('[data-hero-art]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

if (!reduced.matches) {
  import('./modules/hero-animations.js')
    .then(({ animateHome }) => animateHome(header, reduced))
    .catch(() => {});
}

if (!reduced.matches && !navigator.connection?.saveData) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    import('./modules/hero-scene.js').then(({ mountGrowthCore }) => mountGrowthCore(art, reduced)).catch(() => {});
  }, { rootMargin: '100px' });
  observer.observe(art);
}

const services = document.querySelector('.home-services');
if (services && !reduced.matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    import('./modules/services-animations.js')
      .then(({ initServicesAnimations }) => initServicesAnimations(services, reduced))
      .catch(() => {});
  }, { rootMargin: '220px' });
  observer.observe(services);
}
