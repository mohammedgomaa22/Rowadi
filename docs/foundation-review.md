# Foundation review · 00.07

Audit baseline `develop@70a8408`. The production branch remains `main`. These recommendations clarify the 00.06 proposals. They authorize no dashboard, database, workflow, code promotion or launch.

## Dependency follow-up · 00.08

At `develop@b74afe3`, npm still flags five packages across nine advisories. Astro 7.5.8 uses SVGO 4.1.0, which requires css-select ^6.0.0 and css-what ^7.0.0. css-select 6.0.0 requires domutils ^3.2.2 and css-what ^7.0.0. The first patched releases (domutils 4.1.0 and css-what 8.1.0) exceed those ranges. Keep the lockfile unchanged. Recheck upstream support before changing majors. Avoid forced overrides and npm's proposed Astro 5.15.9 downgrade.

Astro loads SVGO lazily. No configured SVGO optimizer or tracked SVG inputs were found. Keep untrusted SVG, XML and selectors out of builds and development. Reassess before adding uploads or enabling optimization.

The protected launch script loads shared utilities from `https://cdn.jsdelivr.net/gh/mohammedgomaa22/core-assets@main/global-utils.v2.js?v=<hour>`. A branch change can execute new code in the page without a Rowadi release. With separate approval, review the utility and pin a full commit SHA with integrity checking or vendor a reviewed copy locally. The hourly query only affects caching.

## Production boundary

The public site is static. Keep its code independent of administrative sessions and database availability. Both launch entries are generated from the protected source. Both home previews are publicly readable. Never put sensitive draft material in them. A local dev server has additional restrictions and is unsuitable for exposure on the internet. A production build used for a branch preview retains production SEO metadata. Verify the actual preview hostname, access policy and response headers before sharing. [Pages previews](https://developers.cloudflare.com/pages/configuration/preview-deployments/) can be publicly reachable. Denying indexing does not restrict readers.

The live site checked during this review showed Coming Soon in both languages. The live sitemap returned HTTP 404, while the local production build contains two indexable URLs. Recheck the served sitemap, robots, source canonicals, preview headers, real localized HTTP errors and root presentation after a separately approved release. Never merge a development branch to publish a single text edit.

## CMS decisions for owner review

### Admin runtime

| Option | Security and authentication | Operations and growth |
| --- | --- | --- |
| Isolated Node application serving HTML and Vanilla JS | One same-origin session boundary, Supabase Auth with MFA, scoped database roles and separate server-only publisher. Requires CSRF protection and secure session management. | Reuses Node contracts and image tooling. One deployment to patch and observe. Hosting and backup costs need an operator decision. |
| Static Astro admin and trusted Functions or Worker | Supabase JWT plus authorization and RLS on every protected request. Publishing credentials stay in production-only handlers. Separate functions still need a session strategy. | Attractive for light editing. Validate runtime compatibility, connection handling, file processing and time limits first. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) lists 10 ms CPU per HTTP request. Image processing and snapshot validation need measurements. |
| Local editor or Git-managed JSON with owner-reviewed release | No hosted admin or new authentication surface. Keep drafts and submissions out of Git. | Lowest overhead today. Requires a developer for each change and cannot deliver the requested independent one-click workflow. |

Keep local JSON while building public sections. When a hosted editor is actually required, prefer **one isolated Node app** with small forms, one authentication boundary and internal modules for editing and publishing. Avoid separate orchestration services and a second frontend framework. Reconsider serverless only after a realistic resource test and cost comparison. Keep administrative authority out of the public site and preview jobs.

### Data model

| Question | Generic items and translations | Typed relational entities |
| --- | --- | --- |
| CRUD | One language switcher and version check. Branches per kind still exist for validation. | Simpler typed forms and queries per domain, more migrations and mappings. |
| Integrity | Composite keys verify identity and kind. A parent FK alone cannot prove a package references a service. JSONB also needs shape checks. | Explicit package-to-service and post-to-category FKs, typed dates and amounts. Locale eligibility still needs validation. |
| Indexing | Existing item, locale, slug and date indexes suit exact lookups. Sorting or filtering arbitrary JSON is harder. | Straightforward indexes for category, status and publication order. Additional joins and per-type slug constraints. |
| Provider | Natural adapter into the seven arrays, provided fields are allowlisted. | Requires grouping and mapping, with the same final validation. |

Prefer the **bounded hybrid** for this small catalog. Keep IDs, kinds, relationships, versions, state, locale, dates, rank and slugs relational. Restrict JSONB to approved type-specific fields and editorial blocks. No user-defined kinds. Enforce typed associations and slot cardinality in the database write path and validate the entire candidate with the provider. Reserve stable IDs across kinds. A category change must recheck all affected published languages. Avoid a generic JSON query builder.

