export function initAnimations(delay) {
  const preloader = document.getElementById('preloader');
  if (preloader) {
    window.addEventListener('load', () => {
      setTimeout(() => preloader.classList.add('hide'), delay);
    }, { once: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.AOS) {
      document.querySelectorAll('[data-aos]').forEach(el => el.removeAttribute('data-aos'));
      return;
    }
    window.AOS.init({ duration: 800, once: true, easing: 'ease-out-cubic' });
  }, { once: true });
}
