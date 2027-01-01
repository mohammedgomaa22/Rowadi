# Rowadi CMS architecture · 00.06

Design for review only. No accounts, permissions, infrastructure, application or publishing jobs exist as a result of this document. The running implementation is described in [content.md](content.md). See [database and access](database-design.md), [publishing and recovery](publishing-workflow.md) and [implementation gates](cms-implementation-plan.md).

## Boundaries and decision

The [00.07 review](foundation-review.md) compares the alternatives and records prerequisites for this proposal. Keep the current local JSON workflow until a separate implementation decision.

Keep the public application Astro Static, Vanilla JavaScript, Tailwind v4, Three.js, GSAP and Motion. Visitors and crawlers fetch HTML, scripts, styles, brand files and released images from Pages. They need no database, Auth session or live CMS. Form submission is a separate voluntary request.

Recommend a **separate small Node.js admin application** serving HTML forms, minimal browser JavaScript and same-origin API handlers on an isolated administrative origin. Reuse the existing Node contracts and provider in the trusted process. A static admin client with direct Supabase CRUD reduces hosting but still requires trusted publishing and media handlers, with more session and policy surface in the browser. A second full application framework adds tooling for a single operator. Start with forms and a small editor island only. Owner must choose hosting, cost and origin. Do not assume a continuously running free server. Keep production admin code and secrets outside the public Pages project and its previews.

| Execution point | Responsibility and limits |
| --- | --- |
| Admin browser | Login, AR/EN forms, file picker, preview and explicit publish selection. Only a secure session cookie and CSRF token. Never receives infrastructure credentials. |
| Trusted admin server | Verify Supabase Auth and sole administrator, validate edits using user-scoped access, coordinate a release with restricted server permissions. Expose separate read-only bundle delivery to the build. |
| Supabase | Postgres working data, bounded release state, private submissions and private Storage. Auth identifies the user. Grants and RLS restrict operations. |
| Publisher | Produce one immutable approved snapshot, lock its release, trigger only reviewed main and reconcile actual deployment. |
| Production build | Fetch one pinned bundle and images, validate, call the existing provider, registry and SEO renderer, then generate dist. Only approved public fields enter output. |
| Public browser | Fetch static pages. Only a deliberate submission calls a narrowly scoped form handler. |

## Editor navigation and MVP screens

1. Sign in, TOTP challenge, sign out and recovery instructions. Overview shows last verified release, outstanding edits by language, failed checks and one link to Publish.
2. **Settings** has General, Contact and Social sections. Edit localized brand, description, footer CTA, approved technology labels, international phone, WhatsApp, optional email and approved social networks. Blank optional links are absent. Keep logo, favicon, brand mark, fixed UI, dictionaries and Coming Soon copy in Git.
3. **Home** exposes only existing hero text, actions, values and services introduction. Show a pre-launch warning that home is accessible at /home/ and /en/home/. Neither is a private draft preview.
4. **Services and packages** lists four fixed services and approved chip selections. Website development covers custom and WordPress. E-commerce covers custom, WooCommerce, Salla and Zid. The other services are web and mobile applications, and maintenance and technical support. Keep artwork keys and SVG developer-owned. Package list and edit forms filter by service. Support is a saved filter on svc-04.
5. **Products** lists Salla themes, domains, hosting and digital templates (coming soon). **Portfolio** edits projects, associated service IDs, images and optional HTTPS URL. No invented records or offers. Availability is independent of editorial status.
6. **Blog** has post list, editor and category list/edit. One category per post. **Media** has upload, thumbnail grid, single selection, localized descriptions, usage and safe replacement.
7. **SEO and integrations** exposes global defaults, provider IDs and toggles, and redirect list/edit. Per-entity SEO lives inside that editor.
8. **Inbox** uses separate filters for inquiries and project requests. Open a detail view and mark handled. No customer pipeline.
9. **Publish** shows exact changed fields, dependencies, shared impacts, current destinations, ineligible routes and selected locales. Confirm a batch, show validation errors at their fields, release ID, phase, last confirmed live deployment and recovery action. Saving never deploys.

Use one list pattern with search, status, language coverage and last edit. Forms have Shared, Arabic RTL, English LTR and SEO sections. Keep input values after validation failures. Warn on unsaved navigation and reject stale version saves. Explicitly mark shared data that affects both languages. Expose Draft, Published, and a derived “unpublished edits” indicator. Keyboard-accessible controls, visible focus and error summaries, stacked mobile fields, scrollable long tables and persistent save controls suffice.

Exclude role hierarchies, page builders, visual or draggable layout tools, custom menus, analytics dashboards, scheduling, campaigns, CRM, revision timelines, collaborative approvals, tags, multiple authors and advanced asset management.

## Media lifecycle

