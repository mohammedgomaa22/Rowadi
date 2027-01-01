import { pathToFileURL } from 'node:url';
import { resolve, sep } from 'node:path';
import { readFileSync } from 'node:fs';
import { createContentProvider } from './provider.mjs';
import { loadLocalContent } from './local.mjs';
import { createRegistry } from '../seo/routes.mjs';
import { metadata, linkTranslations } from '../seo/head.mjs';

// Astro relocates server chunks. Resolve the source root before reading JSON.
const root = pathToFileURL(resolve('src') + sep);
export const content = await createContentProvider(() => loadLocalContent(root));
export const registry = createRegistry(content);

export function seoPages(development = false) {
  return linkTranslations(registry.routes.map(route => {
    const { locale } = route;
    const record = route.kind === 'launch'
      ? JSON.parse(readFileSync(new URL('locales/' + locale + '.json', root), 'utf8')).launch
      : route.entity;
    return metadata(route, record, content.getSiteSettings(locale), development);
  }));
}

let pages;
export function siteData(locale, kind = 'home') {
  pages ??= seoPages(__ROWADI_DEVELOPMENT__);
  const home = content.getPageContent('home', locale);
  const other = locale === 'en' ? 'ar' : 'en';
  return {
    locale, home,
    seo: pages.find(p => p.route.kind === kind && p.route.locale === locale),
    services: content.getServices(locale),
    site: content.getSiteSettings(locale),
    ui: content.getUIDictionary(locale),
    homePath: registry.href('home', home.id, locale),
    otherHomePath: registry.href('home', home.id, other),
    launchPath: registry.href('launch', 'launch', locale),
  };
}
