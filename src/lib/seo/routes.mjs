import { isSlug } from '../content/contracts.mjs';

export const officialOrigin = 'https://rowadi.com';
export function siteOrigin(development = false, override = process.env.ROWADI_DEV_ORIGIN) {
  if (!development || !override) return officialOrigin;
  const url = new URL(override);
  if (url.protocol !== 'https:' || ![url.origin, url.origin + '/'].includes(override) ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]+$/.test(url.hostname) ||
      /(^www\.|(^|\.)(localhost|pages\.dev)$)/.test(url.hostname)) throw new Error('Invalid development origin');
  return url.origin;
}

export function directory(value) {
  if (value === '/') return value;
  if (typeof value !== 'string' || !value.startsWith('/') || /%2f|%5c/i.test(value)) throw new Error('Invalid path');
  const parts = decodeURIComponent(value).normalize('NFC').replace(/\/$/, '').slice(1).split('/');
  if (!parts.every(part => /^[\p{L}\p{N}_-]+$/u.test(part))) throw new Error('Unsafe directory');
  return '/' + parts.map(encodeURIComponent).join('/') + '/';
}

const collections = {
  services: ['services', 'getServices'],
  products: ['products', 'getProducts'],
  projects: ['work', 'getProjects'],
  posts: ['blog', 'getBlogPosts'],
  categories: ['blog/category', 'getBlogCategories'],
};
const prefix = locale => locale === 'ar' ? '/' : '/en/';
const key = (kind, id, locale) => [kind, id, locale].join(':');

// Templates and individual locale releases are separate developer-owned decisions.
// Intentionally empty until an approved template and explicit release exist.
export function createRegistry(content, { templates = [], releases = [], previews = [], development = false } = {}) {
  for (const list of [templates, releases, previews]) {
    if (!Array.isArray(list) || list.some(item => typeof item !== 'string') || new Set(list).size !== list.length) {
      throw new Error('Invalid or duplicate route approvals');
    }
  }
  const routes = [];
  const paths = new Set();
  const index = new Map();
  function add(kind, id, locale, path, visibility, entity, slug) {
    const identity = key(kind, id, locale);
    if (paths.has(path) || index.has(identity)) throw new Error('Duplicate route ' + path);
    paths.add(path);
    const route = Object.freeze({ kind, id, locale, path, visibility, entity, slug });
    routes.push(route);
    index.set(identity, route);
  }
  for (const locale of ['ar', 'en']) {
    const base = prefix(locale);
    const home = content.getPageContent('home', locale);
    if (!home) throw new Error('Missing preview translation ' + locale);
    add('launch', 'launch', locale, base, 'public');
    add('home', home.id, locale, base + 'home/', 'preview', home);
    add('error', '404', locale, base + '404.html', 'error', content.getUIDictionary(locale).notFound);
    for (const [kind, [segment, method]] of Object.entries(collections)) {
      if (!templates.includes(kind) && !templates.includes(kind + '-index')) continue;
      function visibility(id, type = kind) {
        if (!templates.includes(type)) return;
        const token = key(type, id, locale);
        if (releases.includes(token)) return 'public';
        if (development && previews.includes(token)) return 'preview';
      }
      const records = content[method](locale);
      // Collection pages require separately approved localized page copy.
      if (['services','products'].includes(kind)) {
        const page = content.getPageContent(kind, locale);
        const type = kind + '-index';
        const access = page && visibility(page.id, type);
        if (access && records.length) add(type, page.id, locale, base + segment + '/', access, page);
      }
      for (const item of records) {
        const access = visibility(item.id);
        if (!access) continue;
        const slug = item.slug ?? (kind === 'projects' ? item.id : undefined);
        if (!isSlug(slug) || ['index','404'].includes(slug)) throw new Error('Reserved or invalid slug');
        add(kind, item.id, locale, directory(base + segment + '/' + slug), access, item, slug);
      }
    }
  }
  const find = (kind, id, locale) => index.get(key(kind, id, locale));
  return Object.freeze({
    routes: Object.freeze(routes),
    find,
    href: (...args) => find(...args)?.path ?? null,
    staticPaths(kind, locale) {
      return routes.filter(r => r.kind === kind && r.locale === locale && r.slug)
        .map(route => ({ params: { slug: route.slug }, props: { route } }));
    },
    reserved(path) {
      if (paths.has(path)) return true;
      const first = path.replace(/^\/(en\/)?/, '').split('/')[0].toLowerCase();
      return ['','en','home','index','404','launch','_astro','logo','assets','robots','sitemap','_redirects',
        'services','products','work','blog','about','privacy','contact','packages'].includes(first);
    },
  });
}
