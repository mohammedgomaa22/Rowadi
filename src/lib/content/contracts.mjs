import assert from 'node:assert/strict';

const locales = ['ar', 'en'];
export const availability = Object.freeze(['available','coming-soon','unavailable']);
export const isId = value => typeof value === 'string' && /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(value);
export const isSlug = value => typeof value === 'string' && value === value.normalize('NFC').toLowerCase() &&
  /^[\p{L}\p{N}]+(-[\p{L}\p{N}]+)*$/u.test(value) && !['category','page','tag','author'].includes(value);
const tracking = {
  ga4: /^G-[A-Z0-9]+$/,
  gtm: /^GTM-[A-Z0-9]+$/,
  searchConsole: /^[A-Za-z0-9_-]+$/,
  metaPixel: /^\d+$/,
};
const technologies = 'custom wordpress woo salla zid web android ios maintenance technical';
const artwork = {
  'web-development': 'website',
  ecommerce: 'commerce',
  'app-development': 'apps',
  'maintenance-support': 'support',
};

function object(value, allowed) {
  assert(value && typeof value === 'object' && !Array.isArray(value), 'Expected an object');
  for (const key of Object.keys(value)) assert(allowed.includes(key), 'Unexpected field: ' + key);
}
function text(value, field) {
  assert(typeof value === 'string' && value.trim() && !/[<>\u0000]/.test(value), 'Invalid plain text: ' + field);
}
function fields(value, required, optional = '', extra = []) {
  const keys = required.split(' ').filter(Boolean);
  const others = optional.split(' ').filter(Boolean);
  object(value, [...keys, ...others, ...extra]);
  for (const key of keys) text(value[key], key);
  for (const key of others) if (key in value) text(value[key], key);
}
function list(items, check) {
  assert(Array.isArray(items), 'Expected array');
  items.forEach(check);
}
function positive(value) {
  assert(Number.isSafeInteger(value) && value > 0, 'Expected positive integer');
}
function https(value) {
  text(value, 'URL');
  const url = new URL(value);
  assert(/^https:\/\/[^/]/.test(value) && !url.username && !url.password && !/[\s\\]/.test(value), 'Invalid HTTPS URL');
}
function path(value) {
  text(value, 'path');
  assert(/^\/(?!\/)/.test(value) && !/[\s\\?#]|%2f|%5c/i.test(value) &&
    !/[\u0000-\u001f]/.test(decodeURIComponent(value)), 'Invalid local path');
  assert.equal(decodeURIComponent(new URL(value, 'https://local.invalid').pathname), decodeURIComponent(value), 'Unsafe path');
}
function media(item, locale) {
  object(item, ['src', 'width', 'height', 'translations']);
  if (item.src?.startsWith('/')) path(item.src);
  else https(item.src);
  for (const k of ['width', 'height']) if (k in item) positive(item[k]);
  object(item.translations, locales);
  for (const copy of Object.values(item.translations)) fields(copy, 'alt', 'caption');
  if (locale) assert(item.translations[locale], 'Missing localized alt');
}
function seo(value, locale) {
  fields(value, '', 'title description ogTitle ogDescription', ['canonical', 'robots', 'image']);
  if ('canonical' in value) https(value.canonical);
  if ('robots' in value) assert(['index,follow','noindex,follow','noindex,nofollow','index,nofollow'].includes(value.robots), 'Invalid robots');
  if ('image' in value) media(value.image, locale);
}
function pricing(value) {
  object(value, ['mode', 'amount', 'currency', 'interval']);
  assert(['fixed', 'starting', 'quote', 'recurring'].includes(value.mode), 'Invalid pricing mode');
  if (value.mode === 'quote') return object(value, ['mode']);
  assert(Number.isFinite(value.amount) && value.amount >= 0, 'Invalid amount');
  assert(Intl.supportedValuesOf('currency').includes(value.currency), 'Invalid currency');
  if (value.mode === 'recurring') assert(['month', 'year'].includes(value.interval), 'Invalid interval');
  else assert(!('interval' in value), 'Unexpected interval');
}

export function validateUI(ui) {
  object(ui, locales);
  const groups = ['common','navigation','footer','studioNav','homeServices','notFound'];
  for (const locale of locales) {
    const dictionary = ui[locale];
    object(dictionary, groups);
    for (const group of groups) {
      const messages = dictionary[group];
      assert(messages && typeof messages === 'object' && !Array.isArray(messages), 'Missing UI group ' + group);
      const keys = Object.keys(messages).sort();
      assert(keys.length, 'Empty UI group ' + group);
      assert.deepEqual(keys, Object.keys(ui.ar[group]).sort(), 'UI key mismatch in ' + group);
      for (const key of keys) text(messages[key], locale + '.' + group + '.' + key);
    }
    for (const key of ['salla','domains','hosting','templates']) text(dictionary.studioNav[key], key);
  }
}

export function validateSettings(site) {
  fields(site, 'brandMark', '', ['defaultLocale','locales','contact','social','tracking','translations']);
  assert.equal(site.defaultLocale, 'ar');
  assert.deepEqual(site.locales, locales);
  fields(site.contact, 'phone whatsapp', 'email');
  assert(/^\+[1-9]\d{6,14}$/.test(site.contact.phone), 'Invalid phone');
  assert(/^https:\/\/wa\.me\/[1-9]\d{6,14}$/.test(site.contact.whatsapp), 'Invalid WhatsApp');
  if ('email' in site.contact) assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.contact.email), 'Invalid email');
  object(site.social, 'facebook instagram linkedin github x youtube tiktok whatsapp'.split(' '));
  Object.values(site.social).forEach(https);
  object(site.tracking, Object.keys(tracking));
  for (const [provider, pattern] of Object.entries(tracking)) {
    const setting = site.tracking[provider];
    object(setting, ['enabled', 'id']);
    assert.equal(typeof setting.enabled, 'boolean');
    if (setting.enabled || 'id' in setting) {
      assert(typeof setting.id === 'string' && pattern.test(setting.id), 'Invalid ' + provider);
    }
  }
  object(site.translations, locales);
  for (const locale of locales) {
    const copy = site.translations[locale];
    fields(copy, 'brand description', '', ['footer','technologies','seo']);
    fields(copy.footer, 'brandBlurb ctaEyebrow ctaHeading ctaAccent');
    fields(copy.technologies, technologies);
    seo(copy.seo, locale);
  }
}

