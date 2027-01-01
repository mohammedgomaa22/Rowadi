# Rowadi
Build a bilingual marketing and lead-generation site for a digital studio serving Egypt and Gulf markets. Preserve approved copy, design, accessibility and behavior. Keep code comments in English.

## Boundaries
- Keep main production-only. Use develop for active work. Check git status -sb and switch to develop before edits. No commit, push, merge or deployment without explicit owner approval. Keep Cloudflare Pages on main, npm run build and dist.
- Read the SEO and release rules in docs/content.md. Only / and /en/ are indexable. Keep home previews noindex. Publication alone never authorizes a public route.
- 00.05 and the 00.06 CMS proposal are committed on develop. The 00.07 foundation review is complete locally, pending owner review. Start at docs/foundation-review.md. CMS implementation and 02.03 require separate approval. Run node scripts/test-provider.mjs with the content checks. Keep src/lib/content/provider.mjs out of browser code.
- Work only on the phase authorized by the owner. Never install dependencies, migrate frameworks, redesign, commit or push without explicit approval. Preserve unrelated user edits.
- Do not modify Coming Soon (/), its assets or behavior, original logo or favicon. Protect the approved desktop header, mobile drawer, hero, Three.js artwork, services, footer, both themes and reduced motion. Test shared CSS changes against launch.
- Astro Static generates one dist for /, /home/, /404.html and /en/ equivalents. See README for commands and local HTTP behavior. Keep scripts/launch.mjs isolated and register Tailwind sources explicitly in main.css and site.css.
- Approved target: Astro Static, Vanilla JS, Tailwind v4, Three.js, GSAP, Motion, GitHub and Cloudflare Pages. Arabic RTL by default, English LTR under /en/. Keep a framework-independent build-time Content Provider, initially local JSON, later Supabase Free. Dashboard technology remains open.
- Sequence: 00.01 audit → 00.02 models → 00.03 provider → 00.04 Astro migration → 00.05 SEO and routes → 00.06 simplified CMS and publishing architecture → 00.07 validation. Resume public sections only afterwards. Approval of direction does not authorize later phases.

## Content and security
- See docs/content.md. Separate UI translations, managed data and developer-owned presentation. Keep navigation structure, sections, CSS, SVG and animation code fixed. Never invent services, proof, contact details, prices, features or claims.
- One authenticated administrator. Manage settings, contact/social, pages, home copy, services and packages including support, products, projects, posts/categories, basic images, SEO, redirects, tracking IDs and private inquiries/project requests. Manual draft/publish with automatic static deployment. No role hierarchy, page builder, dynamic menus, tags, author management, scheduling, CRM, revision or automation systems.
- Publish only complete approved translations. No cross-language fallback. Plan static semantic HTML, metadata, canonical, reciprocal hreflang, sitemap, robots, structured data and real HTTP errors.
- Enforce authorization server-side and RLS when integrated. Keep private data, secrets, hooks and confidential drafts out of Git. Local draft records may contain already approved public labels. Never publish draft records. Escape by context, validate URLs and restrict tracking to known IDs. No editor-provided scripts or raw markup.

## Verification
Check Git status and baseline before edits. Run node scripts/test-content.mjs, npm run lint, npm test (unified build, static, SEO and browser regressions), node scripts/test-home.mjs, node scripts/test-services.mjs and npm run test:isolation. Inspect generated HTML, assets and both languages at mobile and desktop widths in both themes. Review final diff including new files. Report scope, changes, evidence, failures, assumptions and deferred work. Stop at the phase boundary.
