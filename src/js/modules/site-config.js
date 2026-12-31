/* Site-wide config helpers (SEO-ready; canonical deferred until domain is fixed) */

// Only an explicitly configured production origin may emit a canonical.
function siteOrigin(value) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
  if (/^(localhost\.?$|127\.|0\.|\[::1\])/.test(url.hostname) || url.hostname.endsWith('.localhost')) return null;
  return url.origin;
}

export const SITE_ORIGIN = siteOrigin(import.meta.env.VITE_SITE_ORIGIN);

/**
 * Build a canonical URL once SITE_ORIGIN is set.
 * @param {string} pathname clean path, e.g. "/home/"
 * @returns {string | null}
 */
export function buildCanonicalUrl(pathname) {
  if (!SITE_ORIGIN) return null;
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${SITE_ORIGIN.replace(/\/$/, '')}${path}`;
}

/**
 * Optional helper for future pages: insert <link rel="canonical"> when origin exists.
 * No-op while SITE_ORIGIN is null.
 * @param {string} pathname
 */
export function applyCanonicalLink(pathname) {
  if (typeof document === 'undefined') return;
  const href = buildCanonicalUrl(pathname === '/' && document.documentElement.lang === 'en' ? '/en/' : pathname);
  if (!href) return;

  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}
