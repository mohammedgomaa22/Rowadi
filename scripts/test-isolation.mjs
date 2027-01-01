import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';

// Use an isolated project copy with access to this project's installed tooling.
mkdirSync('.astro', { recursive: true });
const root = mkdtempSync(resolve('.astro', 'isolation-'));
const read = file => readFileSync(join(root, file), 'utf8');
const write = (file, value) => writeFileSync(join(root, file), value);
function build() {
  execFileSync(process.execPath, [resolve('node_modules/astro/bin/astro.mjs'), 'build'], {
    cwd: root, env: { ...process.env, ROWADI_DEV_ORIGIN: 'https://preview.pages.dev', VITE_SITE_ORIGIN: 'https://preview.pages.dev', ASTRO_TELEMETRY_DISABLED: '1' }, stdio: 'inherit',
  });
  const paths = globSync('dist/**/*', { cwd: root }).filter(f => /\.(html|js|css|png|woff2|xml|txt)$/.test(f));
  return Object.fromEntries(paths.map(f => [f,createHash('sha256').update(readFileSync(join(root,f))).digest('hex')]));
}

try {
  for (const path of ['astro.config.mjs','package.json','src','public','scripts','index.html']) {
    cpSync(path, join(root,path), { recursive: true });
  }
  const before = build();
  assert.doesNotMatch(read('dist/index.html') + read('dist/home/index.html') + read('dist/sitemap.xml'), /preview\.pages\.dev/);
  mkdirSync(join(root,'docs'));
  const tokens = 'filter p-0 bg-red-700 mt-[845px] z-[77777]';
  for (const file of ['docs/probe.md','AGENTS.md','scripts/test-probe.mjs']) write(file, '// ' + tokens);
  write('dist/stale.html','unexpected');
  const after = build();
  assert.deepEqual(after, before, 'Non-presentation files changed output or stale files survived');
  const edit = (path, change) => {
    const data = JSON.parse(read(path));
    change(data);
    write(path, JSON.stringify(data));
  };
  edit('src/content/local/pages.json', pages => {
    pages[0].translations.en.hero.headline = 'PROVIDER_PROBE & ' + tokens;
  });
  edit('src/content/local/products.json', products => {
    products[0].translations.en.description = 'PRIVATE_DRAFT_PROBE';
  });
  edit('src/content/local/settings.json', settings => {
    settings.social.whatsapp = settings.contact.whatsapp;
    settings.social.github = 'https://github.com/example?x=1&y=2';
  });
  const result = build();
  assert.match(read('dist/en/home/index.html'), /PROVIDER_PROBE &amp;/);
  assert.doesNotMatch(read('dist/home/index.html'), /PROVIDER_PROBE/);
  assert.match(read('dist/home/index.html'), /class="footer-social".*?[\s\S]*href="https:\/\/github.com\/example\?x=1&amp;y=2"/);
  assert.match(read('dist/home/index.html'), /class="footer-round footer-social__link" href="https:\/\/wa\.me\/201026053956"[^>]*aria-label="WhatsApp"/);
  for (const file of Object.keys(result)) {
    if (/\.(html|js)$/.test(file)) assert.doesNotMatch(read(file), /PRIVATE_DRAFT_PROBE/);
    if (!file.endsWith('.html') || ['dist/index.html','dist/en/index.html'].includes(file.replaceAll('\\','/'))) {
      assert.equal(result[file], before[file], file);
    }
  }
  console.log('Reproducibility, Tailwind isolation, launch, localized provider edits, social links and draft isolation passed');
  // Exercise Astro getStaticPaths only in the disposable project.
  const siteFile = 'src/lib/content/site.mjs';
  write(siteFile, read(siteFile).replace('createRegistry(content)',
    "createRegistry(content, { templates:['services'], releases:['services:svc-01:ar'] })"));
  mkdirSync(join(root,'src/pages/services'));
  write('src/pages/services/[slug].astro', `---
import { registry, seoPages } from '../../lib/content/site.mjs';
import SeoHead from '../../components/SeoHead.astro';
export function getStaticPaths() {
  return registry.staticPaths('services', 'ar');
}
const { route } = Astro.props;
const page = seoPages().find(p => p.route.path === route.path);
---
<html lang="ar" dir="rtl"><head><SeoHead page={page} /></head><body>{route.entity.title}</body></html>`);
  edit('src/content/local/services.json', items => { items.find(item => item.id === 'svc-01').translations.ar.slug = 'خدمة'; });
  const service = JSON.parse(read('src/content/local/services.json')).find(s => s.id === 'svc-01');
  const slug = service.translations.ar.slug;
  const dynamic = build();
  assert.equal(Object.keys(dynamic).filter(file => file.endsWith('.html')).length, 7);
  assert(read('dist/services/' + slug + '/index.html').includes(service.translations.ar.title));
  assert(read('dist/sitemap.xml').includes('/services/' + encodeURIComponent(slug) + '/</loc>'));
  assert.doesNotMatch(read('dist/sitemap.xml'), /\/en\/services\//);
  console.log('Isolated Astro getStaticPaths and single-translation release passed');
} finally {
  rmSync(root, { recursive: true, force: true });
}