- Keep original logo and favicon in Git, outside the picker and replacement API. Use a private Supabase Storage bucket for editorial sources. A public bucket would disclose drafts and make visitor traffic and uptime depend on Storage.
- Accept JPEG, PNG or WebP only. Proposed upload limits are 5 MiB and 16 megapixels per source, subject to testing. Limit the request before buffering. Decode with a maintained image library, check signature, MIME, dimensions and actual pixel count, strip metadata and re-encode. Reject SVG, animation, polyglot/invalid inputs and user-defined object paths. Use immutable generated keys. Never fetch arbitrary editor URLs.
- Show previews through authenticated, no-store responses or short-lived signed reads. Collect alt per published locale and optional caption. Derive dimensions and digest from verified bytes. Replacement creates a new object and media ID. Keep previous references until explicitly changed and released.
- At publish prepare optimized derivatives privately. The snapshot lists only referenced public derivatives by digest, MIME, byte length, width and height. The build verifies hashes and copies to /media/{digest}.{ext} inside dist. No expiring URL reaches public HTML. Carry forward previous immutable paths through the rollback and cache window. Keep externally shared images longer if permanent URLs are promised. Never reuse a path for different bytes.
- Disable deletion while referenced by working records, selected changes, retained snapshots or carried-forward files. Lock and recheck usage including SEO and body references, mark pending deletion, remove bytes via Storage API, then clear metadata. Retry interrupted cleanup. Reconcile orphan uploads. Previous deployments may remain accessible, so never treat deletion as a privacy recall.

## Articles

Start with structured heading and paragraph controls matching the existing contract. For rich text recommend [Tiptap with vanilla JS](https://tiptap.dev/docs/editor/core-concepts/introduction) in admin only, subject to approval. Plain Markdown is portable but requires syntax knowledge and a parsing policy. Persisting arbitrary HTML complicates sanitization. Map the editor tree to a small versioned Rowadi JSON format so the public renderer can change independently.

- Version 1 is the current array of heading or paragraph blocks with plain text. Version 2 would allow paragraphs, level 2–4 headings, ordered/unordered lists of items, quotes, images by media ID and optional plain code blocks. Inline runs contain text, optional bold/italic marks and one structured link. The page title owns H1. Keep code as escaped text.
- Internal links reference kind, ID and same locale. Resolve through registry.href and block missing or unauthorized targets. External links require validated HTTPS and safe attributes. Validate depth, lengths, node count, permitted nesting and references. Reject raw markup, scripts, embeds, unsupported styles and unknown nodes. Render with explicit Astro elements, context escaping and no editor HTML injection.
- Each locale has its own title, excerpt, slug, SEO, body and publication date. Record first actual publication as a calendar date under an agreed timezone. Reject future publication dates. Update updatedAt only for meaningful edits and never before publishedAt. A published translation needs a published same-language category and localized featured image.
- **Compatibility gate** — contracts.mjs currently rejects rich nodes and angle brackets in plain text. Version the contract, migration, preview, renderer and tests together before enabling rich input. Round-trip existing blocks without copy changes. Static pages need separately approved templates and releases.

## SEO and tracking

Use the existing head.mjs, routes.mjs and redirects.mjs for the publish preview and authoritative build. Resolve entity overrides, then localized copy, then global defaults. Validate title, description, each robots pair, OG overrides and localized sharing image. Show computed canonical and alternates. Leave global canonical unset because one URL cannot equal every page. Allow only official self canonical per route under the current policy. Keep noindex forced for previews and errors. Slug edits must check NFC, uniqueness, reserved names, encoded collisions and old URL redirects in the same release. Categories use the same rules. Only eligible reciprocal translations enter hreflang, with Arabic x-default for that entity. Recheck sitemap, robots and actual internal links.

Accept only validated GA4, GTM, Meta Pixel IDs and Search Console verification tokens. Never accept snippets, schema markup or arbitrary JSON-LD. Current settings validate IDs but do not implement tracking. Keep runtime toggles disabled until ownership, consent, market requirements, CSP, deduplication and static verification tags are reviewed. GTM container access itself can change executed scripts and requires a separate trust decision. Preserve pre-launch head and organization facts.

## Customer requests

Recommend a single production-only Pages Function for POST /api/requests, routed only there using [Pages routing](https://developers.cloudflare.com/pages/functions/routing/). Keep all HTML and assets static. No preview credentials. Keep the intake database role separate from publishing. If that isolation is unavailable, use a separate intake endpoint before enabling forms.

- Accept only inquiry or project, ar/en, name, one reply channel, plain message and optional approved service ID for projects. Proposed limits are 16 KiB body, 120 characters for name, 254 for contact and 4,000 for message. Normalize phone/email, validate IDs and required consent, reject unexpected fields, URLs in control fields and attachments.
- Check expected origin, method and content type, honeypot and minimum completion time. Apply a proposed shared edge limit of five attempts per ten minutes per short-lived keyed IP digest plus a global cap. Confirm platform support or implement atomic time buckets with expiry before opening intake. Verify [Turnstile server-side](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) including success, hostname and action. Obtain a new token for retries.
- Execute only an insert procedure with a unique request nonce. Return generic success after durable acceptance, generic 429 or retryable 503 on failure. Never echo PII, log bodies, return records to visitors or claim receipt during an outage. Show the approved contact fallback. Escape all inbox text and restrict access to the administrator. Propose purging handled requests after 90 days subject to owner privacy approval and backup expiry. No inbox data, logs or identifiers in snapshots, Git, static files or analytics.
