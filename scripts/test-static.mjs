import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { preview } from 'astro';
import { createContentProvider } from '../src/lib/content/provider.mjs';

const read = file => readFileSync(file, 'utf8');
const provider = await createContentProvider();
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
assert.equal(hash('index.html'), 'dae4ce7ec5417675eed2bb400f8d6a73ff6df4e7de8cbda16232771e4ebf1f43');
for (const name of ['logo','favicon']) assert.equal(hash('dist/logo/' + name + '.png'), hash('public/logo/' + name + '.png'));
const escaped = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll("'",'&#39;').replaceAll('"','&quot;');
const pages = ['index.html','home/index.html','404.html'];
assert.deepEqual(globSync('dist/**/*.html').map(p => p.replaceAll('\\','/')).sort(),
  pages.flatMap(file => ['dist/' + file, 'dist/en/' + file]).sort());

for (const locale of ['ar','en']) {
  const en = locale === 'en';
  const dir = en ? 'dist/en/' : 'dist/';
  const home = provider.getPageContent('home',locale);
  const site = provider.getSiteSettings(locale);
  const ui = provider.getUIDictionary(locale);
  const launch = JSON.parse(read('src/locales/' + locale + '.json')).launch;
  for (const file of pages) {
    const html = read(dir + file);
    assert(html.includes('lang="' + locale + '" dir="' + (en ? 'ltr' : 'rtl') + '"'));
    assert.doesNotMatch(html, /\{\{t:|data-layout=|rowadi\.invalid|astro-island|href="https?:\/\/localhost/);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    assert.equal(html.match(/<script type="module"/g)?.length, 1);
    const meta = file === 'index.html' ? launch : file === '404.html' ? ui.notFound : home;
    assert(html.includes('<title>' + escaped(meta.title) + '</title>'));
    assert(html.includes('content="' + escaped(meta.description) + '"'));
    if (meta === launch) {
      assert.doesNotMatch(html, /noindex|\/_astro\/|hero-scene|home-services/);
      for (const token of ['id="preloader"', 'href="#main-content"', 'aos@2.3.1', 'wa.me/', 'src="/launch/']) assert(html.includes(token));
      continue;
    }
    assert.match(html, /name="robots" content="noindex"/);
    assert(html.includes('href="' + (en ? '/en/home/' : '/home/') + '"'));
    assert(html.includes('href="tel:' + site.contact.phone + '"'));
    assert(html.includes('href="' + site.contact.whatsapp + '"'));
    for (const key of ['salla','domains','hosting','templates']) assert(html.includes(escaped(ui.studioNav[key])));
    if (meta === home) {
      for (const text of [...Object.values(home.hero), ...Object.values(home.services), site.footer.ctaEyebrow, site.footer.ctaHeading, site.footer.ctaAccent, site.description]) {
        assert(html.includes(escaped(text)), text);
      }
      assert.equal(html.match(/<article id="service-/g)?.length, 4);
      let previous = -1;
      for (const service of provider.getServices(locale)) {
        const start = html.indexOf('<article id="service-' + service.artwork + '"');
        assert(start > previous);
        previous = start;
        const card = html.slice(start,html.indexOf('</article>',start));
        for (const text of [service.title,service.summary,...service.technologies.map(k => site.technologies[k])]) {
          assert(card.includes(escaped(text)), text);
        }
        assert.deepEqual([...card.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]),
          service.technologies.map(key => escaped(site.technologies[key])));
        assert(card.includes('<svg'));
      }
    }
  }
}

let refs = 0;
for (const file of globSync('dist/**/*.{html,js,css}')) {
  const source = read(file);
  assert.doesNotMatch(source, /node:fs|createContentProvider|loadLocalContent|src\/content\/local|"translations":/);
  if (file.includes('launch') && file.endsWith('.js')) {
    assert.match(source, /global-utils\.v2\.js/);
    assert.doesNotMatch(source, /hero-scene|services-animations/);
  }
  const pattern = file.endsWith('.html') ? /(?:href|src)="([^"]+)"/g :
    file.endsWith('.css') ? /url\(["']?([^"')]+)["']?\)/g : /["']((?:\.\/|\/_astro\/)[\w.-]+\.(?:js|css))["']/g;
  for (const [,url] of source.matchAll(pattern)) {
    if (file.endsWith('.html') && url.startsWith('#') && url !== '#top') {
      assert(source.includes('id="' + url.slice(1) + '"'), file + ' → ' + url);
    }
    if (/^(?:[a-z]+:|#|\/\/)/i.test(url)) continue;
    const path = url.split(/[?#]/)[0];
    const target = join(path.startsWith('/') ? 'dist' : dirname(file), path, path.endsWith('/') ? 'index.html' : '');
    assert(existsSync(target), file + ' → ' + target);
    refs++;
  }
}
const server = await preview({server:{host:'127.0.0.1'}, logLevel:'error'});
try {
  for (const path of ['/', '/en/', '/home/', '/en/home/', '/404.html', '/en/404.html', '/robots.txt', '/sitemap.xml', '/missing/', '/en/missing/', '/missing.js']) {
    const response = await fetch('http://127.0.0.1:' + server.port + path, {redirect:'manual'});
    assert.equal(response.status, path.includes('missing') ? 404 : 200, path);
    const html = await response.text();
    if (path.includes('missing')) assert.match(html, /not-found__title/);
    else assert.equal(html, read('dist' + path + (path.endsWith('/') ? 'index.html' : '')));
  }
} finally {
  await server.stop();
}
console.log('Static bilingual routes, launch isolation, content, HTTP and', refs, 'local references passed');
