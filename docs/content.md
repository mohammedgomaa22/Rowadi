# Rowadi content contracts and provider · 00.05

Run `node scripts/test-content.mjs` at the repository root. The executable contracts in `src/lib/content/contracts.mjs` operate on supplied objects only. Tests read local files. Astro renders approved fields into static HTML.

## Ownership and transition

Astro loads managed content and UI through src/lib/content/site.mjs for both home and error pages. Social links come from settings.json and appear only when configured. The protected launch template alone still needs src/locales/{ar,en}.json (launch keys only). Keep its embedded branding and contact details independent until launch replacement is approved.

- Developer UI in `src/i18n/ui/{ar,en}.json` holds controls, accessibility, fixed menu labels, footer labels, service actions and 404 messages including its existing metadata. Add loading, validation, pagination and other controls when their approved copy exists.
- Shared editorial data in `src/content/local` includes only public business information. No customer inquiries, credentials, deployment origin or hooks. The same catalog serves Egypt and Gulf markets. Currency never follows UI language automatically.
- Keep fixed menu destinations and section structure in code. Bind entity labels by ID. The full digital templates menu label stays in UI to preserve the existing punctuation and capitalization. The product name excludes the availability suffix. The drawer descriptor reuses the hero eyebrow. Footer description reuses site description. No CSS, HTML, script, layout configuration or artwork markup in data.
- Launch remains at / and the site preview at /home/. Publishing a translation here describes copy readiness only. It grants no route, indexing or deployment. Published service summaries can appear on home without a detail page. Product names may appear as static menu labels while product pages remain drafts. Do not expose draft details or derive links from availability.

## Local records

Collections are arrays. IDs are permanent, globally unique lower-case ASCII tokens with hyphen separators, unrelated to translated names or editable slugs. Never recycle them. Each entity has `translations` keyed by ar and/or en. Each included translation requires a draft or published status. A draft can omit its editorial fields, but supplied values and references must be valid. Omit unfinished nested blocks until complete. Published translations require the localized fields below. Optional SEO overrides apply per translation.

| File | Shared fields | Published translation |
| --- | --- | --- |
| settings.json | Singleton with defaultLocale ar, locales ar/en, brandMark, contact (international phone, WhatsApp URL, optional email), social HTTPS links, tracking | Both locales require brand, description, footer (brandBlurb, ctaEyebrow, ctaHeading, ctaAccent), technology labels, seo defaults |
| pages.json | id, key (home, services or products) | title, description. Home also requires hero (eyebrow, headline, headlineAccent, text, start, explore, value1–4), services (eyebrow, heading, accent, description) |
| services.json | id, unique key, positive order, technologies, artwork key mapped to existing SVG | title, summary, slug, optional detailed description |
| packages.json | id, serviceId, positive order, availability, pricing required for publication | name, description, features array. Optional tagline, featureLabel, note, cta and paired optionLabel/options. Support uses the maintenance service ID |
| products.json | id, type (salla-themes, domains, hosting, digital-templates), availability, media array, optional pricing | name, description, slug |
| projects.json | id, serviceIds array with a service for publication, media array, optional HTTPS url | title, description, optional slug |
| blog/categories.json | id | name, slug, description |
| blog/posts.json | id, one categoryId and featuredImage required for publication | title, slug, excerpt, body, publishedAt, optional updatedAt |
| redirects.json | source, destination, type, enabled | No translations. Use explicit paths for each locale |

The four service keys are web-development, ecommerce, app-development and maintenance-support. Technology tokens match the approved chips. WooCommerce denotes the WordPress commerce stack. Do not add an extra chip. Empty arrays mean no approved records. Available, coming-soon and unavailable are commercial states (lower-case tokens). A published coming-soon announcement is possible. An available product can still have an incomplete translation.

