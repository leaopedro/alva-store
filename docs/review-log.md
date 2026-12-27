# Plan Review Log

The [implementation plan](implementation-plan.md), [architecture](architecture.md), [planning context](planning-context.md), and original functional specification govern the reviews below. The first five iterations record the original planning reviews. Later entries identify the evidence and scope reviewed.

The user requested adversarial reviewers for each part and resolution of supported findings. The original review covered frontend/navigation, commerce/checkout/privacy, ERP/shared stock and delivery/cost/evidence. D18 replaces ERP/shared stock coverage with online inventory and fulfillment. Current reviewer responsibilities are in the [orchestrator handoff](../HANDOFF-orchestrator-prompt.md).

| Iteration | Date | Specialists Used | Changes Made | Critical | High | Medium | Low |
| --------- | ---- | ---------------- | ------------ | -------- | ---- | ------ | --- |
| 1 | 2026-12-10 | Technical Architect; QA Strategist | Added cross-tab/first-cart/displaced-response proof, distinct-buyer isolation checks, and task-specific prerequisites that break the reservation-policy qualification loop. | 0 | 0 | 3 | 0 |
| 2 | 2026-12-10 | Security Reviewer; DevOps / Infrastructure Reviewer | Added hostile catalog rendering/media/color checks, confidential authenticated cart cookies, usage-bound cost controls and rollback-persistent checkout-stop/configuration recovery proof. | 0 | 0 | 4 | 0 |
| 3 | 2026-12-10 | Fresh combined Architecture + QA challenger; fresh combined Security + Operations challenger | Rechecked all four parts and all seven repaired findings. Both returned NO_FINDINGS; coordinator recorded draft-level closure without changing behavior/design. | 0 | 0 | 0 | 0 |
| 4 | 2026-12-10 | Fresh combined Architecture + QA; fresh combined Security + DevOps | Rechecked all four parts after D10/D07. Added native public-ingress throttling qualification/raw-HTTP proof; author synchronized architecture §6.3 and corrected the old budget remainder. Both author repairs independently closed in pass 5. | 0 | 0 | 1 | 1 |
| 5 | 2026-12-10 | Fresh combined Architecture + QA; fresh combined Security + DevOps | Rechecked all four parts, the two iteration-4 repairs and all seven earlier repairs. Both returned NO_FINDINGS; conditional draft review complete. | 0 | 0 | 0 | 0 |

## Resolved Findings

- [Iter 1] **QA1-01:** T23/T31 now require interleaved tests with distinct browser contexts and carts against the same runtime, including private errors and warmed caches; same-browser tabs are not treated as buyer-isolation evidence.
- [Iter 1] **TA1-02 / QA1-02 (deduplicated):** Provider/connector qualification can inform the final O09 reservation policy. Isolated test authorization/configuration is distinct from commercial acceptance; O02 and individual O06/O07/O10 inputs gate only their consuming tasks.
- [Iter 1, author repair] **TA1-01:** Architecture §§5-7 now propose Web Locks across same-origin tabs, a fresh-read `addOne`, line identity/editability, context/generation guards and persisted nonsensitive unresolved-intent markers. The private API includes adding a variant to an existing cart. Intended effect or explicit conflict/review remains the contract; no global lock/exactly-once promise was added. Browser support, implementation and provider recovery evidence remain future prerequisites. The draft repair was closed in pass 3 and reconfirmed against the new hosts in pass 5.
- [Iter 2, author repair] **SEC2-01:** Plan hostile fixtures and architecture rendering rules now cover escaped text, validated media/color inputs and any remote-fetch redirects; rich HTML/proxy features are not added.
- [Iter 2, author repair] **SEC2-02:** Cart capability/context/expiry now require a standard authenticated confidential cookie envelope, environment/store binding and safe negative/tamper cases. Readable review tokens do not contain native cart credentials.
- [Iter 2, author repair] **OPS2-01:** Context and plan require owner-supplied/accepted order/traffic assumptions, complete costs, quota/excess behavior, supported usage controls and accountable thresholds. Unknown amounts remain owner inputs.
- [Iter 2, author repair] **OPS2-02:** Plan and architecture now require a redacted configuration baseline/restoration procedure and a server/edge checkout-stop control that survives app rollback while preserving existing native purchases and approved status access. Actual-host proof remains a future release prerequisite.

- [Iter 4, author repair] **SECOPS4-01:** Architecture §6.3 now selects proportionate native Vercel WAF abuse controls before avoidable remote work; T30/T31/T50/T51 bind costs, regional scope, raw HTTP, aliases, safe non-JSON edge errors and legitimate recovery. O11 production thresholds/impacts remain owner inputs; no database or new limiter service. Closed at draft level by both fresh pass-5 challengers; account/runtime proof remains required.
- [Iter 4, author repair] **AQA4-01 / SECOPS4-02 (deduplicated):** Context §4.5 now leaves R$211 after the conditional R$139 subtotal under D07. The separate R$289 hosting-inclusive sensitivity correctly leaves R$61 before extras. Closed at draft level by both fresh pass-5 challengers; complete real cost fit remains unproved.

## Open Review Items

- The planning reviews recorded D10–D12 and the R$350 D07 target. D18 assigns O05 to Pedro. The current plan tracks O04 and applicable O06–O11 inputs as prerequisites for their software tasks.
- Iteration 3 closed actionable draft findings for the earlier single-host proposal. The new two-host D10 design materially changes transport, authentication, caching, costs, deployment compatibility and rollback protection. Iteration 4 reviewed all four parts, found one medium abuse-control gap and one low arithmetic defect, and the author applied both repairs. Iteration 5 independently closed both repairs and reconfirmed the earlier seven with NO_FINDINGS from both combined challengers. Current conditional draft review is complete; runtime/provider proof and owner prerequisites remain open.

