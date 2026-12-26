# ALVA planning context

Status: implementation activated on 2026-12-10. The user explicitly instructed: “Read /Users/pedro/Projects/alva/HANDOFF-orchestrator-prompt.md and execute it as ALVA’s implementation orchestrator. Follow its authority, sequencing, delegation and verification rules.” This transitions D09's historical planning-only scope to authorized local, reversible implementation, dependency installation, repository setup and verification. Account creation, subscriptions, provider-side changes, charges/refunds, external messages and public deployment retain separate authorization boundaries. See [execution state](execution-state.md).

The same explicit instruction was renewed on 2026-12-11. Existing D13 authorization persists; provider-side changes, spending, transactions, external messages and publication still need their separate authorization. Phase 0/1/2 fixture acceptance is recorded in execution state. On 2026-12-13 the owner renewed D13 for T20–T23 from the merged Phase 1 baseline, with fixture verification and separate Phase 2 review gates. On 2026-12-15 Pedro selected Shopify as the commerce provider and said he is handling cost qualification; see D16–D17. Shopify account setup, domain, credentials and isolated test conditions remain unverified.

On 2026-12-23 Pedro renewed execution of the Phase 3 continuation plan. The next milestone is a verified protected fixture preview, followed by account-bound Shopify qualification when the approved products and isolated procedure are available. The local continuation and hosting prerequisites are recorded in [execution state](execution-state.md#phase-3-resumption-2026-12-23).

## 1. Authority and scope

The functional authority is [ALVA_Especificacao_UI_UX_Funcional.md](../ALVA_Especificacao_UI_UX_Funcional.md), including its existing `CA-*`, `E2E-*`, and S01-S14 identifiers. The `(1)` copy is identical and is not a second authority. Later explicit user decisions below supersede conflicting suggestions in that specification. Proposed choices remain proposed until answered.

The original requested deliverables were a lower-level technical design and an implementation plan. D13 activates their local implementation through the project handoff. The product is a pt-BR/BRL storefront that preserves ALVA's approved identity and supports guest shopping, shipping and pickup, Pix and card payment, and shared physical/online inventory.

## 2. Accepted decisions

| ID | Accepted user decision | Consequence |
| --- | --- | --- |
| D01 | First release is a functioning store after testing. | Fixture-only UI is an intermediate milestone, not commercial completion. |
| D02 | Independent ALVA frontend backed by managed commerce. | Keep presentation custom and commerce operations in a provider. |
| D03 | Provider-hosted checkout is acceptable. | This supersedes the custom checkout composition proposed in source §11.2; preserve purchase outcomes and recovery criteria. |
| D04 | Bling Cobalto was the original ERP planning baseline. | Superseded by D18. There is no existing ERP migration in the ALVA software scope. |
| D05 | Shared physical and online inventory is a business objective. | Pedro owns the offline workflow and how it affects availability. ALVA reads Shopify’s approved online sellable quantities and verifies the online lifecycle. Any cross-channel inventory claim needs separate owner evidence. |
| D06 | Shipping plus pickup; Pix plus card. | Coverage, origin, pickup instructions, payment terms, and providers are not supplied by this choice. |
| D07 | Target R$350/month, excluding payment processing and shipping charges. The original comparison included ERP, commerce and storefront hosting and revised the earlier R$200 target after selecting Vercel + Railway. | Pedro qualifies the complete recurring cost of the online package under D17 and D18 before selecting subscriptions. |
| D08 | Minimize ongoing maintenance; launch when ready rather than on a fixed date. | Prefer managed operations and native provider workflows; readiness is evidence-based. |
| D09 | Proceed with lower-level planning. | Author design and phased tasks; execution has not been requested. |
| D10 | Host on Vercel + Railway and choose the best fitting stack. | Target Next.js App Router + React + TypeScript on Vercel, with a small Fastify/Node.js TypeScript API on Railway. This supersedes the Astro/Cloudflare recommendation. Exact supported stable versions are qualification work, not assumed. |
| D11 | Use provider-hosted confirmation and order status for v1. | This resolves the S09 ownership choice; actual guest access, pending payment, refresh and recovery remain provider-proof gates. |
| D12 | Use standard variants and ordinary independently stocked fixed sets. | No mix-and-match builder or native kit dependency in v1. Real product mappings still need evidence. |
| D13 | Execute the project handoff as ALVA's implementation orchestrator (2026-12-10). | Local reversible implementation and verification are authorized under the handoff's sequencing, delegation and independent gates; D09 remains historical. No spending, provider mutation, real transaction, external message or public release authorization is implied. |
| D14 | Fix the disabled local storefront controls after the T13 verification findings (2026-12-12). | Authorizes browser-local fixture favorites and a demo bag sufficient to exercise navigation, selection, and state preservation as a bounded T13 repair. This does not authorize provider-backed cart work, checkout, payment, or any real transaction, and it does not claim T20–T23 complete. |
| D15 | Qualification planning target R$450/month for commercial-ready tier comparison, recorded 2026-12-14. | Qualification only; does not change D07's R$350/month production target, authorize subscriptions, spending, overage or account changes. Use monthly candidates and recheck complete costs before any purchase. |
| D16 | Select Shopify as ALVA's managed commerce provider for the headless storefront (2026-12-15). | Replaces Nuvemshop as the active candidate. Use Shopify Storefront API and Shopify-hosted checkout contracts. Public API availability does not establish ALVA account setup, plan features, token configuration, domain, payment methods, or test eligibility. This decision does not authorize account creation/configuration, subscriptions, live requests, transactions, or publication. |
| D17 | Pedro owns and is handling provider and hosting cost qualification (2026-12-15). | The orchestrator should not spend time estimating or selecting costs. Preserve the R$450 qualification target and R$350 production target as recorded constraints; no subscription, spend, overage or provider-side change is authorized. Owner cost evidence remains needed for release readiness. |
| D18 | Pedro owns physical sales and fiscal documentation outside ALVA software delivery (2026-12-16). Shopify alone owns online commerce records. | Replace the Bling requirement in D04. ALVA uses Shopify for its online catalog, SKUs, prices, sellable inventory, orders and fulfillment status. Engineering scope covers the online store. Pedro owns O05 outside the software acceptance gates. |
| D19 | Bikini 01 is sufficient as the sole real product for basic Shopify and Appmax integration verification (2026-12-24). | Supersedes the earlier three-product sample requirement. Retain the storefront's ordinary variant and fixed-set behavior. Qualify the actual catalog, stock, cart, checkout and guest recovery within the approved scope. Additional live product types do not block the basic integration test. Payment safety, approval of the isolated procedure and launch gates still apply. |

Shopify is the selected commerce provider; actual Shopify store/API/domain qualification is not complete. Vercel + Railway are selected hosts. The user accepted hosted S09 and ordinary product modeling, then superseded the earlier framework/hosting recommendation with D10. The [execution record](execution-state.md) tracks provisioned infrastructure and outstanding evidence.

## 3. Planning baseline (historical; current execution is in execution-state.md)

Before planning documents were added, the root contained twelve files and no subdirectories. It is not a Git repository. There are no application sources, package scripts, lockfiles, runtime configuration, tests, fixtures, CI, or project verification guide. No applicable AGENTS.md was found in the project or inspected ancestors.

Available assets: official logo SVG, vector logo PDF, two 6000px logo PNGs, five additional concept PNGs, and the one-page `ALVA_Loja_Online.pdf`. The parent visually inspected the complete layout PDF. These assets do not establish real products, stock, materials, prices, or a real photograph of the store. The local `serif.otf` mentioned in source §3.3 is absent; its file/license or an approved substitute is required before final visual acceptance.

The published prototype was not inspected: the web fetch failed; the ChatGPT Chrome host was unavailable; a Playwriter relay attempt failed. The PDF and specification are available references, but neither proves live prototype behavior.

Node v22.14.0 and Git 2.41.0 were observed locally. Neither is a selected production toolchain. No lint/typecheck/test/build/runtime command is currently proven for this project. Commands named in future tasks must be created and documented before use.

## 4. Provider evidence inspected during planning

These are documentation findings, not ALVA account tests. Commerce research was inspected in the session dated 2026-12-09; hosting evidence was refreshed on 2026-12-10. Native integrations still require configuration and account-specific validation.

### 4.0 Current Shopify selection and public contract

D16 selected Shopify on 2026-12-15; see the current public-source summary and account gaps in [provider qualification](provider-qualification.md). Shopify documents tokenless core Storefront API access, Headless-channel tokens for private server access, GraphQL carts and hosted checkout. This does not prove the ALVA store, plan, domains, payments, recovery or test setup. Sections 4.1–4.4 below are historical Nuvemshop candidate research and are not active provider requirements.

### 4.1 Nuvemshop access and public catalog

The [Storefront getting-started guide](https://nuvemshop.dev/storefront-api/getting-started) documents stable API version `2026-11` for public products, categories, search, shipping options, carts, and hosted checkout. Storefront access must be enabled manually. Customer-account and payment-options APIs are described as unstable. Eligibility on the budgeted commerce plan is not established.

The [authentication guide](https://nuvemshop.dev/storefront-api/authentication) permits tokenless browser access and server-held Storefront tokens. Tokens must stay off the browser. A server acting for a buyer can forward the trusted buyer IP for per-buyer rate accounting. Browser calls cannot forward cross-origin cookies; a server checkout handoff can preserve permitted attribution cookies. Marketing tracking is not approved project scope.

### 4.2 Cart contract constraints

The [stable cart reference](https://nuvemshop.dev/storefront-api/resources/2026-11/carts) establishes these integration constraints:

- Cart IDs are opaque bearer credentials and must not enter logs or shared URLs.
- Line writes set absolute quantities; repeat the same intended value, serialize writes, and honor `Retry-After`. A timeout or 5xx does not prove failure; a delayed write can still apply.
- Render the canonical returned cart. A checkout call returns a provider URL on the store's configured main domain.
- `409 cart_locked` indicates a payment in progress; replacing the cart does not cancel that payment. `404 cart_not_found` can mean conversion into an order, not just expiration.
- Kit variants are rejected. A normal independently stocked fixed-set SKU is a different product modeling choice and still needs validation.

These constraints are summarized once here; architecture and tasks should link here instead of copying the provider reference.

### 4.3 Catalog and shipping details to validate

The current [product search reference](https://nuvemshop.dev/storefront-api/resources/2026-11/product-search), [product reference](https://nuvemshop.dev/storefront-api/resources/2026-11/products), and [shipping-options reference](https://nuvemshop.dev/storefront-api/resources/2026-11/shipping-options) are the contracts to bind during provider preflight. Do not assume accent handling, editorial sort, complete counts, available variant fields, or whole-bag shipping behavior solely from endpoint names. These must satisfy the existing source acceptance claims or trigger a design decision.

### 4.4 Bling integration

Historical Nuvemshop and Bling research. D16 selected Shopify and D18 retired the Bling requirement.

The [Bling authorization guide](https://ajuda.bling.com.br/hc/pt-br/articles/360046163434-Autentica%C3%A7%C3%A3o-com-a-Nuvemshop) documents installing and authorizing the existing connector. Its [configuration guide](https://ajuda.bling.com.br/hc/pt-br/articles/4415320669591-Configura%C3%A7%C3%A3o-da-Nuvemshop) documents exporting stock changes and importing orders, with order-status and payment-condition mappings. It does not by itself prove cross-channel atomic reservations or ALVA's pending-Pix, cancellation, refund, and stock-release behavior.

The separate [order integration guide](https://ajuda.bling.com.br/hc/pt-br/articles/360046184594-Pedidos-de-venda-da-Nuvemshop) describes mappings from pending to open, paid to in-progress, and canceled to canceled, with stock reversal requiring configuration and matching SKUs. These are documented examples to validate, not already approved ALVA mappings or proof that reservation/reversal happens exactly once.

Nuvemshop's [customer status guide](https://atendimento.nuvemshop.com.br/pt_BR/status-dos-pedidos/como-meu-cliente-pode-ver-o-status-de-um-pedido) documents a per-order hosted tracking link available after checkout and through transactional email or the merchant. This supports investigating the hosted S09 option without adding mandatory customer accounts; actual headless return, refresh, pending-payment recovery and email delivery still require proof.

Shipping-label access has conflicting published descriptions: the [Bling logistics guide](https://ajuda.bling.com.br/hc/pt-br/articles/36498733020055-Integra%C3%A7%C3%A3o-com-o-Log%C3%ADstica-Nuvemshop) names Escala/Next, while a [newer Nuvemshop article](https://atendimento.nuvemshop.com.br/pt_BR/explore-o-nuvem-envio/como-imprimir-etiquetas-nuvem-envio-no-bling) excludes only Começo. Confirm the actual plan/workflow rather than budgeting automatic label printing in the ERP as available.

### 4.5 Historical Nuvemshop cost baseline (superseded)

The values below predate D16 and are not a Shopify estimate. Pedro owns cost qualification under D17; this historical comparison must not be used to accept current provider costs.

| Item | Published cost or constraint | Evidence |
| --- | --- | --- |
| Bling Cobalto | R$60/month; 5 users; up to 200 imported marketplace/API orders. Confirm how native connector imports count. | [Bling plans](https://www.bling.com.br/planos-e-precos) |
| Nuvemshop Essencial candidate | R$79/month; annual effective price differs. Storefront API eligibility and additional fees remain unknown. | [Nuvemshop plans](https://www.nuvemshop.com.br/planos-e-precos) |
| Conditional subscription subtotal | R$139/month, leaving R$311 against D15's R$450/month qualification planning target before hosting and other fixed needs. This is arithmetic, not an approved complete package. | Above published subscriptions |
| Vercel Pro baseline | US$20/month with included usage credit; taxes and extra seats/usage require qualification. Hobby is restricted to personal/noncommercial use and is unsuitable for the live ALVA store. | [Vercel pricing](https://vercel.com/pricing), [terms §4](https://vercel.com/legal/terms) |
| Railway Pro planning candidate | US$20/month minimum; selected as the commercial-ready qualification candidate by owner direction. Actual usage, seats and terms require account proof. | [Railway pricing](https://railway.com/pricing), [plans](https://docs.railway.com/pricing/plans) |
| Commercial-ready planning baseline | US$40/month for one Vercel Pro developer and Railway Pro, plus the conditional R$139 commerce/ERP subtotal. At the planning sensitivity of R$6/US$, this is R$379 before taxes, overage and other fixed needs: within D15's R$450 qualification planning target, but above D07's R$350 production target. | Arithmetic from the published candidates above; actual invoice conversion must be checked. |

For the current Shopify package, Pedro handles provider/hosting costs. The earlier Nuvemshop admin URL is not a Shopify account reference. The owner-approved qualification traffic/order envelope is recorded in O11 and does not set production targets.

OPS2-01 adds a required operating envelope: the owner supplies or accepts order/traffic assumptions, quota reset/excess behavior, native caps/alerts, accountable recipients and threshold/exceed responses. O07/O10/O11 and T30/T51 bind these inputs. D15 is the R$450/month qualification planning target only; D07's R$350/month production target remains. Neither target approves spending; an unavailable hard cap and any interruption policy must be disclosed before subscription/release acceptance.

### 4.6 Selected hosting and stack research

[Vercel's Next.js guide](https://vercel.com/docs/frameworks/full-stack/nextjs) documents native framework support. The selected target is Next.js App Router with React and TypeScript, server-rendered public pages and narrowly scoped interactive client components. The Node.js server runtime avoids an additional edge-runtime compatibility layer. The earlier Astro/Cloudflare proposal is superseded.

[Railway's Fastify guide](https://railway.com/guides/fastify) documents its Node.js deployment path, generated public HTTPS domains and binding the service to the platform port and `::`. [Railway private networking](https://docs.railway.com/networking/private-networking) is confined to Railway project environments; Vercel cannot simply use `railway.internal`. The proposed boundary is authenticated public HTTPS between a thin same-origin Vercel facade and Railway, with the commerce adapter and secrets owned by Railway. No extra database, queue or ERP connector is justified by present requirements.

A pnpm TypeScript workspace with `apps/web`, `apps/api` and `packages/contracts` keeps wire schemas shared without moving server business logic into the browser. Exact compatible Node/framework/library versions and deployment checks remain T00/T01 evidence. No packages were installed and neither service was prototyped.

### 4.7 Browser coordination researched during review

[MDN's Web Locks reference](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API), inspected on 2026-12-10, documents exclusive same-origin coordination across tabs/workers in secure contexts. It is a candidate mechanism for cart writes, not proof that ALVA handles crashes, displaced responses or unsupported browsers. O11 and the cart contract checks must bind the actual supported behavior.

### 4.8 Security and rollback research

[`jose`](https://github.com/panva/jose) documents standard JWE support suitable for the authenticated confidential cart-cookie design. The Railway Node.js runtime and selected package version must be qualified; no cryptographic implementation was executed here.

[Vercel firewall concepts](https://vercel.com/docs/vercel-firewall/firewall-concepts) describes project-level WAF evaluation before deployment processing. A dashboard-managed project rule is a deployment-independent stop candidate; a rule stored only in versioned application configuration is not equivalent. Actual-account coverage of production aliases, old deployments and normalized routes must be proved. [Railway deployment actions](https://docs.railway.com/deployments/deployment-actions) explicitly restores both the old image and custom variables during rollback, so a Railway environment flag alone cannot establish rollback-persistent protection. T52 must prove the selected ingress controls and recovery against both hosts, including direct API attempts. Do not claim this proof from documentation alone.

The R$379 commerce/ERP scenario above belongs to the superseded candidate. Pedro owns qualification of the current Shopify and hosting costs under D17. D07 retains the R$350 monthly production target.

### 4.9 Public-ingress abuse controls

[Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) documents dashboard-managed fixed-window limits, IP-based counting and blocking responses. Counters are regional, so one rule is not a global spending cap; logging alone does not block. The selected design qualifies native ingress controls before avoidable Railway/provider work, without a new database or limiter service. T30 includes eligibility and metered costs; T31/T50/T51 require raw-HTTP rejection and legitimate-shopper recovery evidence. O11 owns production thresholds and availability trade-offs. UI debounce, CSRF, service authentication, provider 429 and budget alerts remain separate controls.

### 4.10 Execution refresh (D13)

T30's Nuvemshop public research dated 2026-12-14 is retained as historical candidate work in [provider qualification](provider-qualification.md), but D16 (2026-12-15) supersedes it. Shopify's official docs support tokenless access to core Storefront API features and describe Headless-channel tokens, GraphQL carts, and hosted checkout; these public facts do not prove ALVA's store or plan is ready. Shopify account/domain, payment and test conditions remain to be qualified. Pedro handles cost qualification under D17. The approved small qualification envelope and synthetic contract-only scope remain in force; no live provider behavior is claimed.

T00 local version evidence and sandbox runtime limitations are in [toolchain qualification](toolchain-qualification.md). These are partial execution evidence, not phase acceptance.

## 5. Open decision and evidence index

Choices O01-O03 are now resolved as recorded below; capability evidence remains open. Unanswered business and operating inputs are not silently chosen by the stack decision.

| ID | Unresolved item | Owner / resolution | Blocks |
| --- | --- | --- | --- |
| O01 — resolved choice | Vercel + Railway selected; Next.js + React + TypeScript / Fastify Node.js target under D10. | User delegated stack selection for these hosts; technical recommendation documented in architecture. | Version/runtime compatibility still needs T00/T01 evidence. |
| O02 — resolved choice | Provider-hosted confirmation/status for v1, D11. | User accepted recommendation. | Native guest reference/status, email and payment recovery still need T30/T32 proof. |
| O03 — resolved choice | Standard variants and ordinary independently stocked fixed sets, D12. | User accepted ordinary product modeling. D19 sets the basic live qualification sample. | Real SKU mapping and provider support still need T31/T40 proof; no mix-and-match builder. |
| O04 | Shopify store identity/plan, Headless channel/API access, server token, storefront and checkout domains, payment/shipping, guest recovery, and supported test method. | Pedro selected Shopify (D16) and owns cost qualification (D17). He reports Shopify Basic, the Alva Headless storefront, required Storefront API permissions and the selected public domain. The [qualification record](provider-qualification.md) gives the owner-reported details and outstanding account evidence. Vercel lists the public domain as verified as of 2026-12-23. Storefront DNS/HTTPS routing remains unproved; the hosted preview uses a protected Vercel origin. Account changes, purchases, provider contact and live requests require separate authorization. | Account-bound T30 and integrated live T31/T32/T40. Public contract work may proceed. |
| O05 — owner-managed | Physical sales and any effect on the stock available to the online store. | Pedro manages the operation outside ALVA software delivery under D18. | Owner evidence is needed for any cross-channel claim. T40–T43 verify only the Shopify online stock supplied under O07. |
| O06 | Shipping coverage, origin CEP, pickup address/hours, dispatch process and labels workflow. | Store owner supplies facts; provider preflight verifies supported workflow. | Real delivery configuration and launch. |
| O07 | Catalog/SKU count, variant counts, stock, photos, descriptions, materials, real prices and size tables. | Pedro approved Bikini 01 (ALVA-BIK-001) as the sole real sample for basic integration verification under D19. Synthetic examples still cover general product shapes. Approved launch catalog data remains an onboarding input. | Catalog limits, data onboarding and commercial release. |
| O08 | Newsletter: retain real signup at launch or defer it (deferral was recommended but unanswered). | User scope decision. | S13 implementation/release scope. Preserve source inclusion until explicitly changed. |
| O09 | Pix reservation/expiry/release; card installments; cancellation/refund stock effects; double checkout behavior. | Owner approves commercial policy after the online provider capabilities are proven. | Transactional integration acceptance and sales launch. No invented durations or terms. |
| O10 | Domain, operational owner/substitute, real contact channels, policies, font license and actual merchandise media. | Pedro named as ALVA owner on 2026-12-14. Admin reference supplied, but no branded checkout domain or substitute operator is confirmed. Partial approval 2026-12-12: concept sheets for local fixture/reference visuals only and Palatino/Georgia fallback for Phase 1 visual acceptance. This does not grant production merchandise-media rights or a font redistribution license. | Production identity, operations and launch; production visual/media rights remain open. |
| O11 | Numeric performance/availability targets, supported browser versions, formal accessibility target, and accepted order/traffic/cost-control envelope. | Owner approved the qualification sizing envelope on 2026-12-14: 50 active products/500 variants, 5,000 monthly sessions, 10 peak concurrent shoppers, 50 monthly orders and a 10-order peak day. Pedro is owner. This is for qualification sizing only, not a demand forecast, production SLA, rate limit or incident threshold. Substitute operator, production targets, browser matrix and alert/incident thresholds remain open. | Final nonfunctional and budget acceptance; existing responsive and keyboard criteria still apply. |

## 6. Change control for planning

- Preserve existing functional acceptance IDs and link extensions to their original source.
- Record new user answers in §2 or resolve §5, then refresh the affected architecture sections and plan tasks.
- Revisit vendor selection if Storefront access, hosted recovery, supported variants, stock behavior, or full recurring cost fails preflight.
- Revisit state/persistence only if D11 is explicitly changed or hosted recovery fails qualification; do not add order storage or admin APIs merely to repair an unverified assumption.
- D10 changes refresh both-host transport, runtime, deployment, cost and recovery evidence; earlier single-host reviews do not certify the revised boundary.
- Revisit online inventory rules when Shopify sellable quantities, product units or observed online stock transitions differ from the planning model.
- Publishing, purchases and provider-side mutations retain separate authorization. D13 authorizes local reversible implementation and verification; earlier planning-only statements are historical.