Pricing is one of quote (mode only), fixed or starting (nonnegative finite amount in major units plus upper-case ISO currency), or recurring (same amount and currency plus month/year interval). Omit unknown product pricing. Never infer a quote or zero price. A package can publish only with its service published in that language.

The home preview displays available website quotes (svc-01) only. Its optional localized packages block contains heading, description, help, closing, message, contact and note. Omit the section when no matching offers or section copy exist. Keep optional extras separate from included features. Run `node scripts/test-packages.mjs` after building.

Media uses src (root-relative asset path or HTTPS URL), optional positive integer width and height, translations with nonempty alt and optional caption for each published use. Reuse one asset across languages. Validate actual assets and delivery policies before publication. No upload backend here.

Use a small portable array of plain text blocks for article bodies. Initial types are paragraph and heading, each with text. Structured JSON can be mapped to a future editor while limiting renderable nodes. Markdown is portable and convenient for developers but needs parsing and raw markup restrictions. Sanitized HTML requires ongoing sanitizer and editor compatibility work. Defer editor, richer nodes and renderer. Escape by context during rendering even after validation. Dates are calendar dates YYYY-MM-DD. Update only for meaningful changes, never before publication. Category must be published in the post locale.

## Routing, SEO and safety

- Arabic uses the default root, English /en/. Join translations by ID. Never fill English URLs with Arabic text. Skip absent and draft translations. Reject incomplete published data. Generate reciprocal hreflang only between published routable variants.
- Slugs are one NFC lower-case Unicode segment with letters or numbers separated by single hyphens. Reject reserved category, page, tag and author. Check uniqueness by collection and locale including drafts. The registry also checks final paths and identities.
- Redirects use root-relative paths without queries or fragments, or HTTPS destinations. Allow 301/302/307/308 and boolean enabled. Reject duplicate sources and local self redirects after decoding and trimming trailing slashes. See release rules below for static export.
- SEO fields are optional title, description, canonical (approved HTTPS exception only), robots (index/noindex paired with follow/nofollow), ogTitle, ogDescription and image (media contract). Prefer localized overrides, then entity title/name and description/summary/excerpt, then localized site defaults and brand/description. OG falls back to resolved text and global image. Omit missing images. Generate self canonical from configured origin and path by default. Environment restrictions override editorial indexing. Keep 404 and previews out of search.
- Do not store arbitrary JSON-LD.
- Tracking entries are ga4 (G- identifier), gtm (GTM- container), searchConsole (verification token only), metaPixel (numeric string). Each requires boolean enabled. An ID is mandatory when enabled. Syntax checks do not prove ownership. All are disabled. Later restrict provider code to developer templates, verify consent and market privacy requirements, and prevent duplicate tags through GTM. Search verification belongs in static metadata.

## Build-time content provider

From the repository root run `node scripts/test-provider.mjs` as well as the compatibility tests. Only import this API in Node build code. Browser modules remain independent.

```js
import { createContentProvider } from './src/lib/content/provider.mjs';
const content = await createContentProvider();
const home = content.getPageContent('home', 'ar');
const services = content.getServices('en');
const menu = content.getUIDictionary('ar').studioNav;
```

- `src/lib/content/local.mjs` reads the nine JSON files listed above under `src/content/local/` and both `src/i18n/ui/` dictionaries once per initialization. Paths resolve against the module. Missing or malformed inputs throw with the file path. Empty arrays are valid.
- `src/lib/content/contracts.mjs` validates the complete input including relationships, translated fields, dates, media, pricing, SEO, tracking, UI key parity and redirect definitions.
- `src/lib/content/provider.mjs` clones the input, validates before exposure, selects published records per locale and indexes slugs and published language relationships. Each record combines shared and translated fields without a translations bag. Nested media and SEO images have localized alt and optional caption. Records and shared arrays are deeply frozen. Filtered lists are independent arrays. Copy before editing.
- `scripts/test-provider.mjs` tests real inputs, temporary files and alternate in-memory data. No fixture enters the production catalog.

