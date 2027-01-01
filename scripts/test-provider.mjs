import assert from 'node:assert/strict';
import test from 'node:test';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadLocalContent } from '../src/lib/content/local.mjs';
import { createContentProvider } from '../src/lib/content/provider.mjs';

const raw = await loadLocalContent();
const provider = await createContentProvider();
const ids = records => records.map(r => r.id);

test('website packages preserve quote scope and filter drafts per language', async () => {
  const data = structuredClone(raw);
  for (const locale of ['ar','en']) {
    const offers = provider.getPackages(locale, { serviceId: 'svc-01' });
    assert.deepEqual(offers.map(p => p.features.length), [5,7,8,7]);
    assert.deepEqual(offers.map(p => p.options?.length), [4,3,3,undefined]);
    for (const offer of offers) assert.deepEqual(offer.pricing, {mode:'quote'});
  }
  data.entities.packages[0].translations.en.status = 'draft';
  const partial = await createContentProvider(() => data);
  assert.equal(partial.getPackages('en').length, 3);
  assert.equal(partial.getPackages('ar').length, 4);
  data.entities.packages = [];
  const empty = await createContentProvider(() => data);
  for (const locale of ['ar','en']) assert.deepEqual(empty.getPackages(locale), []);
});

test('local files, fixed menu labels, localized settings, UI, pages and services', async () => {
  for (const locale of ['ar','en']) {
    const ui = provider.getUIDictionary(locale);
    const site = provider.getSiteSettings(locale);
    assert.equal(site.brand, raw.settings.translations[locale].brand);
    assert.equal(site.contact.phone, raw.settings.contact.phone);
    assert(!('translations' in site));
    assert.equal(ui.common.openMenu, raw.ui[locale].common.openMenu);
    for (const key of ['salla','domains','hosting','templates']) assert.equal(ui.studioNav[key], raw.ui[locale].studioNav[key]);
    assert.equal(provider.getPageContent('home', locale).hero.headline, raw.entities.pages[0].translations[locale].hero.headline);
    assert.deepEqual(ids(provider.getServices(locale)), ['svc-01','svc-02','svc-03','svc-04']);
    const service = provider.getServiceById('svc-01', locale);
    assert.equal(service.title, raw.entities.services[0].translations[locale].title);
    assert.equal(provider.getServiceBySlug(service.slug, locale), service);
    assert.deepEqual(provider.getProducts(locale), []);
    assert.equal(provider.getProductBySlug('domains', locale), null);
    assert.deepEqual(provider.getTranslations('prod-01'), []);
    assert.deepEqual(ids(provider.getPackages(locale)), ['pkg-web-01','pkg-web-02','pkg-web-03','pkg-web-04']);
    for (const method of ['getProjects','getBlogPosts','getBlogCategories']) {
      assert.deepEqual(provider[method](locale), []);
    }
  }
  assert.equal(provider.getPageContent('unknown','ar'), null);
  assert.equal(provider.getServiceById('unknown','ar'), null);
  assert.deepEqual(provider.getTranslations('unknown'), []);
});

test('missing files, malformed JSON, fresh initialization and no query-time reads', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'rowadi-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = pathToFileURL(directory + sep);
  let loads = 0;
  const init = () => createContentProvider(() => {
    loads++;
    return loadLocalContent(root);
  });
  await assert.rejects(init(), /ENOENT.*pages\.json/);
  await cp(new URL('../src/content/local/', import.meta.url), new URL('content/local/', root), { recursive: true });
  await assert.rejects(init(), /ENOENT.*ar\.json/);
  await cp(new URL('../src/i18n/ui/', import.meta.url), new URL('i18n/ui/', root), { recursive: true });
  const before = await init();
  const file = new URL('content/local/pages.json', root);
  await writeFile(file, '{');
  for (let i = 0; i < 5; i++) assert(before.getPageContent('home','en'));
  assert.equal(loads, 3);
  await assert.rejects(init(), /Malformed JSON.*pages\.json/);
  await writeFile(file, '[{}]');
  await assert.rejects(init(), /Invalid entities/);
  await writeFile(file, '[]');
  assert.equal((await init()).getPageContent('home','ar'), null);
  assert(before.getPageContent('home','ar'));
});

function fixture() {
  const data = structuredClone(raw);
  const { services, packages, products, projects, posts, categories } = data.entities;
  packages.length = 0;
  services.reverse();
  services[0].translations.en = {status:'draft',title:'PRIVATE'};
  delete services[1].translations.en;
  const ar = {status:'published',name:'x',description:'x'};
  for (const [i, serviceId] of ['svc-04','svc-01'].entries()) {
    packages.push({id:'pkg-'+i, serviceId, order:2-i, availability:'available', pricing:{mode:'quote'},
      translations:{ar:{...ar,features:[]}}});
    projects.push({id:'project-'+i, serviceIds:[serviceId], media:[],
      translations:{ar:{status:'published',title:'x',description:'x'}}});
    categories.push({id:'cat-'+i, translations:{ar:{...ar,slug:'c-'+i}}});
  }
  for (const index of [0,3]) {
    products[index].translations.ar = {...ar,slug:'item-'+index};
  }
  const image = {src:'/logo/logo.png',translations:{ar:{alt:'x'},en:{alt:'PRIVATE'}}};
  products[0].media.push(image);
  for (const [id, date, categoryId] of [
    ['z','2026-02-01','cat-0'], ['b','2026-01-01','cat-1'], ['a','2026-01-01','cat-0'],
  ]) {
    posts.push({id,categoryId,featuredImage:image,translations:{
      ar:{status:'published',title:'x',excerpt:'x',slug:'مقال-'+id,publishedAt:date,
        body:[{type:'paragraph',text:'x'}],seo:{image}},
      en:{status:'draft',excerpt:'PRIVATE'},
    }});
  }
  data.redirects = [true,false].map((enabled,i) => ({source:'/old-'+i,destination:'/new',type:301,enabled}));
  return data;
}

