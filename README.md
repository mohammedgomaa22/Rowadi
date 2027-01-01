# Rowadi

## Safe development

Check `git status -sb` first. Use `git switch develop` for active work. Keep `main` for approved production releases only. Never commit, push, merge or deploy without explicit owner approval. A push to main can publish the website. Preserve the Cloudflare Pages production branch `main`, build command `npm run build` and output directory `dist`. Do not change Cloudflare, DNS or domain settings as part of development.

## Local commands

Run from the repository root with Node.js >=22.23.4 and npm >=9.6.5 (tested on Node 26.13.0 and npm 11.20.0).

- `npm ci` installs the locked dependencies.
- `npm run dev` serves both languages. Restart after editing local JSON or launch sources because the provider and launch output are cached in memory.
- `npm run build` generates the complete static site in `dist/`. Publish only this directory at the host root.
- `npm run preview` serves that build. The unified commands replace `dev:en`, `build:en` and `preview:en`. A previous `dist-en/` is unused.

| Document | Arabic RTL | English LTR |
| --- | --- | --- |
| Protected Coming Soon | / | /en/ |
| Home preview | /home/ | /en/home/ |
| Error document | /404.html | /en/404.html |

Use trailing slashes for directory links. The home language control links the two previews. Unavailable destinations remain disabled. Both previews and error documents emit `noindex` in HTML. Only the two Coming Soon pages are indexable. Production uses https://rowadi.com. Set ROWADI_DEV_ORIGIN in the process environment only for development. The build ignores preview origins. See [SEO and release rules](docs/content.md) before changing routes.

In local dev and preview, slashless directory requests return 404. Missing pages (including English paths) and missing assets return HTTP 404 with Arabic fallback. Direct error files return 200 in preview. In dev the Arabic error document returns 404 and the English alias returns 200. [Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/) should use the closest 404.html. Read-only checks against the existing 00.04 deployment returned 308 for /home, /en and /en/home to their slash forms, and for both 404.html paths to extensionless URLs. Unknown paths returned localized HTTP 404. Repeat on the approved deployment of 00.05 before relying on these host behaviors.

## Architecture

The [foundation review](docs/foundation-review.md) records the 00.07 checks, outstanding decisions and recommended sequencing for the [CMS proposal](docs/cms-architecture.md). The current build uses local JSON. No administrative or publishing backend is installed.

Astro Static owns routing and builds with Vite internally. The former custom Vite MPA and partial expansion have been retired. No SSR adapter or framework hydration is required.

- `src/pages/` supplies home and error routes. `src/layouts/SiteLayout.astro` sets language, metadata and early theme selection. `src/components/` renders shared presentation and SVG artwork.
- `src/lib/content/site.mjs` reads the validated provider at build time. See [content ownership](docs/content.md). Keep Node modules out of `src/js/`. Home uses `home.js` and errors use `site.js`.
- `src/css/home.css` includes `site.css`. Tailwind v4 uses `source(none)` and explicit presentation sources in `site.css` and `main.css`. Register new utility-bearing scripts there. Keep shared base CSS compatible with launch.
- `astro.config.mjs` registers temporary launch compatibility in `scripts/launch.mjs`. Vite compiles protected `index.html` in memory per language using `scripts/i18n.mjs`, `src/locales/`, `main.css` and `main.js`. Dev serves this snapshot. Build writes the two entries and shared launch assets under `launch/` separately from `_astro/`. Fonts may exist in both asset trees. English error output moves to `en/404.html`. Collisions fail the build. No previous output is needed.

## Verification

Run in order with installed Edge. Use `BROWSER_CHANNEL=chrome` for installed Chrome where supported. Browser checks normally block external resources, so verify live fonts and CDNs separately.

```sh
node scripts/test-content.mjs
node scripts/test-provider.mjs
npm run lint
npm test
node scripts/test-home.mjs
node scripts/test-services.mjs
npm run test:isolation
```

The three browser suites cover 42 route and viewport combinations, 32 home combinations and 28 services combinations. They include themes, keyboard and drawer behavior, motion, WebGL and fallbacks. `npm test` also builds and checks static HTML, HTTP status, local references and launch isolation. Run `node scripts/test-seo.mjs` after building for the SEO and route subset included in `npm test`. The isolation suite rebuilds a disposable copy under `.astro/` to check repeatability, Tailwind exclusions, translated edits, social links, draft containment and a temporary localized getStaticPaths release.
