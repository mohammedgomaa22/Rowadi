import { siteOrigin } from './routes.mjs';

function required(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing SEO text');
  return value;
}

export function metadata(route, record, site, development = false) {
  const origin = siteOrigin(development);
  const defaults = site.seo;
  const seo = record.seo ?? {};
  const title = required(seo.title ?? record.title ?? record.name ?? defaults.title ?? site.brand);
  const description = required(seo.description ?? record.description ?? record.summary ?? record.excerpt ??
    defaults.description ?? site.description);
  const canonical = route.visibility === 'error' ? null : origin + route.path;
  // Cross-page canonical exceptions require explicit future approval.
  if ([seo.canonical, defaults.canonical].some(url => url && url !== siteOrigin() + route.path)) {
    throw new Error('Unapproved canonical');
  }
  const robots = development || route.visibility !== 'public' ? 'noindex' :
    seo.robots ?? defaults.robots ?? 'index,follow';
  const indexable = robots.startsWith('index,');
  const image = seo.image ?? defaults.image;
  let imageUrl;
  if (image) {
    const url = new URL(image.src, origin);
    if (url.protocol !== 'https:' || url.username || url.password ||
        /(^|\.)(localhost|pages\.dev)$/.test(url.hostname)) throw new Error('Unsafe social image');
    imageUrl = url.href;
    required(image.alt);
  }
  const schema = [];
  if (route.kind === 'launch' && indexable) {
    const org = origin + '/#organization';
    schema.push(
      { '@type': 'Organization', '@id': org, name: required(site.brandMark), url: origin + '/' },
      { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/',
        name: site.brandMark, inLanguage: ['ar','en'], publisher: { '@id': org } },
    );
  }
  return {
    route, title, description, canonical, robots, indexable, schema, alternates: [],
    ogTitle: seo.ogTitle ?? seo.title ?? record.title ?? record.name ?? defaults.ogTitle ?? title,
    ogDescription: seo.ogDescription ?? seo.description ?? record.description ?? record.summary ??
      record.excerpt ?? defaults.ogDescription ?? description,
    imageUrl, alt: image?.alt,
  };
}

export function linkTranslations(pages) {
  const groups = new Map();
  for (const page of pages) {
    if (!page.indexable) continue;
    const { kind, id, locale } = page.route;
    const key = kind + ':' + id;
    if (!groups.has(key)) groups.set(key, new Map());
    const group = groups.get(key);
    if (group.has(locale)) throw new Error('Duplicate language');
    group.set(locale, page);
  }
  for (const group of groups.values()) {
    if (group.size < 2) continue;
    const links = Array.from(group, ([lang, page]) => ({ lang, href: page.canonical }));
    if (group.has('ar')) links.push({ lang: 'x-default', href: group.get('ar').canonical });
    for (const page of group.values()) page.alternates = links;
  }
  return pages;
}

export const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

// Only fixed tag and attribute names. Both Astro and the protected entry use this serializer.
export function renderHead(page, keepOriginalText = false) {
  const { title, description, canonical, robots, ogTitle, ogDescription, imageUrl, alt } = page;
  const tags = [];
  const meta = (name, text) => tags.push('<meta ' + (name.startsWith('og:') ? 'property' : 'name') +
    '="' + name + '" content="' + escape(text) + '">');
  if (!keepOriginalText) {
    tags.push('<title>' + escape(title) + '</title>');
    meta('description', description);
  }
  meta('robots', robots);
  if (canonical) tags.push('<link rel="canonical" href="' + escape(canonical) + '">');
  for (const { lang, href } of page.alternates) {
    tags.push('<link rel="alternate" hreflang="' + escape(lang) + '" href="' + escape(href) + '">');
  }
  meta('og:type', page.route.kind === 'posts' ? 'article' : 'website');
  meta('og:title', ogTitle);
  meta('og:description', ogDescription);
  if (canonical) meta('og:url', canonical);
  meta('twitter:card', imageUrl ? 'summary_large_image' : 'summary');
  meta('twitter:title', ogTitle);
  meta('twitter:description', ogDescription);
  if (imageUrl) {
    for (const prefix of ['og','twitter']) {
      meta(prefix + ':image', imageUrl);
      meta(prefix + ':image:alt', alt);
    }
  }
  if (page.schema.length) {
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': page.schema }).replaceAll('<', '\\u003c');
    tags.push('<script type="application/ld+json">' + json + '</script>');
  }
  return tags.join('\n');
}

export function crawlFiles(pages, development = false) {
  const urls = pages.filter(p => p.indexable).map(page => {
    const links = page.alternates.map(({ lang, href }) =>
      '<xhtml:link rel="alternate" hreflang="' + escape(lang) + '" href="' + escape(href) + '"/>');
    return '<url><loc>' + escape(page.canonical) + '</loc>' + links.join('') + '</url>';
  });
  return {
    'sitemap.xml': '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
      urls.join('\n') + '\n</urlset>\n',
    'robots.txt': development ? 'User-agent: *\nDisallow: /\n' :
      'User-agent: *\nAllow: /\nSitemap: ' + siteOrigin() + '/sitemap.xml\n',
  };
}