test('exclude draft and missing translations, preserve independent slugs and availability', async () => {
  const data = fixture();
  data.entities.services[3].translations.en.slug = 'other';
  const p = await createContentProvider(() => data);
  assert.deepEqual(ids(p.getServices('en')), ['svc-01','svc-02']);
  assert.equal(p.getServiceById('svc-04','en'), null);
  assert.equal(p.getServiceBySlug('app-development','en'), null);
  assert.deepEqual(p.getTranslations('svc-04'), [{locale:'ar',slug:'maintenance-support'}]);
  assert.deepEqual(p.getTranslations('svc-01'), [{locale:'ar',slug:'web-development'},{locale:'en',slug:'other'}]);
  assert.deepEqual(ids(p.getPackages('ar')), ['pkg-1','pkg-0']);
  assert.deepEqual(ids(p.getPackages('ar',{serviceId:'svc-04'})), ['pkg-0']);
  assert.deepEqual(ids(p.getProjects('ar',{serviceId:'svc-01'})), ['project-1']);
  assert.deepEqual(ids(p.getProducts('ar',{availability:'coming-soon'})), ['prod-04']);
  assert.equal(p.getProductBySlug('item-0','ar').media[0].alt,'x');
  assert.deepEqual(p.getProducts('en'), []);
  assert.deepEqual(p.getRedirects(), [data.redirects[0]]);
  assert.doesNotMatch(JSON.stringify([p.getProducts('ar'),p.getServices('ar'),p.getBlogPosts('ar')]), /PRIVATE|translations/);
});

test('date order with stable ID ties, category and pagination boundaries', async () => {
  const p = await createContentProvider(fixture);
  assert.deepEqual(ids(p.getBlogPosts('ar')), ['z','a','b']);
  assert.deepEqual(ids(p.getBlogPosts('ar',{categoryId:'cat-0',offset:1,limit:1})), ['a']);
  assert.deepEqual(p.getBlogPosts('ar',{limit:0}), []);
  assert.deepEqual(p.getBlogPosts('ar',{offset:3}), []);
  assert.deepEqual(ids(p.getBlogPosts('ar',{offset:2,limit:10})), ['b']);
  assert.equal(p.getBlogPostBySlug('مقال-z','ar').seo.image.alt, 'x');
  assert.equal(p.getBlogPostBySlug('مقال-z','en'), null);
  assert.equal(p.getBlogCategoryBySlug('c-0','ar').id,'cat-0');
  assert.equal(p.getBlogCategoryBySlug('c-0','en'), null);
  assert.equal(p.getBlogCategories('ar').length,2);
});

test('reject invalid arguments and protect nested results from mutation', async () => {
  const data = fixture();
  const p = await createContentProvider(() => data);
  for (const locale of ['fr',null,undefined,'AR']) assert.throws(() => p.getServices(locale), /locale/);
  for (const opts of [null,[],{offset:-1},{limit:0.5},{limit:'1'},{categoryId:''},{other:true}]) {
    assert.throws(() => p.getBlogPosts('ar',opts), TypeError);
  }
  assert.throws(() => p.getProducts('en',{availability:'bad'}), TypeError);
  assert.throws(() => p.getPackages('ar',{serviceId:4}), TypeError);
  assert.throws(() => p.getServiceBySlug('../','ar'), TypeError);
  assert.throws(() => p.getTranslations(null), TypeError);
  assert.throws(() => p.getServices('ar').pop(), TypeError);
  assert.throws(() => p.getSiteSettings('ar').contact.phone = 'x', TypeError);
  assert.throws(() => p.getTranslations('svc-01')[0].slug = 'x', TypeError);
  assert.throws(() => p.getBlogPosts('ar')[0].body[0].text = 'changed', TypeError);
  data.entities.posts[0].translations.ar.body[0].text = 'changed';
  assert.equal(p.getBlogPosts('ar')[0].body[0].text,'x');
});

test('every source passes the same mandatory contracts before queries', async () => {
  for (const [change, reason] of [
    [d => delete d.ui.en.common.openMenu, /key mismatch/],
    [d => d.settings.tracking.ga4.enabled = true, /Invalid ga4/],
    [d => d.entities.services[0].id = 'svc-01', /duplicate ID/],
    [d => d.entities.posts[0].translations.ar.slug = 'مقال-b', /duplicate slug/],
    [d => d.entities.posts[0].categoryId = 'absent', /Unknown category/],
    [d => d.entities.categories[0].translations.ar.status = 'draft', /Category unavailable/],
    [d => d.entities.services[0].translations.ar.status = 'draft', /Service unavailable/],
    [d => delete d.entities.posts[0].translations.ar.title, /title/],
    [d => d.entities.posts[0].translations.ar.publishedAt = '2026-02-30', /Invalid date/],
    [d => delete d.entities.posts[0].featuredImage.translations.ar, /localized alt/],
    [d => d.entities.packages[0].pricing.mode = 'oops', /pricing/],
    [d => d.entities.products[0].translations.ar.seo = { robots:'bad' }, /robots/],
  ]) {
    const data = fixture();
    change(data);
    await assert.rejects(createContentProvider(() => data), reason);
  }
});
