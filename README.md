# Rowadi

Run npm ci and npm run dev. Use npm run dev:en for English.
The launch page is at /, the site preview at /home/ and the error page at /404.html.
Other page directories are reserved.

- npm run build writes Arabic to dist.
- npm run build:en writes English to dist-en.
- Serve each output at its own root. Use npm run preview or npm run preview:en.
- Set VITE_SITE_ORIGIN to the applicable absolute origin before building to enable canonical links.
- npm test builds both versions and checks seven viewport sizes in installed Edge with external requests blocked. Set ONLINE=1 to allow live resources. Set BROWSER_CHANNEL=chrome to use installed Chrome.

Vite inserts src/partials and translates placeholders using src/locales.
Keep the launch page styles and scripts separate from site.css and site.js.