### Query reference

Every locale argument requires exactly ar or en, including Arabic. There is no fallback. Missing or unpublished single records return null. Empty lists return []. Arguments with invalid IDs, slugs, locales, filters or pagination throw TypeError. Options are optional plain objects. Use nonnegative safe integers for offset and limit. IDs and page keys follow the identifier syntax above. Slugs follow the routing rules above.

| Call on content | Result or example |
| --- | --- |
| getSiteSettings(locale) | Shared configuration plus localized brand, footer, technologies and SEO. getSiteSettings('ar').brand is روادي |
| getUIDictionary(locale) | UI groups only. getUIDictionary('en').common.openMenu is Open menu |
| getPageContent(key, locale) | getPageContent('home','en') returns the page with hero and services |
| getServices(locale) | getServices('ar') returns four records in editorial order |
| getServiceById(id, locale) | getServiceById('svc-01','en').title is Website Development |
| getServiceBySlug(slug, locale) | getServiceBySlug('web-development','ar').id is svc-01 |
| getPackages(locale, {serviceId}) | getPackages('ar',{serviceId:'svc-04'}) selects support packages |
| getProducts(locale, {availability}) | getProducts('en',{availability:'available'}) currently returns [] even though three types are commercially available |
| getProductBySlug(slug, locale) | getProductBySlug('domains','en') currently returns null |
| getProjects(locale, {serviceId}) | getProjects('ar',{serviceId:'svc-01'}) includes projects linked to this service |
| getBlogPosts(locale, {categoryId, offset, limit}) | getBlogPosts('ar',{offset:0,limit:10}) takes up to ten newest posts. Category selection precedes slicing. Zero limit returns [] |
| getBlogPostBySlug(slug, locale) | getBlogPostBySlug('example','ar') currently returns null |
| getBlogCategories(locale) | getBlogCategories('ar') returns published categories |
| getBlogCategoryBySlug(slug, locale) | getBlogCategoryBySlug('example','en') currently returns null |
| getRedirects() | Enabled records only in source order |
| getTranslations(id) | getTranslations('svc-01') returns [{locale:'ar',slug:'web-development'}, {locale:'en',slug:'web-development'}]. Slug is null for a published page without a slug |

Services and packages use ascending order. Posts use descending publication date. Break ties and order other entity lists by stable ID in code unit order. Translation lists follow ar then en. Missing IDs and all-draft entities yield no language entries. These are relationships only. Use the registry for approved destinations.

### Lifecycle and migration

The shared site.mjs module awaits provider initialization once per module graph. Its siteData(locale) wrapper reads home, services, settings and UI. Restart dev after JSON edits. Separate workers may initialize independently. Reinitialize after edits or on a fresh build. A failed initialization rejects the promise and must abort the build. No persistent cache or automatic retry with older content. Keep files unchanged during a build since local reads are not transactional.

Use studioNav.salla, domains, hosting and templates from the UI dictionary for both fixed menus. These labels are approved independently of product drafts. Keep unavailable links disabled until a published translation and a generated destination both exist. Never read raw draft records for navigation. Preserve the complete templates label including the coming-soon suffix.

The optional trusted loader passed to createContentProvider(load) must return plain JSON data or a promise resolving to {settings, ui, entities, redirects}. Entities contains pages, services, packages, products, projects, posts and categories arrays. A future server-side Supabase loader must map a consistent release to the same input, keep UI developer-managed, and reject incomplete reads. It cannot replace the provider validation step. Never send raw input, filesystem modules or secrets to a browser. This layer does no HTML escaping, rendering, route generation, external asset checks or publishing.

## Preservation baseline

