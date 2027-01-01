import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import { loadLocalContent } from '../src/lib/content/local.mjs';
import { createContentProvider } from '../src/lib/content/provider.mjs';
import { officialOrigin, siteOrigin, createRegistry, directory } from '../src/lib/seo/routes.mjs';
import { metadata, renderHead, linkTranslations, crawlFiles } from '../src/lib/seo/head.mjs';
import { exportRedirects } from '../src/lib/seo/redirects.mjs';

const read = path => readFileSync('dist/' + path, 'utf8');
const provider = await createContentProvider();
const registry = createRegistry(provider);
const site = provider.getSiteSettings('ar');
const launch = registry.find('launch', 'launch', 'ar');

test('production origin is pinned, development is explicit and paths normalize once', () => {
  assert.equal(officialOrigin, 'https://rowadi.com');
  assert.equal(siteOrigin(true, 'https://dev.example.org/'), 'https://dev.example.org');
  for (const invalid of ['http://rowadi.com', 'https://www.rowadi.com','https://localhost',
    'https://127.0.0.1','https://a.pages.dev','https://a:b@host.org','https://host.org/x','invalid']) {
    assert.throws(() => siteOrigin(true, invalid));
    assert.equal(siteOrigin(false, invalid), officialOrigin);
  }
  for (const path of ['//site','/x//y','/x/..','/a%2Fb','/a%252fb','/x?y','/x#y','bad','/a\\b']) {
    assert.throws(() => directory(path));
  }
  assert.equal(directory('/en/home'), '/en/home/');
  assert.equal(directory('/مقال'), directory('/%D9%85%D9%82%D8%A7%D9%84/'));
});

test('editorial status alone cannot release a route, previews need development mode', () => {
  assert.equal(registry.routes.length, 6);
  assert.equal(registry.href('services', 'svc-01', 'ar'), null);
  const token = ['services:svc-01:ar'];
  const options = { templates: ['services'], previews: token };
  for (const policy of [options, { releases: token }, { templates: ['services'] }]) {
    assert.deepEqual(createRegistry(provider, policy).staticPaths('services','ar'), []);
  }
  const dev = createRegistry(provider, { ...options, development: true });
  const service = dev.find('services','svc-01','ar');
  assert.equal(service.visibility, 'preview');
  assert.equal(metadata(service, service.entity, site).robots, 'noindex');
  assert.throws(() => createRegistry(provider, { releases: token.concat(token) }), /duplicate/);
});

test('isolated bilingual details, indexes, localized media, stable IDs and collisions', async () => {
  const raw = await loadLocalContent();
  const { services, products, projects, posts, categories, pages } = raw.entities;
  const copy = { status:'published', description:'Fixture' };
  const image = { src:'/logo/logo.png', translations:{ ar:{alt:'صورة'}, en:{alt:'PRIVATE'} } };
  const templates = ['services','products','projects','posts','categories','services-index','products-index'];
  for (const key of ['services','products']) {
    pages.push({ key, id:'list-' + key, translations:{ar:{...copy,title:key}} });
  }
  services[0].translations.en.slug = 'other';
  products[0].translations = { ar:{ ...copy, name:'Product', slug:'منتج' } };
  projects.push({id:'work-id', serviceIds:['svc-01'], media:[], translations:{ar:{...copy,title:'Project',slug:'project'}}});
  categories.push({id:'cat', translations:{ar:{ ...copy, name:'Category', slug:'general' }}});
  posts.push({id:'post', categoryId:'cat', featuredImage:image, translations:{
    ar:{status:'published',title:'Article',slug:'مقال',excerpt:'Excerpt',publishedAt:'2026-01-01',
      body:[{type:'paragraph',text:'Body'}],seo:{image}}, en:{status:'draft',title:'PRIVATE'},
  }});
  const data = await createContentProvider(() => raw);
  const releases = ['services:svc-01:en','services:svc-01:ar','products:prod-01:ar','products:prod-01:en',
    'posts:post:ar','posts:post:en','categories:cat:ar','projects:work-id:ar',
    'services-index:list-services:ar','products-index:list-products:ar'];
  const routes = createRegistry(data, { templates, releases });
  assert.equal(routes.routes.length, 14);
  assert.equal(routes.href('services-index','list-services','ar'), '/services/');
  assert.equal(routes.href('products-index','list-products','ar'), '/products/');
  assert.equal(routes.href('services','svc-01','en'), '/en/services/other/');
  assert.equal(routes.href('projects','work-id','ar'), '/work/project/');
  assert.equal(routes.href('categories','cat','ar'), '/blog/category/general/');
  assert.equal(routes.href('products','prod-01','ar'), directory('/products/منتج'));
  assert.equal(routes.href('products','prod-01','en'), null);
  assert.deepEqual(routes.staticPaths('posts','en'), []);
  assert.equal(routes.staticPaths('posts','ar')[0].params.slug,'مقال');
  const heads = linkTranslations(routes.routes.filter(r => r.slug).map(r =>
    metadata(r, r.entity, data.getSiteSettings(r.locale))));
  const article = heads.find(p => p.route.id === 'post');
  assert.equal(article.alt, 'صورة');
  assert.match(renderHead(article), /https:\/\/rowadi.com\/logo\/logo.png/);
  assert.deepEqual(article.alternates, []);
  assert.doesNotMatch(renderHead(article) + crawlFiles(heads)['sitemap.xml'], /PRIVATE/);
  const variants = heads.filter(h => h.route.id === 'svc-01');
  for (const variant of variants) {
    assert.deepEqual(variant.alternates.map(a => a.href), [variants[0].canonical, variants[1].canonical, variants[0].canonical]);
  }
  const duplicate = { ...data, getServices: lang => [...data.getServices(lang),data.getServices(lang)[0]] };
  assert.throws(() => createRegistry(duplicate, { templates, releases }), /Duplicate route/);
  services[0].translations.ar.slug = 'index';
  const reserved = await createContentProvider(() => raw);
  assert.throws(() => createRegistry(reserved, { templates, releases }), /Reserved/);
});

