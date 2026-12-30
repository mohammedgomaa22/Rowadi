/* Site-wide config helpers (SEO-ready; canonical deferred until domain is fixed) */

/** @type {string | null} Set to absolute origin later, e.g. "https://rowadi.com" */
export const SITE_ORIGIN = import.meta.env.VITE_SITE_ORIGIN || null;

/** Routes that currently have real HTML pages in this phase */
export const EXISTING_ROUTES = Object.freeze([
  '/',
  '/home/',
  '/404.html',
]);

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
  const href = buildCanonicalUrl(pathname);
  if (!href || typeof document === 'undefined') return;

  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}