## Coverage and residual limits

| Plan part | Architecture lens | QA/failure lens | Security lens | Operations lens |
| --- | --- | --- | --- | --- |
| Frontend/navigation | Pass 1/3 + revision 4/5 | Pass 1/3 + revision 4/5 | Pass 2/3 + revision 4/5 | Pass 2/3 + revision 4/5 |
| Commerce/checkout/privacy | Pass 1/3 + revision 4/5 | Pass 1/3 + revision 4/5 | Pass 2/3 + revision 4/5 | Pass 2/3 + revision 4/5 |
| ERP/shared stock | Pass 1/3 + revision 4/5 | Pass 1/3 + revision 4/5 | Pass 2/3 + revision 4/5 | Pass 2/3 + revision 4/5 |
| Delivery/cost/evidence | Pass 1/3 + revision 4/5 | Pass 1/3 + revision 4/5 | Pass 2/3 + revision 4/5 | Pass 2/3 + revision 4/5 |

Both pass-1 specialists reached terminal status. Parent and coordinator metadata observations found only the authorized plan changed; supplied assets/specification, architecture and context were unchanged during the read-only specialist stage. No application checks ran.

Both pass-2 specialists reached terminal status and explicitly covered all four parts. Their read-only stage left metadata unchanged; the coordinator then edited only the plan. Parent subsequently synchronized the architecture/context and this log. Through iteration 3: seven medium findings, zero critical/high/low. These are draft-document repairs, not implemented security or operational proof.

Both fresh pass-3 combined challengers reached terminal NO_FINDINGS results. They explicitly closed all seven repaired draft findings and covered all four parts. Full file metadata/content snapshots were unchanged during their read-only work; the coordinator subsequently changed only the plan's review dispositions. No further focused pass was warranted. Six independent specialist reviews were completed across three coordinator rounds.

### Final finding disposition

| Finding | Draft disposition | Evidence still required during execution |
| --- | --- | --- |
| TA1-01 | Closed by recheck 3; reconfirmed 5 | Cross-tab first creation/quantity/context, crash/reload and provider reconciliation. |
| QA1-01 | Closed by recheck 3; reconfirmed 5 | Distinct-buyer runtime/cache/isolation checks. |
| TA1-02 / QA1-02 | Closed by recheck 3; reconfirmed 5 | Actual prerequisites and policy approval still apply; no remaining sequencing loop. |
| SEC2-01 | Closed by recheck 3; reconfirmed 5 | Hostile content and actual provider media/rendering tests. |
| SEC2-02 | Closed by recheck 3; reconfirmed 5 | Library/runtime compatibility, tamper rejection and capability isolation. |
| OPS2-01 | Closed by recheck 3; reconfirmed 5 | Owner-accepted usage assumptions, thresholds and complete provider costs. |
| OPS2-02 | Closed by recheck 3; reconfirmed 5 | Actual-host stop/rollback/ingress/configuration restoration and existing-purchase recovery. |
| SECOPS4-01 | Closed by recheck 5 | Native WAF eligibility/cost/thresholds/aliases, raw HTTP rejection before remote work, non-JSON edge errors, legitimate recovery and stop precedence. |
| AQA4-01 / SECOPS4-02 | Closed by recheck 5 | Corrected arithmetic needs no runtime proof; actual invoices and complete cost fit remain open. |

Reviewers are instructed to remain read-only except for the coordinator's named plan edits. This is an instruction boundary with observed filesystem checks, not an OS-enforced read-only sandbox. The directory is not a Git repository; reviewers must disclose this identity limitation and cannot claim a Git/CI-bound completion verdict. Current status: reviewed conditional draft, not implementation-ready STABLE; unanswered owner choices and unperformed provider proof remain explicit.

## Vercel + Railway revision

The user explicitly replaced the Astro/Cloudflare proposal with Vercel + Railway and accepted a R$350/month planning target. Fresh independent review covered all four plan parts through combined architecture/QA and security/operations lenses. This is a consequential boundary change because private cart capabilities cross two deployment systems and rollback can restore historical secrets/settings. Iteration 4 completed with one medium and one deduplicated low finding; author synchronization and fresh review are complete. Iteration 5 returned NO_FINDINGS through all four lenses and closed both draft repairs. Both specialists reached terminal status. Their read-only stage left all 16 files unchanged by path/mode/size/mtime/SHA-256; coordinator then changed only the plan, independently confirmed by the parent. No implementation evidence exists.

Both pass-5 specialists reached terminal NO_FINDINGS before consolidation. Their snapshots matched all 16 files by path/mode/size/mtime/SHA-256 and matched the parent baseline; the coordinator then changed only plan dispositions, independently confirmed by the parent. Across five rounds, ten independent specialist reviews completed: eight medium and one low supported finding in total, zero critical/high; all nine are closed at draft level. No actionable technical draft finding remains. The R$350 target, two-host stack, hosted S09 and ordinary product model are recorded. The broad incident pause remains proposed and unanswered; O04 and applicable O05–O11 prerequisites, full cost fit and all real runtime/provider/stock/payment/visual evidence remain open. Status remains conditionally reviewed planning draft (STABILIZING), not implementation or release acceptance.

## Implementation review — Phase 0, 2026-12-11

Fresh cold runtime/architecture/QA and security/operations workers inspected the complete foundation, including the baseline implementation, current diff and actual control transcript. Both reached terminal results without observed tracked/untracked drift. They were instructed read-only; inherited host permissions were not an OS-enforced sandbox. PR not consulted. These implementation findings are separate from the nine historical planning repairs.