test('metadata precedence, safe serialization and noindex exclusions', () => {
  const defaults = { ...site, seo:{title:'Default',description:'Description'} };
  assert.equal(metadata(launch, {}, defaults).title, 'Default');
  assert.equal(metadata(launch, {name:'Name'}, defaults).title, 'Name');
  const page = metadata(launch, { title:'A', seo:{title:'B & "C"',ogTitle:'OG',robots:'noindex,follow'} }, defaults);
  assert.equal(page.ogTitle, 'OG');
  assert.match(renderHead(page), /<title>B &amp; &quot;C&quot;<\/title>/);
  assert.doesNotMatch(crawlFiles([page])['sitemap.xml'], /<loc>/);
  assert.throws(() => metadata(launch, {}, {seo:{}}), /Missing SEO/);
  for (const canonical of ['http://rowadi.com/','https://www.rowadi.com/','https://preview.pages.dev/',officialOrigin + '/home/']) {
    assert.throws(() => metadata(launch, {seo:{canonical}}, site), /canonical/);
  }
  const escaped = renderHead(metadata(launch, {}, {...site,brandMark:'</script><script>alert(1)'}));
  assert.doesNotMatch(escaped, /<\/script><script>/);
  assert.equal(metadata(launch, {}, site,true).robots,'noindex');
});

test('redirect normalization, collisions, loop, chain, self and target checks', () => {
  const rule = (source, destination) => ({ source,destination,type:301,enabled:true });
  const run = (...items) => exportRedirects(items, registry);
  assert.equal(run(rule('/old',officialOrigin + '/en')), '/old /en/ 301\n/old/ /en/ 301\n');
  assert.equal(run({ ...rule('/off','/'),enabled:false }), '');
  for (const path of ['/','/en','/home/','/en/home','/en/404.html','/robots.txt','/logo','/_astro/',
    '/launch','/services/x','/%68ome','/a/*','/a/:id']) assert.throws(() => run(rule(path,'/en/')));
  assert.throws(() => run(rule('/a','/'),rule('/%61/','/')), /Duplicate/);
  assert.throws(() => run(rule('/a',officialOrigin + '/a/')), /Self/);
  assert.throws(() => run(rule('/a','/b/'),rule('/b','/a')), /loop/);
  assert.throws(() => run(rule('/a','/b/'),rule('/b','/')), /chain/);
  for (const to of ['/home/','/unknown','https://unapproved.example/','javascript:alert(1)']) {
    assert.throws(() => run(rule('/old',to)));
  }
});

test('all generated heads, reciprocal links, approved schema and crawl files', () => {
  const urls = [officialOrigin + '/', officialOrigin + '/en/'];
  const expected = [['ar', urls[0]], ['en', urls[1]], ['x-default', urls[0]]];
  const links = source => [...source.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(m => m.slice(1));
  for (const route of registry.routes) {
    const path = route.path.slice(1);
    const html = read(path + (path.endsWith('.html') ? '' : 'index.html'));
    const head = html.split('</head>')[0];
    const live = route.kind === 'launch';
    const canonical = route.kind !== 'error';
    assert.doesNotMatch(head, /localhost|pages\.dev|www\.rowadi\.com|http:\/\/rowadi\.com/);
    assert.equal(head.match(/<title>/g)?.length,1);
    const tags = [...head.matchAll(/<meta (?:name|property)="([^"]+)"\s+content="([^"]*)"/g)];
    const names = tags.map(t => t[1]);
    assert.equal(new Set(names).size, names.length);
    for (const key of ['robots','description','og:title','og:type','og:description','twitter:card','twitter:title','twitter:description']) {
      assert(tags.some(t => t[1] === key && t[2].trim()),key);
    }
    const url = officialOrigin + route.path;
    assert.equal(tags.find(t => t[1] === 'robots')[2], live ? 'index,follow' : 'noindex');
    assert.equal(tags.find(t => t[1] === 'og:url')?.[2], canonical ? url : undefined);
    assert.equal((head.match(/rel="canonical"/g) ?? []).length, Number(canonical));
    if (canonical) assert(head.includes('rel="canonical" href="' + url + '"'));
    assert.deepEqual(links(head), live ? expected : []);
    const schemas = [...head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)];
    assert.equal(schemas.length, Number(live));
    if (live) {
      const data = JSON.parse(schemas[0][1]);
      assert.equal(data['@context'], 'https://schema.org');
      assert.deepEqual(data['@graph'].map(s => s['@type']), ['Organization','WebSite']);
      assert.equal(data['@graph'][1].publisher['@id'], data['@graph'][0]['@id']);
      assert.doesNotMatch(html, /href="\/(?:en\/)?(?:home|products|services|blog|work)\//);
    }
  }
  const xml = read('sitemap.xml');
  assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), urls);
  assert.deepEqual(links(xml), [...expected, ...expected]);
  assert.equal(read('robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + officialOrigin + '/sitemap.xml\n');
  assert(!existsSync('dist/_redirects'));
});
