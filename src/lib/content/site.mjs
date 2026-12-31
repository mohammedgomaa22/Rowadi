import { pathToFileURL } from 'node:url';
import { resolve, sep } from 'node:path';
import { createContentProvider } from './provider.mjs';
import { loadLocalContent } from './local.mjs';

// Astro relocates server chunks. Resolve the source root before reading JSON.
const root = pathToFileURL(resolve('src') + sep);
const content = await createContentProvider(() => loadLocalContent(root));

export function siteData(locale) {
  const home = content.getPageContent('home', locale);
  if (!home) throw new Error('Missing homepage: ' + locale);
  return {
    locale, home,
    services: content.getServices(locale),
    site: content.getSiteSettings(locale),
    ui: content.getUIDictionary(locale),
    homePath: locale === 'en' ? '/en/home/' : '/home/',
    launchPath: locale === 'en' ? '/en/' : '/',
  };
}