| Finding | Evidence / consequence | Disposition |
| --- | --- | --- |
| F0-01 — medium | Dev runner starts consumers before contracts exist on a fresh checkout and does not watch changes | Specialist added build/watch and explicit API watch inclusion. Root observed startup with compiled contracts absent; a bounded probe observed v1 → probe → v1 in the running API. Fresh review required |
| F0-02 — medium | Strict response objects reject additive v1 fields, conflicting with backend-first compatibility | Responses now strip additions at every nested object; strict mutation inputs preserved. Four compatibility tests added; fresh review required |
| F0-03 — medium (security lens low; deduplicated) | No initial operational configuration/pair/restoration record | Root added `docs/configuration.md`, preserving unprovisioned hosts and absent secrets; independent refresh required |
| F0-04 — medium | Repository pnpm store is tied to absolute macOS `/private/tmp` | Removed override; root frozen install completed with no dependency changes; no Linux deployment proof claimed |

The reviewers could not inspect the preparation screenshots because the subsequent Playwright run cleared `test-results`. Root inspected the earlier pixels; the maintained browser control now captures current images in ignored `.local-evidence/foundation`, which survives that cleanup. Neither reviewer issued phase acceptance. A first lifecycle repair orphaned nested package-runner children after the browser assertion; root cleaned only those task-owned processes. The revised runner uses direct Node children in the caller's process group, and subsequent browser/dev shutdown checks closed both ports. The earlier run is not clean lifecycle evidence. Supported repairs and their controls require fresh independent review before `verify-work`.

A fresh cold combined runtime/QA and security/operations reviewer reached terminal completion on clean `68dd22239b93e52470544f90ad714ea468f2a606`. It inspected the complete foundation, repair diff, control transcripts and both current preparation screenshots, and found no supported residual functional defect in F0-01–F0-04. Those four repairs are closed at code-review level. One minor stale screenshot pointer in the T03 scheduling row was corrected by root afterward; no behavioral source changed. Start/end Git observations were clean and identical; no reviewer writes occurred. Code review is complete for the local foundation; separate acceptance verification remains required, and no hosted/live readiness is asserted.

## Implementation review — Phase 1, T13 (2026-12-11)

A fresh cold read-only reviewer inspected the complete T10–T12 diff at clean HEAD `c472b881a3951ce4bc9e8a4440d14041af9a67c1`, the source PDF, current responsive screenshots, installed Next.js documentation, and the named behavioral/security claims. The reviewer found two supported defects. Root repaired both and added a direct-route loading state. These dispositions are author-reported until independently refreshed on the repaired tree; the prior review is not a T13 acceptance.

| Finding | Evidence / consequence | Disposition |
| --- | --- | --- |
| T13-01 — Search entry unreachable | Header magnifier was disabled and no storefront link reached `/busca`, leaving search unusable through ordinary navigation. | Replaced disabled control with accessible `/busca` link; Playwright asserts route and searchbox. Fresh review pending. |
| T13-02 — Quick detail has no response feedback | Product link made background inert before browser fetch completed; no dialog/status/error/retry appeared while slow or failed. Direct dynamic route also lacked a loading boundary. | Quick dialog now mounts immediately with pending status and explicit safe retry/close error state; added delayed/failing API E2E. Added responsive `app/produto/[slug]/loading.tsx`. Fresh review pending. |

The reviewer otherwise found source-aligned responsive composition, accessible product selection/overlay behavior, CA-INFO visibility, and safe escaped text/media/swatches; cart, favorites, live data and production availability remain unclaimed. Root's post-repair Node 24.23.0 `pnpm verify` passed lint, workspace types, 23 unit cases, boundaries, production builds and 13 Chromium cases. A second fresh review and separate `verify-work` gate are still required. The review stage was read-only; no reviewer writes or PR/remote branch inspection occurred. The supplied remote base was separately observed to be empty.

A second fresh cold reviewer inspected the repaired tree at `cc7f0629c7f0bd5e655e3164ef010261541d3d77` and returned **FAIL** on one additional supported defect: direct-route server failures were still conflated with a genuine missing product, causing transient 503/timeout to render the branded 404 without retry. It also noted that its read-only session had not rendered the reference PDF or run browser observations; root had already inspected the existing PDF render `/private/tmp/alva-layout-reference.png` and the matching 1440/390 screenshots, and will bind those as observed evidence for the next review. The author repair now distinguishes invalid/missing (404) from unavailable (retryable), adds a safe direct-route retry control, and covers 404/503/transport/schema results in `apps/web/test/product-server.test.ts`. A focused `ALVA_FIXTURE_SCENARIO=error` Playwright check is being used after a fresh production build to prove SSR shows retry instead of not-found. The third independent code review and `verify-work` remain pending; no acceptance is claimed.

The direct-route repair is implemented in `readProduct`, `/produto/[slug]` and `ProductUnavailable`: invalid slugs/API 404 remain not-found, while non-OK/transport/schema failures render a safe retry state whose action refreshes the server route. Five focused Vitest cases passed. On a fresh Node 24 production build, the dedicated error-scenario Chromium test verified API 503, direct-route retry copy (not 404), and the refresh request; it passed 1/1. Normal `pnpm verify` passed 28 Vitest cases, boundaries, workspace type checks, production build and 13 Chromium cases; its separate error-scenario browser test is intentionally skipped in normal mode and run with its documented environment. The source reference PDF and 390/1440 evidence were inspected by root; final O10 font/media rights approval remains open. A third fresh reviewer and `verify-work` are still required.

