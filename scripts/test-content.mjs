import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateSettings, validateEntities, validateRedirects } from '../src/lib/content/contracts.mjs';

const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const json = file => JSON.parse(read(file + '.json'));
const local = name => json('content/local/' + name);
const settings = local('settings');
const data = {
  pages: local('pages'), services: local('services'), products: local('products'),
  projects: local('projects'), packages: local('packages'),
  posts: local('blog/posts'), categories: local('blog/categories'),
};
validateSettings(settings);
validateEntities(data);
validateRedirects(local('redirects'));

// Compatibility checks can retire when the Vite dictionaries stop feeding the site.
assert.deepEqual(settings.social, json('social-links'));
const footer = read('partials/footer.html');
assert(footer.includes('tel:' + settings.contact.phone));
assert(footer.includes('href="' + settings.contact.whatsapp + '"'));
assert.deepEqual(data.services.map(s => s.key), ['web-development','ecommerce','app-development','maintenance-support']);
assert.deepEqual(data.products.map(p => p.type), ['salla-themes','domains','hosting','digital-templates']);
const cards = read('partials/home-services.html').match(/<article\b[\s\S]*?<\/article>/g);
assert.equal(cards.length, data.services.length);
data.services.forEach((service, i) => {
  assert.equal(service.order, i + 1);
  assert(cards[i].includes('id="service-' + service.artwork + '"'));
  const chips = [...cards[i].matchAll(/<li>\{\{t:homeServices\.(\w+)\}\}<\/li>/g)];
  assert.deepEqual(service.technologies, chips.map(match => match[1]));
});
for (const locale of settings.locales) {
  const old = json('locales/' + locale);
  const ui = json('i18n/ui/' + locale);
  const site = settings.translations[locale];
  const home = data.pages[0].translations[locale];
  assert.equal(home.status, 'published');
  assert.equal(site.brand, old.common.brandName);
  assert.equal(settings.brandMark, old.common.brandNameEn);
  assert.deepEqual({ ...home.hero, title: home.title, description: home.description }, old.home);
  assert.deepEqual({ ...site.footer, description: site.description, ...ui.footer }, old.footer);
  const section = { ...home.services, ...site.technologies, ...ui.homeServices };
  const nav = { ...ui.studioNav };
  data.services.forEach((service, i) => {
    const copy = service.translations[locale];
    assert.equal(copy.status, 'published');
    section[service.artwork + 'Copy'] = copy.summary;
    nav[['web','commerce','apps','support'][i]] = copy.title;
  });
  assert.deepEqual(section, old.homeServices);
  data.products.forEach((product, i) => {
    const label = ['salla','domains','hosting','templates'][i];
    assert.equal(product.availability, i === 3 ? 'coming-soon' : 'available');
    assert.equal(product.translations[locale].name, old.studioNav[label].split(' — ')[0]);
    if (i < 3) nav[label] = product.translations[locale].name;
  });
  assert.deepEqual(nav, old.studioNav);
  assert.deepEqual(ui.navigation, old.navigation);
  assert.deepEqual(ui.notFound, old.notFound);
  assert.deepEqual({ ...ui.common, brandName: site.brand, brandNameEn: settings.brandMark }, old.common);
}
console.log('Local contracts and AR/EN compatibility passed');

// Synthetic validation cases live only in memory.
function reject(change, reason, source = data, check = validateEntities) {
  const sample = structuredClone(source);
  change(sample);
  assert.throws(() => check(sample), reason);
}
reject(d => d.services[0].id = d.pages[0].id, /duplicate ID/);
reject(d => d.services[1].translations.ar.slug = d.services[0].translations.ar.slug, /duplicate slug/);
reject(d => d.products[0].translations.en.status = 'published', /description/);
reject(d => delete d.pages[0].translations.ar.hero.headline, /headline/);
reject(d => d.pages[0].translations.fr = {}, /Unexpected field/);
reject(d => d.services[0].translations.en.seo.canonical = 'javascript:void(0)', /HTTPS/);
reject(s => s.tracking.ga4.enabled = true, /Invalid ga4/, settings, validateSettings);
reject(s => s.tracking.gtm.script = 'x', /Unexpected field/, settings, validateSettings);
reject(s => s.social.x = 'http://example.org', /HTTPS/, settings, validateSettings);
const redirect = {source:'/a/', destination:'/b/', type:301, enabled:true};
validateRedirects([redirect]);
assert.throws(() => validateRedirects([{...redirect,destination:'/a'}]), /Self redirect/);
assert.throws(() => validateRedirects([{...redirect,destination:'//example.org'}]), /local path/);

const sample = structuredClone(data);
const published = {status:'published',name:'x',description:'x'};
sample.packages.push({id:'test-a', serviceId:data.services[3].id, order:1, availability:'available',
  pricing:{mode:'quote'}, translations:{ar:{...published,features:[]},en:{status:'draft'}}});
sample.categories.push({id:'test-b', translations:{ar:{...published,slug:'x'}}});
const image = {src:'/logo/logo.png', translations:{ar:{alt:'x'}}};
sample.posts.push({id:'test-c', categoryId:'test-b', featuredImage:image, translations:{ar:{
  status:'published', title:'x', slug:'مثال', excerpt:'x', publishedAt:'2026-01-01', body:[{type:'paragraph',text:'x'}],
}}});
sample.projects.push({id:'test-d',serviceIds:[data.services[0].id],media:[image],
  translations:{ar:{status:'published',title:'x',description:'x'}}});
validateEntities(sample);
reject(d => d.packages[0].serviceId = 'missing', /Unknown service/, sample);
reject(d => d.posts[0].categoryId = 'missing', /Unknown category/, sample);
reject(d => d.categories[0].translations.ar.status = 'draft', /Category unavailable/, sample);
reject(d => d.posts[0].translations.ar.body[0].text = '<script>', /plain text/, sample);
reject(d => delete d.posts[0].featuredImage.translations.ar, /localized alt/, sample);
reject(d => d.posts[0].translations.ar.updatedAt = '2025-02-30', /Invalid date/, sample);
reject(d => d.projects[0].serviceIds = ['missing'], /Unknown service/, sample);
reject(d => d.services[0].translations.ar.status = 'draft', /Service unavailable/, sample);
reject(d => d.services[3].translations.ar.status = 'draft', /Service unavailable/, sample);
for (const mode of ['fixed','starting','recurring']) {
  sample.packages[0].pricing = {mode, amount:0, currency:'EGP'};
  if (mode === 'recurring') sample.packages[0].pricing.interval = 'month';
  validateEntities(sample);
}
reject(d => d.packages[0].pricing.currency = 'BAD', /currency/, sample);
reject(d => delete d.packages[0].pricing.interval, /interval/, sample);
reject(d => d.packages[0].pricing.amount = -1, /amount/, sample);
console.log('Publication, pricing, media, tracking, redirects and relationship checks passed');
