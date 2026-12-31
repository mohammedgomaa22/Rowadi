export function initStudioHeader() {
  const header = document.querySelector('[data-studio-header]');
  const toggle = header.querySelector('[data-nav-toggle]');
  const drawer = header.querySelector('dialog');
  const content = drawer.querySelector('[data-drawer-content]');
  const actions = drawer.querySelector('[data-drawer-actions]');
  const nav = header.querySelector('.studio-nav');
  const controls = header.querySelector('.studio-controls');
  const groups = [...nav.querySelectorAll('details')];
  const desktop = matchMedia('(min-width: 1100px)');
  const closeGroups = (except) => groups.forEach(group => {
    if (group !== except) group.open = false;
  });

  groups.forEach(group => {
    const summary = group.querySelector('summary');
    summary.setAttribute('aria-expanded', 'false');
    group.addEventListener('toggle', () => {
      summary.setAttribute('aria-expanded', String(group.open));
      if (group.open) closeGroups(group);
    });
  });

  let previousScroll = 0;
  const closeButton = drawer.querySelector('[data-close]');

  function finishClose() {
    if (!drawer.open) return;
    drawer.close();
    drawer.removeAttribute('data-closing');
    closeGroups();
    toggle.before(nav, controls);
    toggle.setAttribute('aria-expanded', 'false');
    if (window.scrollY !== previousScroll) window.scrollTo({ top: previousScroll, behavior: 'instant' });
    const focusTarget = desktop.matches ? nav.querySelector('a') : toggle;
    focusTarget.focus({ preventScroll: true });
    header.dispatchEvent(new Event('studio-drawer-closed'));
  }

  function requestClose() {
    if (!drawer.open || drawer.hasAttribute('data-closing')) return;
    drawer.dataset.closing = '';
    const event = new CustomEvent('studio-drawer-close', { cancelable: true, detail: finishClose });
    if (header.dispatchEvent(event)) finishClose();
  }

  toggle.addEventListener('click', () => {
    if (drawer.open || desktop.matches) return;
    previousScroll = window.scrollY;
    content.append(nav);
    actions.prepend(controls);
    drawer.showModal();
    content.scrollTop = 0;
    toggle.setAttribute('aria-expanded', 'true');
    closeButton.focus({ preventScroll: true });
    header.dispatchEvent(new Event('studio-drawer-open'));
  });
  closeButton.addEventListener('click', requestClose);
  drawer.addEventListener('cancel', event => {
    event.preventDefault();
    requestClose();
  });
  desktop.addEventListener('change', () => {
    if (desktop.matches) finishClose();
    closeGroups();
  });
  document.addEventListener('click', event => {
    if (!drawer.open) closeGroups(event.target.closest('details'));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' && drawer.open) {
      const items = [...drawer.querySelectorAll('a[href], button, summary')].filter(item => item.getClientRects().length);
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key !== 'Escape') return;
    const open = groups.find(group => group.open);
    if (open) {
      event.preventDefault();
      open.open = false;
      open.querySelector('summary').focus();
    } else if (drawer.open) {
      event.preventDefault();
      requestClose();
    }
  });

  const compact = () => header.toggleAttribute('data-compact', window.scrollY > 64);
  window.addEventListener('scroll', compact, { passive: true });
  compact();
  if (typeof drawer.showModal === 'function') header.dataset.ready = '';
  return header;
}