A third fresh reviewer at `cba0c45668431f58774b9a27fc82403f1869fe43` found two supported issues. First, segment `loading.tsx` started streaming before the missing-product check, so Next returned HTTP 200 for the branded 404. Root removed that route-level boundary to preserve a true HTTP 404; the immediate catalog quick overlay still provides pending feedback. The product E2E now asserts `response.status() === 404`. Second, the skip link was outside the inert background. Root moved it inside `#site-background` and added an assertion that it belongs to the inert region while the product dialog is open. Both repairs need a fresh independent review and rerun of the pinned controls before T13 verification.

## Implementation review — T13 disabled-control repair (2026-12-12)

Following the separate T13 `verify-work` FAIL, Pedro explicitly directed the root to fix the disabled controls. D14 records the bounded local-fixture scope; it does not mark T20–T23 complete or authorize provider-backed cart/checkout work. The first fresh cold review/challenge inspected all 37 changed paths and confirmed:

| Finding | Evidence / consequence | Disposition |
| --- | --- | --- |
| T13-03 — Corrupt favorites storage can erase the bag | Both JSON keys were parsed in one `try`; malformed favorites skipped bag recovery and persistence could replace the valid bag with an empty value. | Parse each key independently, validate nonnegative price values, and add a browser recovery assertion. Fresh review pending. |
| T13-04 — Phase boundary unclear for the requested local controls | T20–T23 remain gated; browser-local fixture controls were added only to repair the specifically named Phase 1 navigation/state claims. | Record Pedro's D14 decision and the local-only exception in planning/plan documents; provider cart, checkout, and full T20–T23 acceptance remain gated. |
| T13-05 — Saved favorite lacks visible pressed feedback | `aria-pressed` changed but the heart remained outlined, while mobile hides the separate header shortcut. | Add a visible coral filled-heart state in catalog and product detail; assert rendered fill after keyboard activation. Fresh review pending. |

Root's `pnpm verify` after the final visible pressed-state repair passed 30 Vitest cases, workspace type checks, lint, boundary checks, production builds, and 15/16 Chromium cases (the separate fixture-error scenario is skipped by the standard run and passed separately 1/1). Playwriter observed mobile keyboard favorites and visible heart fill, persisted demo bag arithmetic/reload, independent corrupted-key recovery, home CTA state retention, and search-clear state retention; no browser page errors or HTTP failures occurred, though the browser reported a CSS preload timing warning. A fresh cold code review and challenger inspected all 39 scoped paths and returned PASS with no findings. Separate T13 `verify-work` remains required; no Phase 1 PASS is claimed yet.

## Implementation review — Phase 2, T23 (2026-12-13)

Two fresh independent read-only reviewers covered QA/failure and commerce/security on clean `eacc2bb80936c8f93ca1e18843d880ee048d925d`. Their start/end observations matched. Both inspected the 390/1440 bag and desktop favorites captures and the bound controls. Code review requested changes. This is separate from the T23 acceptance review.

| Finding | Disposition in the repair |
| --- | --- |
| Stale cookie after restart left no normal fixture recovery action | Explicit fixture-only discard expires invalid or missing sessions. The API refuses valid or locked cookies. The browser requires no pending intent and a subsequent empty read before enabling a later add. |
| Receipt-bearing read could confirm a pending edit after cookie-only displacement | Revalidate the receipt through a fresh active-cookie read under the shared lock before clearing the pending intent. The delayed receipt control independently removes the cookie while the original read is held. |
| A locked cart's successful read re-enabled the controls | Canonical fixture reads carry lock state. Dedicated fixture Chromium scenario checks consult and reload. |
| Focus fallback could select a hidden mobile menu opener after resize | Restore to a rendered trigger, with fallback to the visible bag link. Browser coverage exercises quick detail, Tab/Escape and the breakpoint transition. |
| Drawer was capped within the mobile layout, with no explicit inset handling | Fill mobile widths through 720px and apply safe-area inset CSS. Exercise 600px separately from the 390/1440 captures. Physical display cutouts remain outside the local Chromium evidence. |
| Success lacked the specified brief addition message | Present `Adicionado à sacola.` inside the drawer after canonical confirmation. |
| Source boundary check used an obsolete cart key name | Check both current API-only names. No key value is logged or recorded. |

### Phase 2 review continuation

The repaired candidate `20132a9817f0982c765d1dc318515080acf55d92` passed 42 Vitest and 33 normal Chromium cases, both dedicated scenarios, and the retained-browser restart check. Two fresh independent read-only reviewers observed clean start/end identity and requested the following additional changes.

| Finding | Disposition at handoff |
| --- | --- |
| Confirmed quick-detail add suspended the detail so closing the drawer reopened it | An uncommitted history replacement is in place. Exercise one-step catalog return and focus before acceptance. |
| Combined header and summary can collapse the items track at short heights | Implement a short-height scroll fallback and exercise item controls within it. |
| Keyboard removal of the focused item can leave focus outside the drawer | Restore focus to the next available control or the empty-state action and assert the behavior. |
| A stale in-memory lock blocked acknowledgment of a definitively absent cookie | Uncommitted browser repair delegates to the existing fresh empty read under lock. Exercise cookie-only loss with the prior lock still presented. |
| A stale present cookie with no recovery record could enable discard after losing an unresolved intent | Uncommitted browser guard requires the persisted record and checks that it has no pending intent. Add the combined recovery case. |

The security review found no additional defect in cooperating-tab coordination. Out-of-band HttpOnly changes after dispatch of the last authenticated read are observable on the next read. This observation boundary and physical device safe areas remain outside the observed Chromium recovery proof.