// Shared and localized field lists constrain the model even for partial drafts.
const models = {
  pages: { shared: ['key'], required: 'title description', extra: ['hero','services','packages'] },
  services: { shared: ['key','order','technologies','artwork'], required: 'title summary slug', optional: 'description' },
  packages: { shared: ['serviceId','order','availability','pricing'], required: 'name description', optional: 'tagline featureLabel optionLabel note cta', extra: ['features','options'] },
  products: { shared: ['type','pricing','availability','media'], required: 'name description slug' },
  projects: { shared: ['serviceIds','media','url'], required: 'title description', optional: 'slug' },
  categories: { required: 'name slug description' },
  posts: { shared: ['categoryId','featuredImage'], required: 'title slug excerpt publishedAt', optional: 'updatedAt', extra: ['body'] },
};

function validateArticle(copy, published) {
  for (const key of ['publishedAt','updatedAt']) {
    if (!(key in copy)) continue;
    const date = copy[key];
    assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date), 'Invalid date');
  }
  if (copy.updatedAt && copy.publishedAt) assert(copy.updatedAt >= copy.publishedAt, 'Update before publication');
  if (published) assert(copy.body?.length, 'Missing body');
  if ('body' in copy) list(copy.body, block => {
    fields(block, 'type text');
    assert(['paragraph','heading'].includes(block.type), 'Unknown article block');
  });
}