Nine tables describe a possible end state. Implement only the tables needed by the approved slice. For multilingual article growth measure category/date queries, pagination and build time. If the generic parent join or filtering becomes costly, prefer typed posts and categories with explicit FKs and per-language copies before adding JSON indexes or a new abstraction. The current provider materializes the entire catalog, so changing tables alone will not reduce full-build memory. Verify equivalent provider outputs against fixtures before changing any schema.

Security caveats for the proposed database design. A session variable set by the application is an assertion by that application. Anyone with its database login can potentially make the same assertion. Keep the credential private and isolated, prohibit arbitrary SQL and test connection reuse. Prefer user JWT plus [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) for ordinary editing if that removes custom session plumbing. Restrict publisher and intake operations separately. Do not grant direct delete on retained Storage objects or let editors mark raw uploads as verified. Test each permission before activation.

### Publishing decision

Keep the immutable approved content package and owner-controlled release permissions. A [Pages hook](https://developers.cloudflare.com/pages/configuration/deploy-hooks/) selects a branch. It does not atomically select an exact Git SHA plus a content digest. A database lock cannot lock GitHub or the Pages dashboard. A matching time, browser-provided URL or branch name alone proves no identity. An idempotency key limits local attempts but cannot guarantee exactly one external deployment.

1. **First delivery.** For low frequency updates use an owner-reviewed content-only change prepared from a clean checkout of the approved main SHA. Allow only validated public data and approved deterministic media paths in the diff. Keep source drafts, edit history, credentials and PII out of Git. Review the complete diff, build with the matching application version and require explicit production authorization. If main advances, rebase on the new approved base and repeat validation. Never give the dashboard a general Git write credential. This manual bridge trades one-click publishing for fewer moving parts.
2. **When one-click publishing becomes necessary.** Enable the hook design only after proving deployment binding on a separate staging project. Verify the production SHA, actual deployment ID and project through a trusted server. Bind one attempt and immutable manifest, enforce one nonterminal attempt, reject stale or absent data and prevent concurrent main changes. Revalidate at build time and compare the served release marker before advancing live state. A mismatch or timeout freezes dispatch until reconciled. No secrets in previews. Neither the current loader nor a hook alone implements these checks.
3. **Failure drill.** Race a code change, submit twice, interrupt after dispatch, deny asset reads, force build failure and simulate a successful deployment with bad smoke tests. The previous site must remain available on build failure. A bad successful release needs an operator rollback. Verify [Pages rollback eligibility](https://developers.cloudflare.com/pages/configuration/rollbacks/) and separately restore the corresponding content, Git and database state as appropriate. If the staging proof fails, keep the manual bridge. A pinned CI upload is another option only with a separate approval of deployment authority.

## Findings and reproduction

| Priority | Evidence | Disposition |
| --- | --- | --- |
| High, build toolchain | Run `npm audit` and `npm ls astro svgo css-select domutils css-what`. The reviewed lockfile has two high and three moderate package findings through Astro and SVGO. `npm audit --omit=dev` reports zero. | Review a compatible upstream fix before expanding the build input surface. Do not run a forced major downgrade. Restrict builds to trusted inputs, especially SVG and CSS. Re-audit and rerun isolation and browser checks after an approved update. |
| High, future publishing | No verified mapping between a hook and one sealed release. No runtime publishing integration currently exists. | Block automation until the staging proof above. No current public endpoint to disable. |
| Medium, fixed | At 390px on either 404, open the menu, Tab to the link and press Escape. Previously the disclosure stayed open. At 900px CSS hid it without clearing expanded state. Returning to 899px reopened it. | `src/js/modules/nav.js` synchronizes state, label and focus. `scripts/test.mjs` covers both languages, Escape and the 900px boundary. The home modal remains separate. |
| Medium, design approval | In light 404, computed #C8A45C on #FAF8F5 gives approximately 2.22:1 for the large error number. [WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) requires 3:1 for meaningful large text. | The number is aria-hidden and the heading explains the error. This is a design review item, not a confirmed WCAG failure. Review a darker token if the number conveys essential information. Do not change shared gold or protected launch styles without approval. |
| Medium, launch dependencies | `src/js/main.js` imports a remote utility from a mutable branch with an hourly cache key. The original launch HTML also references external fonts and AOS. | Review immutable pinning or self-hosting separately. Offline tests do not establish third-party availability. |
| Medium, production parity | Live sitemap and canonical markup differ from the develop build. Preview access settings were not inspected. | Recheck on authorized release. No DNS, deployment or Cloudflare changes in this audit. |
| Low | The protected English WhatsApp link pre-fills Arabic text. The disabled language indicator on the English error header reads EN. | Confirm intended copy and control behavior before modifying either. |
| Low | The temporary launch build duplicates local font files under launch and _astro. The 554,346-byte Three.js chunk loads conditionally. | Keep isolation. Measure real requests and WebGL startup before changing asset strategy. Retire compatibility only with the approved launch. |

The existing HTML inventory guard and tests are intentionally tied to six pages. For a future approved route, update policy, inventory, canonical and alternate expectations together. References in disabled data-future-route attributes are hints only. Resolve a real destination through the registry before enabling it.