Root completed the repairs and added explicit controls: product-detail addition replaces its history entry and returns focus to the catalog card; drawers use a whole-panel scroll path below 480px viewport height; confirmed keyboard removal focuses the remaining row or empty-state action; cookie loss after a prior locked read can be acknowledged only after a fresh empty read; stale present cookies require retained recovery metadata before discard. A browser case combines a truncated cookie with removed recovery metadata and confirms no discard is offered. On the clean implementation revision, `pnpm verify` passed (42 Vitest, 34 normal Chromium, lint, types, boundary check and production builds); dedicated locked-cart and direct-route error tests passed 1/1 each, and the retained-session restart probe confirmed explicit recovery plus closed ports. Root inspected the 390/1440 bag and 1440 favorites captures. Independent code review and `verify-work` were then completed as recorded below.

Fresh standard-depth code review at clean HEAD `4aeb20c63d49327616169abd5b197d47c5a961ef` inspected 49/49 frozen paths; primary and challenger found no supported defect or material inspection gap. They were instructed read-only and changed no files; the host did not provide OS-enforced reviewer isolation. A separate cold `verify-work` reviewer observed the same clean start/end identity and returned PASS on the Phase 2 fixture claims only. It judged T20–T23, CA-FAV-01–03, CA-SHELL-02, CA-PDP-04/05 and fixture-limited CA-PDP-07, CA-CART-01–05, E2E-08–14, the bag/favorites portions of E2E-23–24, and fixture provenance/isolation portions of CA-CHK-01, CA-CONF-01 and CA-NEWS-03. `PR not consulted`. The independent results do not establish live-provider, hosted purchase/payment, production or release readiness.

## Phase 2 follow-up review (2026-12-14)

Fresh reviewers challenged the follow-up fixes on the branch after the previous Phase 2 acceptance. Findings were repaired before the current candidate was frozen:

| Finding | Disposition |
| --- | --- |
| A queued abandon action could leave stale pending UI after another tab cleared its intent. | Reconcile after releasing the lock when the expected intent is absent or changed. |
| A stale Retry button could replay a different intent that replaced the one shown to the shopper. | Pass the displayed intent ID; compare it under lock before any read or write; refresh after an ID mismatch. |
| Reload/storage refresh could bypass a persisted Retry-After deadline. | Check and retain the persisted deadline before issuing a cart GET. |
| A no-op favorite removal in another tab could arm a stale focus handoff. | Arm focus restoration only when membership actually changes. |
| Focus could be stolen after a favorite/card removal or while a bag deletion was pending. | Preserve focus moved elsewhere; hand off from a removed card; recheck focus inside the bag animation-frame callback. |
| Cross-tab favorite tests could pass before every queued callback finished and compared slugs in place of stored IDs. | Await each originating tab's completion message and compare exact fixture product IDs independent of lock order. |
| Multi-digit badge layout and the two delayed focus paths lacked browser evidence. | Add Playwright assertions and 390/1440 screenshots for a 12-unit badge, same-card focus, and delayed bag deletion focus. |

Fresh security review found no remaining security/privacy defect. Fresh UI review found no remaining accessibility or evidence gap. `pnpm verify` passed lint, workspace types, 42 Vitest tests, boundaries, builds, and 40 Chromium tests; two conditional cases were skipped in the normal run. The dedicated cart-locked case passed 1/1. On 2026-12-14 the owner waived the dedicated verifier mechanism for Phase 2. A separate independent evidence assessment returned PASS for the scoped fixture claims on clean commit `369fe80c74c5bc931b8d7fc630b6888c719744df` and found no material functional defect or evidence gap. This closes Phase 2 acceptance for the fixture claim set only; live-provider, hosted purchase/payment, production and release remain unaccepted.

## Shopify synthetic T31 contract review (2026-12-15)

A fresh independent read-only review inspected [`apps/api/src/commerce/shopify-wire.ts`](../apps/api/src/commerce/shopify-wire.ts) against the selected Shopify Storefront API documentation. It found no code defects in the fixed GraphQL catalog/search operations, selected response schemas, GraphQL error/partial-data handling, or exact BRL `MoneyV2` conversion. The review did not run tests, edit files, access a store, or make provider requests. This review covers the synthetic unwired contract increment only; it is not T31, provider parity, or Phase 3 acceptance. Account/plan setup, representative real products, catalog count/search parity, cart discount and line permission representation, checkout host, and isolated payment testing remain open.

### Synthetic cart contract review

A separate fresh read-only review checked the uncommitted cart operation and schema increment against Shopify Storefront API `2026-10`. It found the GraphQL fields, mutation payloads, discount union, warnings, and line-permission variants consistent with the documented schema. It flagged that the initial checkout URL brand could imply host trust while accepting any HTTPS URL. The implementation now exposes an unbranded HTTPS URL syntax check and states that a live redirect must separately validate the configured account-qualified host. A fresh independent recheck found that finding repaired and no further defect in the narrow reviewed scope. These reviews did not run tests, access a store, make provider requests, or accept T31; no live checkout host has been qualified.

## Shopify latest-reference and account-evidence refresh (2026-12-15)

The current `latest` Storefront API reference labels `2026-10` as the latest stable version, confirming the code's explicit pin; the plan retains response-version/fall-forward checks and quarterly requalification. Shopify's current authentication guidance requires the case-sensitive `Shopify-Storefront-Buyer-IP` header on server-side requests resulting from buyer traffic and warns of throttling, reduced bot protection and unauthenticated checkout if omitted. This corrects T31's former “omit buyer IP when untrusted” fallback: derive only from trusted Vercel-supplied request metadata, pass through the authenticated internal boundary, and fail buyer requests closed if it is unavailable. Static/build requests without buyer traffic are separate. Current Vercel header docs support the documented client-IP field, subject to the no-unqualified-proxy prerequisite. References: [Shopify Storefront API authentication](https://shopify.dev/docs/api/storefront/latest#authentication), [Shopify API versioning](https://shopify.dev/docs/api/usage/versioning), [Vercel request headers](https://vercel.com/docs/headers/request-headers).

