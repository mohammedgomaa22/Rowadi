# Future CMS implementation sequence · 00.06

Planning only. Read [architecture and screens](cms-architecture.md), [schema and RLS](database-design.md), [publishing and recovery](publishing-workflow.md) and [current provider contracts](content.md). These are proposed future work packages. They do not authorize implementation or a website launch.

Apply the [00.07 review](foundation-review.md) before scheduling these steps. The publishing automation steps are conditional on a need for one-click publishing and a successful staging proof.

## Decisions for the owner

- Decide on an isolated Node admin application, hosting budget, domain and operational responsibility. Confirm the single administrator, account recovery method, region, data residency, intake retention and consent policy before uploading any personal data.
- Approve the relational translation model and editable settings. Confirm whether a public service summary may change before the detail route launches. Confirm timezone, image limits, article editor, public image retention and who signs off on SEO and tracking.
- Approve or reject the main-only hook and one-at-a-time release process. Agree on a manual freeze around code changes, operator access, credentials, staging environment, backup targets and outage tolerance. If a secure deployment-to-attempt match cannot be proven, leave automated publishing off and use reviewed manual release packages.
- Separately authorize any dependency, cloud setup, SQL, authentication, integration, new page, code release or production action. The pre-launch homepage swap requires its own decision.

## Small increments

Use develop for implementation after approval. Each row depends on the identified earlier work. Stop at a failed gate. Use a disposable environment and artificial private fixtures until production cutover is separately authorized.

| Step | Work and dependency | Exit test and principal risk |
| --- | --- | --- |
| 1 | Confirm boundaries and create approved isolated environments. Inventory local IDs, languages and initial public fields. | Confirm preview cannot access production secrets or dispatch builds. Prove a sanitized local build still works offline. |
| 2 | After 1, prepare migrations, constraints, roles, deny-by-default RLS and recovery scripts. | Exercise every grant with wrong and missing identities. Restore a clean database and test FK, slug and pricing failures. |
| 3 | After 2, implement one-user Supabase Auth and the session boundary. | Test MFA, disabled signups, logout, recovery, CSRF, session expiry, role separation and pooled-context clearing. |
| 4 | After 3, build the minimal admin shell, locale tabs and generic edit lifecycle. | Verify keyboard and mobile use, stale-write rejection, unsaved-change warnings and zero public side effects. |
| 5 | After 4, map settings, contact, social and home to the provider. Implement dry export with Git UI. | Compare normalized approved provider queries in both languages to local JSON. Preserve launch, disabled menu labels and private exclusions. |
| 6 | After 5, support services, packages, the support filter and product drafts. | Exercise four pricing modes, invalid service relationships, independent language status and commercial availability. Confirm no extra routes. |
| 7 | After 4, build private image validation, selection, immutable replacement and protected delivery. | Reject spoofed types and oversized images. Test localized alt, object authorization, protected brand paths, missing files, orphan cleanup and reference-aware deletion. |
| 8 | After 6–7, add portfolio and service associations. | Verify multi-service references and image ordering. Reject missing same-language dependencies. |
| 9 | After 7, add categories and posts using current plain blocks first. | Validate dates, category eligibility, translated slug collisions and featured images. Require a separately reviewed rich-format migration, safe renderer and round-trip tests before enabling Tiptap. |
| 10 | After 5–9, reuse SEO and redirects for dry-run previews. Store approved tracking settings only. | Compare generated head, alternate groups, crawl files and redirects against the registry. Reject arbitrary scripts. Require separate consent and runtime review before activating tracking. |
| 11 | After 3–4, build isolated intake and inbox independently of publishing. | Test spam, origin, shared limits, replay, outage, retention, generic errors and denial of public reads. Prove submissions never reach exports. |
| 12 | After 5–10, implement immutable snapshots, selection diff and static loader locally. | Prove hidden draft exclusion, independent AR/EN changes, lock contention, repeatable digests and byte-verified assets. Compare all six existing pages and reject accidental HTML. |
| 13 | After 12, exercise the main-equivalent staging pipeline using staging credentials only. | Test duplicate clicks, hook timeout, wrong SHA, concurrent Git update, failed build, missing marker, delayed response and interrupted status polling. Prove last good output survives failure. Drill all four recovery paths. |
| 14 | After 11–13, perform acceptance and request separate cutover approval. | Rerun all tests, check time and quota budgets, restore a backup, inspect headers and localized HTTP errors. Confirm no secrets, PII or preview authority. Record last known good code, payload, assets and deployment. |

## Acceptance examples

1. Save an incomplete English edit, approve only Arabic, rebuild and compare English with the last live version. Repeat with an intentionally changed shared price and expect explicit impact confirmation.
2. Publish a service summary with no detail template. Its approved summary may change. No detail link, sitemap entry or hidden description may appear. Product drafts remain excluded even when commercially available.
3. Stop the database during a dry build. Expect failure without fallback, unchanged last-good output and a retryable inbox outage. Restore the database and missing objects before a new attempt.
4. Simulate a repeated request and an ambiguous hook response. Expect one pending record and no second dispatch. Simulate a later Git deployment. Require manual reconciliation before the next publish.
5. Restore a compatible older payload without losing working drafts. Separately recover a static deployment, a code release and a database plus object backup. Verify every recovery against the live marker and bilingual routes.

## Current local validation boundary

Run node scripts/test-content.mjs, node scripts/test-provider.mjs, npm run lint, npm test, node scripts/test-home.mjs, node scripts/test-services.mjs and npm run test:isolation. Check git status -sb and git diff --check. These exercise the existing local application. They do not prove any future account, RLS, upload, form, release or rollback behavior. The 00.07 findings await owner review.
