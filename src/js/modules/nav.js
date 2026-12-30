/* Mobile navigation + active link highlighting */

function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

function resolveActiveKey(pathname) {
  const path = normalizePath(pathname);

  if (path === '/home/' || path === '/') return 'home';
  if (path.startsWith('/services/')) return 'services';
  if (path.startsWith('/products/')) return 'products';
  if (path.startsWith('/work/')) return 'work';
  if (path.startsWith('/about/')) return 'about';
  if (path.startsWith('/contact/')) return 'contact';
  return null;
}

export function initNav() {
  const activeKey = resolveActiveKey(window.location.pathname);
  const links = document.querySelectorAll('[data-nav]');

  links.forEach((link) => {
    const isActiveAnchor =
      activeKey &&
      link.getAttribute('data-nav') === activeKey &&
      link.tagName === 'A' &&
      !link.hasAttribute('aria-disabled');

    if (isActiveAnchor) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  const toggle = document.querySelector('[data-nav-toggle]');
  const mobileNav = document.querySelector('[data-nav-mobile]');
  if (!toggle || !mobileNav) return;

  const openLabel = toggle.getAttribute('data-label-open') || toggle.getAttribute('aria-label') || 'Open menu';
  const closeLabel = toggle.getAttribute('data-label-close') || 'Close menu';

  toggle.addEventListener('click', () => {
    const isOpen = mobileNav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? closeLabel : openLabel);
  });
}