At b8c2028 the source index.html matches 08ab3b3 and the working tree (LF), SHA256 DAE4CE7EC5417675EED2BB400F8D6A73FF6DF4E7DE8CBDA16232771E4EBF1F43. Historical 4458AF0DB9365842A0F8D0E734036355C4528D4D420881C3980708A8E85180B8 matches none of the three index.html revisions inspected (including 96c1d39 and f182c92). Its origin remains unknown. Preserve the committed page. Verify shared CSS, JS, assets and browser behavior separately.

## Release rules and SEO · 00.05

The origin is defined once in `src/lib/seo/routes.mjs`. Production always uses `https://rowadi.com`. Only the dev command accepts the optional process variable `ROWADI_DEV_ORIGIN` with an HTTPS origin and no credentials, paths, www, localhost or pages.dev. Development uses noindex, an empty sitemap and Disallow all. Production ignores this variable and the retired VITE_SITE_ORIGIN. A static preview of a production build has production metadata.

### Static routes

`src/lib/content/site.mjs` creates a registry per build module graph from the validated provider. The only unconditional public routes are the protected launch pages. Both translated home previews remain publicly accessible with noindex. Error documents have no canonical. Keep drafts and private previews out of public files, even if marked noindex.

- Resolve internal destinations with `registry.href(kind, id, locale)`. A null result means keep the control disabled. Resolve translations by kind and stable ID, never by copying a slug.
- An empty policy is intentional. Future template approval enables a kind in `templates`. Independent `releases` entries are exact strings of the form `kind:id:locale`. Each requires a published translation from the provider. The optional `previews` list also requires an enabled template and development mode. Do not wire approval to an editor field or environment variable.
- The registry provides services and products indexes via separate `services-index` and `products-index` approvals, published localized page records and nonempty collections. Reserved detail prefixes are `services/`, `products/`, `work/`, `blog/` and `blog/category/`, also under `en/`. A project can use a localized slug or its stable ID. IDs and artwork remain independent.
- After a page design is approved, implement the matching `src/pages/services/[slug].astro` and `src/pages/en/services/[slug].astro` with `getStaticPaths()` returning `registry.staticPaths('services', 'ar')` or the English equivalent. Reuse a shared presentation component and look up SEO by the returned route path. Follow the same pattern for each approved prefix. For index templates use the approved index route and its page entity. Update the expected HTML inventory and regression cases with every release. The isolation test exercises an actual temporary Astro route. No detail template ships now.
- At launch obtain owner approval before retiring the protected entry, moving home to the two language roots, resolving preview aliases and revising indexing. Update the registry, launch integration, links, tests and redirects together. Verify the intended output before any authorized production merge.

### Head, sitemap and redirects

`src/lib/seo/head.mjs` resolves localized entity SEO, entity text and localized defaults in that order. It escapes text and attributes for `src/components/SeoHead.astro` and the launch build hook. The latter retains the original title and description. Canonical overrides must equal the official self URL. Never enter a deployment origin as a shared canonical. Images require validated media with localized alt. No default social image has been approved. Only the approved brand and URL support Organization and WebSite JSON-LD on launch pages. Add other schema types only when visible facts and templates are approved.

Only public, indexable URLs enter `sitemap.xml`. With two eligible translations both include self and reciprocal language alternates, with Arabic of the same entity as x-default. Singletons have no alternate block. `robots.txt` allows crawlers to read noindex and points to the sitemap. The build checks the generated HTML inventory and metadata before success.

`src/lib/seo/redirects.mjs` validates enabled exact directory rules from the provider, normalizes encoded segments and emits both slash forms in Cloudflare Pages `_redirects` when needed. Reject protected paths, duplicate sources, self redirects, chains, loops, unpublished targets and unapproved external destinations. Replace a chain with reviewed direct rules in the source. External URLs require an exact developer allowlist entry. No rules are active. Astro preview does not emulate Cloudflare redirects. Test them on an authorized deployment.

The [CMS proposal](cms-architecture.md) and [foundation review](foundation-review.md) describe future use of the existing provider boundary. Keep editorial status, template approval and production release authorization separate.