Pedro supplied `mhphcq-xc.myshopify.com`, Basic plan and Headless-installed status; his screenshot shows an `Alva Headless` storefront, API management controls, and no domain attached. Permissions/tokens were not exposed or inspected. Shopify says Headless API permissions are shared across storefronts; the plan now requires read-only inspection before any permission changes. Its Domains section is for verified wallet domains, requires ALVA-hosted HTTPS and is not required for Storefront API access. Keep it unset until ALVA's public domain and wallet scope are settled. This owner evidence does not qualify payment setup, exact checkout host, API credentials, real-product parity or T30/T31 acceptance. No account access, provider request, credential retrieval or transaction occurred.

## Shopify synthetic wire-schema tests (2026-12-15)

Added [`apps/api/test/shopify-wire.test.ts`](../apps/api/test/shopify-wire.test.ts) for the existing pure Storefront wire module. The focused Vitest command ran under Node 24.23.0 and passed 10 tests; `git diff --check` passed. Synthetic payloads exercise browse, collection, search, product, cart read, and create/add/update/remove response schemas; exact BRL conversion and GraphQL error-envelope handling; and nested price, pagination, permission, discount, warning, user-error and gift-card shapes. No provider request or account action occurred. The checkout assertion checks HTTPS syntax only; it does not validate Shopify's configured host.

The first independent test review found that operation response schemas were not exercised with representative payloads; the implementer added catalog/cart payload cases. The re-review found a low coverage gap for non-empty discounts and gift cards; those payloads and rejection cases were added. A fresh independent read-only review then found no remaining issue in this test-only increment. The review did not run tests or edit files. This evidence covers synthetic schema behavior only; it does not establish provider parity, integrated T31, or Phase 3 acceptance. Account token placement, real O07 products, BRL/store configuration, buyer-IP path, exact checkout host and an approved isolated test environment remain open.

## Shopify checkout hostname contract follow-up (2026-12-15)

The synthetic increment adds exact HTTPS hostname validation in the API-side wire module. It accepts the default HTTPS port, preserves the original opaque URL, and leaves hosted redirect wiring for integrated T31/T32. Independent read-only reviews identified missing positive coverage for portless checkout URLs and matching port-bearing configurations, equal synthetic cart amounts that could hide crossed fields, and malformed configured hostnames that could pass if the URL repeated the same value. The final implementation validates configured DNS hostname syntax and covers the matching malformed cases. The cart read and mutation assertions now use distinct canonical amounts and preserve the full synthetic cart ID and separate line permissions.

