import { defineConfig } from 'astro/config';
import tailwind from '@tailwindcss/vite';
import { officialOrigin } from './src/lib/seo/routes.mjs';
import launch from './scripts/launch.mjs';

export default defineConfig({
  site: officialOrigin,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  compressHTML: false,
  integrations: [launch],
  vite: {
    plugins: [tailwind()],
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/src/content/local/**'] } },
  },
});
