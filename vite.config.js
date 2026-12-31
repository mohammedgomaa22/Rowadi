import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { renderFooterSocial } from './scripts/footer-social.mjs';
import { applyI18nToHtml, getBuildLocale } from './scripts/i18n.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Temporary absolute origin so Vite does not try to read on-disk directories (EISDIR). */
const CLEAN_URL_ORIGIN = 'https://rowadi.invalid';

const CLEAN_HREF_RE =
  /(\b(?:href)=["'])(\/(?:home|about|contact|privacy|services|products|work|en)(?:\/[\w-]*)*\/?|\/)(["'])/g;

const THEME_BOOTSTRAP = `<script>(function(){try{var k='rowadi-theme';var t=localStorage.getItem(k);document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light');}catch(e){document.documentElement.setAttribute('data-theme','light');}})();</script>`;

function readPartial(name) {
  return readFileSync(resolve(__dirname, `src/partials/${name}`), 'utf8');
}

function isSiteHtml(html) {
  return html.includes('data-layout=') || html.includes('site-body');
}

function htmlPartialsPlugin() {
  return {
    name: 'rowadi-html-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('data-layout=')) return html;

        return html
          .replace('<div data-layout="studio-header"></div>', () => readPartial('studio-header.html'))
          .replace('<div data-layout="home-services"></div>', () => readPartial('home-services.html'))
          .replace(/<div\s+data-layout="header"\s*><\/div>/g, () => readPartial('header.html'))
          .replace(/<div data-layout="footer"( data-footer-cta)?><\/div>/g, (_placeholder, showCta) =>
            readPartial('footer.html')
              .replace('<!-- footer-cta -->', () => showCta ? readPartial('footer-cta.html') : '')
              .replace('<!-- footer-social -->', () => renderFooterSocial())
          );
      },
    },
  };
}

function htmlI18nPlugin(locale) {
  return {
    name: 'rowadi-html-i18n',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!isSiteHtml(html) && !html.includes('{{t:')) return html;
        return applyI18nToHtml(html, locale);
      },
    },
  };
}

function themeBootstrapPlugin() {
  return {
    name: 'rowadi-theme-bootstrap',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!isSiteHtml(html)) return html;
        if (html.includes('rowadi-theme')) return html;
        return html.replace(/<head([^>]*)>/i, `<head$1>\n  ${THEME_BOOTSTRAP}`);
      },
    },
  };
}

function protectCleanUrlsPlugin() {
  return {
    name: 'rowadi-protect-clean-urls',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(CLEAN_HREF_RE, `$1${CLEAN_URL_ORIGIN}$2$3`);
      },
    },
  };
}

function restoreCleanUrlsPlugin() {
  return {
    name: 'rowadi-restore-clean-urls',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.split(CLEAN_URL_ORIGIN).join('');
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const locale = getBuildLocale(mode);

  return {
    plugins: [
      tailwindcss(),
      htmlPartialsPlugin(),
      htmlI18nPlugin(locale),
      themeBootstrapPlugin(),
      protectCleanUrlsPlugin(),
      restoreCleanUrlsPlugin(),
    ],
    server: {
      open: true,
    },
    preview: {
      open: '/home/',
    },
    build: {
      outDir: locale === 'en' ? 'dist-en' : 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          homePage: resolve(__dirname, 'home/index.html'),
          notFoundPage: resolve(__dirname, '404.html'),
        },
      },
    },
  };
});
