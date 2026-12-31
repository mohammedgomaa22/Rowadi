import { loadLocalContent } from './local.mjs';
import {
  availability, isId, isSlug, validateEntities, validateRedirects, validateSettings, validateUI,
} from './contracts.mjs';

function check(valid, name) {
  if (!valid) throw new TypeError('Invalid ' + name);
}

function options(input, allowed) {
  check(input && Object.getPrototypeOf(input) === Object.prototype, 'options');
  for (const [key, value] of Object.entries(input)) {
    check(allowed.includes(key), 'option ' + key);
    if (key === 'availability') check(availability.includes(value), key);
    else if (key === 'limit' || key === 'offset') check(Number.isSafeInteger(value) && value >= 0, key);
    else check(isId(value), key);
  }
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// Select nested media translations too, including social and featured images.
function localize({ translations, ...shared }, locale) {
  const result = { ...shared, ...translations[locale] };
  if (result.media) result.media = result.media.map(item => localize(item, locale));
  if (result.featuredImage) result.featuredImage = localize(result.featuredImage, locale);
  if (result.seo?.image) result.seo = { ...result.seo, image: localize(result.seo.image, locale) };
  return result;
}

const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function order(a, b) {
  return compare(a.order, b.order) || compare(b.publishedAt, a.publishedAt) || compare(a.id, b.id);
}

function lookup(index, slug) {
  check(isSlug(slug), 'slug');
  return index.get(slug) ?? null;
}

export async function createContentProvider(load = loadLocalContent) {
  const { settings, ui, entities, redirects } = structuredClone(await load());
  for (const [name, validate, value] of [
    ['settings', validateSettings, settings], ['ui', validateUI, ui],
    ['entities', validateEntities, entities], ['redirects', validateRedirects, redirects],
  ]) {
    try {
      validate(value);
    } catch (cause) {
      throw new Error('Invalid ' + name + ': ' + cause.message, { cause });
    }
  }

  const byLocale = new Map();
  const translations = new Map();
  const enabled = freeze(redirects.filter(item => item.enabled));
  for (const locale of settings.locales) {
    const records = {};
    const slugs = {};
    for (const [kind, items] of Object.entries(entities)) {
      const published = [];
      for (const item of items) {
        if (item.translations[locale]?.status !== 'published') continue;
        const record = localize(item, locale);
        published.push(record);
        if (!translations.has(record.id)) translations.set(record.id, []);
        translations.get(record.id).push({ locale, slug: record.slug ?? null });
      }
      records[kind] = freeze(published.sort(order));
      if (['services','products','posts','categories'].includes(kind)) {
        slugs[kind] = new Map(published.map(item => [item.slug, item]));
      }
    }
    byLocale.set(locale, {
      ...records, slugs, ui: freeze(ui[locale]), settings: freeze(localize(settings, locale)),
    });
  }
  translations.forEach(freeze);

  function content(locale) {
    if (!byLocale.has(locale)) throw new TypeError('Unsupported locale, expected ar or en');
    return byLocale.get(locale);
  }

  return Object.freeze({
    getSiteSettings: locale => content(locale).settings,
    getUIDictionary: locale => content(locale).ui,
    getPageContent(key, locale) {
      check(isId(key), 'page key');
      return content(locale).pages.find(page => page.key === key) ?? null;
    },
    getServices: locale => content(locale).services,
    getServiceById(id, locale) {
      check(isId(id), 'id');
      return content(locale).services.find(item => item.id === id) ?? null;
    },
    getServiceBySlug: (slug, locale) => lookup(content(locale).slugs.services, slug),
    getPackages(locale, filters = {}) {
      options(filters, ['serviceId']);
      return content(locale).packages.filter(p => !filters.serviceId || p.serviceId === filters.serviceId);
    },
    getProducts(locale, filters = {}) {
      options(filters, ['availability']);
      return content(locale).products.filter(p => !filters.availability || p.availability === filters.availability);
    },
    getProductBySlug: (slug, locale) => lookup(content(locale).slugs.products, slug),
    getProjects(locale, filters = {}) {
      options(filters, ['serviceId']);
      return content(locale).projects.filter(p => !filters.serviceId || p.serviceIds.includes(filters.serviceId));
    },
    getBlogPosts(locale, filters = {}) {
      options(filters, ['categoryId','offset','limit']);
      const { categoryId, offset = 0, limit } = filters;
      const posts = content(locale).posts;
      const matches = categoryId ? posts.filter(p => p.categoryId === categoryId) : posts;
      return matches.slice(offset, limit === undefined ? undefined : offset + limit);
    },
    getBlogPostBySlug: (slug, locale) => lookup(content(locale).slugs.posts, slug),
    getBlogCategories: locale => content(locale).categories,
    getBlogCategoryBySlug: (slug, locale) => lookup(content(locale).slugs.categories, slug),
    getRedirects: () => enabled,
    getTranslations(id) {
      check(isId(id), 'id');
      return translations.get(id) ?? [];
    },
  });
}
