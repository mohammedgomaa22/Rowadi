import { glob, readFile, mkdir, writeFile, copyFile, constants, unlink, rmdir } from 'node:fs/promises';
import { renderHead, crawlFiles } from '../src/lib/seo/head.mjs';
import { exportRedirects } from '../src/lib/seo/redirects.mjs';
import { build } from 'vite';
import tailwind from '@tailwindcss/vite';
import { applyI18nToHtml } from './i18n.mjs';

// Temporary compatibility for the protected root entry. Never read a previous dist.
export async function launchFiles(development = false) {
  const { registry, content, seoPages } = await import('../src/lib/content/site.mjs');
  const pages = seoPages(development);
  const files = new Map(Object.entries(crawlFiles(pages, development)));
  const redirects = exportRedirects(content.getRedirects(), registry);
  if (redirects && !development) files.set('_redirects', redirects);
  for (const locale of ['ar', 'en']) {
    const page = pages.find(p => p.route.kind === 'launch' && p.route.locale === locale);
    const result = await build({
      configFile: false,
      publicDir: false,
      logLevel: 'warn',
      plugins: [tailwind(), {
        name: 'launch-dictionary',
        transformIndexHtml: { order: 'pre', handler: html =>
          applyI18nToHtml(html, locale).replace('</head>', () => renderHead(page, true) + '\n</head>') },
      }],
      build: { write: false, assetsDir: 'launch' },
    });
    for (const item of result.output) {
      const name = item.fileName === 'index.html' && locale === 'en' ? 'en/index.html' : item.fileName;
      const bytes = Buffer.from(item.type === 'chunk' ? item.code : item.source);
      if (files.has(name) && !files.get(name).equals(bytes)) throw new Error('Launch asset collision: ' + name);
      files.set(name, bytes);
    }
  }
  for (const name of ['index.html','en/index.html']) {
    if (!files.has(name)) throw new Error('Missing ' + name);
  }
  return files;
}

export default {
  name: 'rowadi-launch',
  hooks: {
    'astro:config:setup'({ command, updateConfig }) {
      const development = command === 'dev';
      updateConfig({ vite: {
        plugins: development ? [launchDev] : [],
        define: { __ROWADI_DEVELOPMENT__: JSON.stringify(development) },
      } });
    },
    async 'astro:build:done'({ dir }) {
      // Match the nested error document convention on static hosts.
      const englishError = new URL('en/404/index.html', dir);
      await copyFile(englishError, new URL('en/404.html', dir), constants.COPYFILE_EXCL);
      await unlink(englishError);
      await rmdir(new URL('en/404/', dir));
      for (const [name, bytes] of await launchFiles()) {
        const target = new URL(name, dir);
        await mkdir(new URL('.', target), { recursive: true });
        await writeFile(target, bytes, { flag: 'wx' });
      }
      const { registry, seoPages } = await import('../src/lib/content/site.mjs');
      const expected = new Set(registry.routes.map(({ path }) =>
        decodeURIComponent(path.slice(1)) + (path.endsWith('/') ? 'index.html' : '')));
      for await (const entry of glob('**/*.html', { cwd: dir })) {
        if (!expected.delete(entry.replaceAll('\\', '/'))) throw new Error('Unapproved HTML file ' + entry);
      }
      // A production build must contain exactly the approved static metadata.
      for (const page of seoPages()) {
        const path = page.route.path;
        const file = path.slice(1) + (path.endsWith('/') ? 'index.html' : '');
        const html = await readFile(new URL(file, dir), 'utf8');
        const head = html.split('</head>')[0].replaceAll('\r','');
        if (!head.includes(renderHead(page, page.route.kind === 'launch')) ||
            (head.match(/<title>/g) ?? []).length !== 1 ||
            (head.match(/rel="canonical"/g) ?? []).length !== Number(Boolean(page.canonical)) ||
            (head.match(/name="(description|robots)"/g) ?? []).length !== 2) {
          throw new Error('Unexpected static SEO for ' + path);
        }
      }
      if (expected.size) throw new Error('Missing pages ' + [...expected].join(', '));
    },
  },
};

const launchDev = {
  name: 'rowadi-launch-dev',
  enforce: 'pre',
  async configureServer(server) {
    const files = await launchFiles(true);
    const types = { xml: 'application/xml', txt: 'text/plain', html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', woff2: 'font/woff2' };
    server.middlewares.use((req, res, next) => {
      const path = req.url.split('?')[0].slice(1);
      if (path === 'en/404.html') req.url = '/en/404/';
      const file = path === '' || path === 'en/' ? path + 'index.html' : path;
      if (!files.has(file)) return next();
      res.setHeader('Content-Type', types[file.split('.').pop()] || 'application/octet-stream');
      res.end(files.get(file));
    });
  },
};