A fresh read-only code review of all four changed paths on clean `3a2d83b03ce49c7479ab3c154be524f85e4cb0a4` found no remaining issues in the synthetic increment. The reviewer observed the same clean identity before and after and inspected the focused and full fixture check transcripts without rerunning them. The instructions constrained reviewer writes, with inherited host permissions. The separate acceptance attempt is recorded in [execution state](execution-state.md#phase-3-synthetic-contract-follow-up-2026-12-15).

## Online commerce scope review (2026-12-16)

A fresh independent read-only review checked D18 across the architecture, handoff, plan, provider qualification, and execution record. It found stale ERP/POS references, an ambiguity between T32 qualification and O09 acceptance, and missing Appmax payment mode in the release manifest. The recheck found no remaining issues after these were corrected. All 24 task IDs and the 56 CA and 30 E2E source identities remain mapped. This review covers the documentation change. Live Phase 3 and 4 acceptance remains pending.

## Shopify transport contract draft review (2026-12-17)

Fresh independent read-only review of untracked `apps/api/src/commerce/shopify-transport.ts` and `apps/api/test/shopify-transport.test.ts` at `fecbed6c36a1c715a062709628fb9ce7fc6eb640` found no transport-level defect requiring repair, and identified these bounded gaps:

| Finding | Disposition |
| --- | --- |
| The helper accepts a syntactically valid buyer IP and relies on its caller to source it from authenticated trusted ingress. | Confirmed integration prerequisite. There is no runtime consumer yet. The future route must derive the IP only from direct Vercel-supplied trusted metadata, carry it over the authenticated facade boundary, and fail closed when missing. T31 remains partial until that path is implemented and evidenced. |
| The injected sender contract tests do not prove real Fetch redirect behavior or that a token is withheld after a redirect. | The helper explicitly passes `redirect: 'error'`; the tests assert that policy and reject an injected already-redirected response. This remains synthetic policy evidence. Verify redirect behavior when wiring the native Fetch sender, without treating this helper test as deployed transport evidence. |
| No Shopify transport consumer is integrated into API routes or provider configuration. | Confirmed scope boundary, not accepted as complete T31. Runtime wiring, server-only token loading, cart projection, trusted ingress, and checkout handoff remain separate work behind T30 evidence and interface review. |

The reviewer read the relevant Phase 3 authorities and integration assumptions, made no changes, and ran no checks. Root ran the documented toolchain controls after the draft: Node 24.23.0, pnpm 11.28.7; focused wire/transport Vitest 40/40; `pnpm verify` passed lint, workspace type checks, all 82 Vitest tests, boundary check, production builds, and Playwright 40 passed with two documented conditional skips. These results are bound only to the local uncommitted draft plus existing fixture tree. No transport was exercised by application routes, no provider was contacted, and no independent Phase 3 acceptance was performed.

## Shopify cart v2 contract review (2026-12-17)

A fresh independent review of the v2 contract and its API/facade/client integration initially found one P2 copy defect: unavailable-line guidance promised both reducing and removing even when the contract could grant only one or neither action. Root made the copy conditional on the v2 permission flags and reran `pnpm verify`. A fresh independent read-only re-review returned **NO_FINDINGS** on the repaired tree. The review covered explicit v1/v2 negotiation, version-bound receipts including `lastIntentId`, provider cost fields and estimate flags, separate quantity/remove permission representation, schema-before-cookie-forwarding behavior, UI state and the standalone unintegrated transport. The reviewer made no edits and ran no checks. This is code review only; actual Shopify mapping, buyer-IP trust, native redirect behavior and live cart write/removal reconciliation remain unverified. The separately bounded synthetic acceptance result is in [execution state](execution-state.md#shopify-cart-v2-synthetic-contract-2026-12-17).

## Shopify cart projection review (2026-12-17)

Independent review of the pure Shopify cart-to-v2 mapper initially found that non-empty discount and gift-card adjustments were not represented in the ALVA cart, and that duplicate Shopify line IDs could be accepted. The implementation added canonical discount and masked gift-card fields/display (without requesting or exposing gift-card IDs or full codes) and rejects duplicate provider line IDs. Fresh targeted read-only re-review of the repairs found **NO_FINDINGS** in discount/gift-card projection, privacy and duplicate-ID handling. A separate fresh evidence assessment returned **PASS for bounded synthetic projection claims only**, including complete-cart requirements, exact BRL and estimate handling, approved-catalog matching, discount/masked gift-card representation, permissions, fresh-cart reference resolution and private identity handling. The mapper's context/revision/intent/review metadata remains caller-supplied; this is a known integration prerequisite, not a live state-provenance proof. No account or provider was accessed and no runtime route consumes this mapper. This does not establish integrated T31, provider parity, T32/T33 or Phase 3 acceptance.

## Phase 3 checkpoint review (2026-12-23)

A fresh independent read-only review of the December 23 checkpoint `7361d37` found five scoped issues. Fixture totals were attributed to Shopify and presented a charge while checkout was disabled. The bag omitted cart-level item discounts, and quantity-one guidance and controls did not match update/remove permissions. The draft line resolver accepted snapshots that the mapper rejected for completeness or unsupported lines. The draft transport buffered successful response bodies without a byte cap. Repairs use neutral fixture wording, show line and cart-level adjustments in their respective places, enable last-unit decrement according to removal permission, share the complete-cart structural guard and enforce a provisional 1 MiB decoded response cap. The cap must be qualified against the approved catalog and cart before live wiring. The browser scenarios use fixtures or injected responses. A separate fresh code reviewer inspected the complete repair delta on `905647e` and found the five scoped code repairs sound. The reviewer found one low-severity documentation mismatch about the demo checkout charge. Architecture §6.2 now distinguishes the v2 field and receipt from the fixture display. The reviewer did not rerun controls or make edits.

A separate independent evidence assessment inspected the clean documentation revision `423e52c`, confirmed its behavioral tree matches `905647e`, and supported all five bounded fixture and synthetic regression claims. It inspected the source and tests, the three authored transcripts and the 390px and 1440px bag captures. The transcripts contain the outcomes. The [execution record](execution-state.md#phase-3-resumption-2026-12-23) binds the toolchain, source revision, scenario selection and port-closure observation. The reviewer did not rerun controls. Authenticated state provenance, native Fetch behavior, representative Shopify payload sizing, hosted compatibility and T33 remain open.

## Shopify product-detail projection review (2026-12-24)

Independent review of `eacd2aa` found variants with indistinguishable option labels could appear as separate selectable items and that more than 20 approved images could reject an otherwise valid product. `1486d23` validates customer-visible label uniqueness and respects the shared 20-image limit with the featured image first. Fresh read-only code review found no remaining issues in the repaired scope. A separate read-only evidence assessment passed the bounded synthetic product, cart, quick-detail and fixture regression claims on that clean revision. It inspected source, tests and the commit-bound transcript without rerunning controls. It did not accept live Shopify integration, production image delivery, an interactive gallery or Phase 3.
## Shopify Preview continuation code review (2026-12-25)

A fresh cold read-only reviewer inspected the complete Shopify Preview continuation diff at `91c9a0c49975e0da6f74c514d999c2079c202fc9`, including the API mode/origin/staging gates, exact approved product scope, provider token boundary, sanitized provider errors and throttling, Vercel ingress reconstruction, response-mode proof, and read-only UI behavior. It found no supported code defect. The reviewer ran no checks and made no changes. The local controls are recorded in `docs/execution-state.md`; the separate acceptance assessment and all hosted Shopify ingress/catalog evidence remain pending. This is a local code-review result, not T31 or Phase 3 acceptance.

## Shopify test cart v2 code review (2026-12-26)

A fresh independent read-only review inspected the local v2 Shopify test-cart and hosted-checkout integration against the merged CartViewV2 client, API/facade contracts, trusted ingress, exact checkout-host check, mode gates and ambiguous-write behavior. The first review found one blocking defect: `CartClient.checkout()` omitted `X-Alva-Cart-Version: v2`, so the Shopify-test facade returned 400 before Railway dispatch. The repair adds the header and a facade test that checks version negotiation, trusted buyer-IP and cookie forwarding, and checkout-handoff schema validation. Fresh read-only re-review found the blocker repaired and no new issue in the rechecked lines.

A separate independent implementation review noted that the confirmed `cartCreate` response is now mapped without another provider request, closing that post-mutation read window. A lost or unusable Shopify `cartCreate` response, or a lost response cookie, can still leave a provider cart whose capability is unknown to ALVA; the client preserves the pending intent and blocks another create, but recovery is not implemented or proved. This is an accepted code boundary only for this incremental PR, not a commercial-release PASS; T31/T22 remain open. The reviewer also did not qualify actual checkout hostname or hosted native Fetch behavior.

Local controls on Node 24.23.0 / pnpm 11.28.7: focused T31 suite 8 files / 163 tests passed; full `pnpm verify` stages passed lint, workspace typecheck, 201 Vitest tests, boundary check and production build; Playwright local two-service run passed 42 with two conditional skips after managed approval to bind loopback. No live Shopify request, payment, stock change, deployment or Appmax setting change occurred. Code review and synthetic evidence do not close T31 or T33; hosted account evidence, Appmax provider-specific no-charge inputs/cleanup, and a separate integrated acceptance assessment remain open.

## Shopify estimate and diagnostics code reviews — 2026-12-26

Fresh cold read-only reviewers independently inspected the uncommitted changes against main `42c7f3d`. This is bounded code review, not T33 acceptance.

- `estimate_fix_review`: no supported defect in `shopify-test.ts` and its test diff; recommended retaining estimate-versus-review separation. Canonical amounts/estimate flags remain exact-review-bound; availability/invalid-line and checkout-host guards remain. Last-line removal synthetic cases do not establish the actual hosted failure cause.
- `transport_diagnostics_review`: no supported defect in `shopify-transport.ts` and its test diff. Diagnostic operation labels, GraphQL codes and schema paths derive from fixed local allowlists; values/messages/credentials/capabilities/IPs are excluded. Output bounds were inspected. The reviewer notes the repeated-path test does not independently exercise eight distinct paths or unknown/deep-path fallbacks, and diagnostics do not cover HTTP/send/version failures. No change to public parsing outcomes was found.
- Independent Production readiness audit: current source has no runnable `live` adapter, no web live mode and incomplete provider-backed write receipts/recovery/continuation. [Concrete release package](production-commerce-release.md) records the qualified pair and remaining gates. This audit is not purchase acceptance.

Root full local verification on Node24.23.0/pnpm11.28.7 passed lint, workspace types, **226 unit tests**, boundaries and production builds. `pnpm verify` stopped at sandbox loopback EPERM; only browser controls were rerun with managed socket permission. The managed browser rerun passed **42 tests with 2 conditional skips**; these remain fixture browser regressions. Hosted source42c tests verified create and quantity changes but revealed estimated-cost checkout blocking and ambiguous removal; [bounded evidence](appmax-test-attempt-2026-12-26.md). No T33/T43/T53 PASS is asserted.

## Shopify removal argument review — 2026-12-27

Fresh independent read-only review against main `d26bb21` found no supported defect in the bounded `shopify-wire.ts`/`shopify-test.ts` and associated tests diff. Removal now supplies only required `lineIds` from a fresh complete cart after opaque-reference/permission checks; receipt validation and advancement are unchanged. Tests assert exact variables and no viewKeys for both provider line shapes, plus successful/denied/malformed outcomes. Hosted cause/correction remain unverified.

A separate fresh transport re-review found no supported defect in the diagnostics-only validation-code increment. Only ten local code literals or unknown reach the log, examining at most eight errors before deduplication. Tests cover all ten, hostile and non-string codes, exact matching, sensitive-field exclusion, unchanged parser output and the cutoff. These are code reviews only, not T33 acceptance.

## Headless evidence assessment — 2026-12-27

A fresh cold independent assessor, separate from the PR16/17 code reviewers, read source `7f367bf`, project authorities and the current bounded evidence. No file/artifact writes, tests, provider/network/UI access or secrets were used; Git status stayed identical during assessment. Result: **T31 partial, T32 blocked, T33 blocked; no purchasing/recovery/release PASS**.

Supported as documented operator observations: approved Bikini01 catalog/detail/R$129.90 BRL, headless create and quantity1→2→1, preserved removal retry after PR17, same-cart re-add with labeled estimates/enabled checkout, and exact-host handoff through the unchanged visitor-password gate to the hosted form with one item/card/AppmaxPix. The assessor independently checked that apps/web was identical between PR16 and17. Observations used web16/API17, followed by documented matched-source17 alias assignment; not all cases were rerun after reassignment.

Limits: the assessor did not independently observe Shopify/Appmax or inspect original hosted screenshots/provider logs. HTTP200 alone is not mutation/payment proof. Local244 unit tests and prior42 browser passes/2 conditional skips remain synthetic/fixture controls. Successful ordinary removal retry does not qualify lost committed response/cookie, unknown creation, late writes, replicas or missing/converted carts. Earlier no-orders/one-abandoned/stock2 readback applies to that observation only; Appmax Pix state and sandbox-card Shopify compatibility remain unresolved.

Outstanding T31: provider-backed reconciliation, deployed tabs/buyers isolation, spoofed ingress/directAPI, timeout/native transport and WAF legitimate recovery. T32: successful supported card/Pix, pending/expiry/order/guest status/email/refresh/continuation, shipping/pickup and payment/stock review. T33 needs complete integrated evidence followed by the required acceptance process. Release additionally needs qualified live code/config/routing, online lifecycle, owner content/operations/newsletter/threshold inputs and Pedro's complete-cost evidence.

Pedro/provider next action is Appmax sign-in or redacted attempt diagnostics and confirmation of the actual Shopify-app test procedure. No real payment or disabling test mode is justified by this assessment. Stale execution-state/release-package summaries identified by the assessor were reconciled to the newer bounded cart/form observations without changing the gate result.
