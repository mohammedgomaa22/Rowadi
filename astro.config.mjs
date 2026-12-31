import { defineConfig } from 'astro/config';
import tailwind from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import launch, { launchDev } from './scripts/launch.mjs';

const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production';
export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  compressHTML: false,
  integrations: [launch],
  vite: {
    plugins: [launchDev, tailwind()],
    define: { 'import.meta.env.VITE_SITE_ORIGIN': JSON.stringify(loadEnv(mode, process.cwd(), 'VITE_SITE_ORIGIN').VITE_SITE_ORIGIN || '') },
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/src/content/local/**'] } },
  },
});
