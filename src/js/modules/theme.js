/* Light / Dark theme toggle for site pages only */

const STORAGE_KEY = 'rowadi-theme';

function getTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  return current === 'dark' ? 'dark' : 'light';
}

function setTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);

  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage failures (private mode, blocked storage)
  }

  syncToggleUi(next);
}

function syncToggleUi(theme = getTheme()) {
  const toggles = document.querySelectorAll('[data-theme-toggle]');
  const isDark = theme === 'dark';

  toggles.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(isDark));
    const toDark = btn.getAttribute('data-label-to-dark') || 'Switch to dark mode';
    const toLight = btn.getAttribute('data-label-to-light') || 'Switch to light mode';
    btn.setAttribute('aria-label', isDark ? toLight : toDark);
  });

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#0B1D3A' : '#FAF8F5');
  }
}

export function initTheme() {
  if (!document.documentElement.hasAttribute('data-theme')) {
    setTheme('light');
  } else {
    syncToggleUi(getTheme());
  }

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTheme(getTheme() === 'dark' ? 'light' : 'dark');
    });
  });
}
