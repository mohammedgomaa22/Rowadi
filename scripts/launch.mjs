import { mkdir, writeFile, copyFile, constants, unlink, rmdir } from 'node:fs/promises';
import { build } from 'vite';
import tailwind from '@tailwindcss/vite';
import { applyI18nToHtml } from './i18n.mjs';

// Temporary compatibility for the protected root entry. Never read a previous dist.
export async function launchFiles() {
  const files = new Map();
  for (const locale of ['ar', 'en']) {
    const result = await build({
      configFile: false,
      publicDir: false,
      logLevel: 'warn',
      plugins: [tailwind(), {
        name: 'launch-dictionary',
        transformIndexHtml: { order: 'pre', handler: html => applyI18nToHtml(html, locale) },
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
    },
  },
};

export const launchDev = {
  name: 'rowadi-launch-dev',
  enforce: 'pre',
  async configureServer(server) {
    const files = await launchFiles();
    const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', woff2: 'font/woff2' };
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