export function validateEntities(data) {
  object(data, Object.keys(models));
  const ids = new Set();
  const slugs = new Set();
  for (const [kind, model] of Object.entries(models)) {
    const keys = new Set();
    assert(Array.isArray(data[kind]), 'Expected collection: ' + kind);
    list(data[kind], entity => {
      object(entity, ['id','translations', ...(model.shared ?? [])]);
      const {id, translations} = entity;
      assert(isId(id) && !ids.has(id), 'Invalid or duplicate ID');
      ids.add(id);
      object(translations, locales);
      assert(Object.keys(translations).length, 'Missing translations');
      const published = Object.values(translations).some(t => t?.status === 'published');
      if (kind === 'pages' || kind === 'services') {
        assert(!keys.has(entity.key), 'Duplicate key');
        keys.add(entity.key);
        if (kind === 'pages') assert(['home','services','products'].includes(entity.key), 'Invalid page key');
        else {
          assert(isId(entity.key) && Object.hasOwn(artwork, entity.key) && artwork[entity.key] === entity.artwork, 'Invalid artwork or service');
          assert(entity.technologies?.length, 'Missing technologies');
          list(entity.technologies, key => assert(technologies.split(' ').includes(key), 'Unknown technology'));
          assert.equal(new Set(entity.technologies).size, entity.technologies.length, 'Duplicate technology');
        }
      }
      if (kind === 'products') assert(['salla-themes','domains','hosting','digital-templates'].includes(entity.type), 'Invalid type');
      if (model.shared?.includes('order')) positive(entity.order);
      if (model.shared?.includes('availability')) assert(availability.includes(entity.availability), 'Invalid availability');
      if ('pricing' in entity || (kind === 'packages' && published)) pricing(entity.pricing);
      if ('url' in entity) https(entity.url);
      if (kind === 'projects') {
        if (published) assert(entity.serviceIds?.length, 'Missing services');
        list(entity.serviceIds, ref => assert(data.services.some(s => s.id === ref), 'Unknown service'));
      }
      const service = kind === 'packages' && data.services.find(s => s.id === entity.serviceId);
      if (kind === 'packages') assert(service, 'Unknown service');
      const category = kind === 'posts' && data.categories.find(c => c.id === entity.categoryId);
      if (kind === 'posts' && ('categoryId' in entity || published)) assert(category, 'Unknown category');
      for (const [locale, copy] of Object.entries(translations)) {
        try {
          const live = copy?.status === 'published';
          const optional = [model.optional, !live && model.required].filter(Boolean).join(' ');
          fields(copy, live ? model.required : '', optional, ['status','seo', ...(model.extra ?? [])]);
          assert(live || copy.status === 'draft', 'Invalid status');
          if ('seo' in copy) seo(copy.seo, live && locale);
          if ('slug' in copy) {
            const slug = copy.slug;
            const unique = [kind,locale,slug].join('/');
            assert(isSlug(slug) && !slugs.has(unique), 'Invalid or duplicate slug');
            slugs.add(unique);
          }
          if (kind === 'pages' && entity.key !== 'home') {
            assert(!('hero' in copy || 'services' in copy || 'packages' in copy), 'Unexpected listing fields');
          }
          if (kind === 'pages' && entity.key === 'home') {
            if (live || 'hero' in copy) fields(copy.hero, 'eyebrow headline headlineAccent text start explore value1 value2 value3 value4');
            if ('packages' in copy) fields(copy.packages, 'heading description help closing message contact note');
            if (live || 'services' in copy) fields(copy.services, 'eyebrow heading accent description');
          }
          if (live && kind === 'projects') {
            for (const ref of entity.serviceIds) {
              assert(data.services.find(s => s.id === ref).translations[locale]?.status === 'published', 'Service unavailable');
            }
          }
          if (kind === 'packages') {
            if (live) assert(service.translations[locale]?.status === 'published', 'Service unavailable');
            if (live || 'features' in copy) list(copy.features, text);
            if ('options' in copy) list(copy.options, text);
            assert(Boolean(copy.optionLabel) === ('options' in copy), 'Incomplete package options');
          }
          if (kind === 'projects' || kind === 'products') list(entity.media, item => media(item, live && locale));
          if (kind === 'posts') {
            if (live) assert(category.translations[locale]?.status === 'published', 'Category unavailable');
            if (live || 'featuredImage' in entity) media(entity.featuredImage, live && locale);
            validateArticle(copy, live);
          }
        } catch (error) {
          throw new Error(kind + '/' + id + '/' + locale + ': ' + error.message, { cause: error });
        }
      }
    });
  }
}

export function validateRedirects(items) {
  const sources = new Set();
  const normalize = p => decodeURIComponent(p).replace(/\/+$/, '') || '/';
  list(items, item => {
    object(item, ['source','destination','type','enabled']);
    path(item.source);
    const source = normalize(item.source);
    assert(!sources.has(source), 'Duplicate redirect');
    sources.add(source);
    if (item.destination?.startsWith('/')) {
      path(item.destination);
      assert(source !== normalize(item.destination), 'Self redirect');
    } else https(item.destination);
    assert([301,302,307,308].includes(item.type), 'Invalid redirect type');
    assert.equal(typeof item.enabled, 'boolean');
  });
}
