# Production commerce release package — 2026-12-26

Status: **blocked; not a deployable live-commerce configuration**. Public Vercel deployment approval and staging test approval are recorded in the conversation. No new subscription, external message or live payment-mode switch is included.

## Current evidence

Protected Preview/staging runtime source is `7f367bf`. Actual Bikini01 catalog/detail/create, quantity edits, preserved-intent removal, same-cart re-add and exact-host handoff to the official hosted checkout form were observed after PR16/17 repairs. The existing visitor-password gate remains enabled. No headless payment was submitted. Earlier native Shopify card was test-marked but declined; Pix displayed an error. Independent documentary assessment supports only those bounded operator observations and leaves T31 partial/T32/T33 blocked. See [test evidence](appmax-test-attempt-2026-12-26.md).

The independent read-only Production audit found that API configuration permits `live` in production but adapter selection rejects it; web configuration cannot select `live`. Routes, trusted buyer-IP forwarding, cookie handling, mode proof and checkout UI are test-specific. Therefore changing only hosting variables cannot produce a working Production store. Existing test-mode deployment restrictions must remain enforced.

## Exact target pair to prepare after T31 qualification

| Setting | Vercel Production | Railway Production |
| --- | --- | --- |
| Identity | `alva-store` / `prj_DI9ImMVJfOBRsXzVFkuyXeMbYOWy` | `intelligent-surprise` / service `alva-api` (`d5f12e38-4b76-4a34-8a9e-c61db29c8555`) |
| Deployment environment | `production` | `production` |
| Commerce mode | qualified `live` implementation required | same qualified `live` implementation required |
| Public origin | `https://alvapraiadorosa.com` | identical exact origin |
| API URL | actual attached Railway HTTPS domain, pending | generated/attached domain, pending; guessed hostname is not evidence |
| Read/operations credentials | separate Production-only secret references | matching separate Production-only secret references |
| Cart encryption/review keys | absent from web | two distinct API-only key references |
| Shopify access | absent from web | store `mhphcq-xc.myshopify.com`; private token reference; approved product scope |
| Checkout host | validated handoff response only | qualify actual headless URL against `mhphcq-xc.myshopify.com` |

Do not copy staging credentials or publish a test-only adapter by relaxing its environment checks. No actual credentials appear in this package. Existing public shell/catalog failure is not live-commerce readiness.

## Ordered release gates

1. Preserve the observed removal repair and qualify general receipt reconciliation for lost create/update/remove responses, late writes and missing/converted carts. Existing cookie-only receipts cannot confirm a committed mutation when its updated cookie is lost. Preserve affected purchasing fail-closed; provider-backed reconciliation needs evidence before selecting a recovery implementation.
2. Qualify actual hosted handoff, guest continuation and confirmation, then Appmax test card/Pix and order/stock lifecycle under the approved Bikini 01 scope. Provider-only failure diagnostics/contact stay with Pedro unless delegated.
3. Implement shared qualified Shopify mechanics plus explicit read-only Preview, isolated test and live policies across API/web boundaries. Preserve canonical estimates, exact review/checkout-host checks, private cookies and buyer-IP provenance. Implement mode-correct recovery/continuation UI; a demo-session discard action is not Shopify recovery.
4. Provision the complete Production pair above, exact routing/authentication, ingress controls, compatible revisions and restoration mapping. Verify native blocking/recovery and rollback coverage under T51/T52. Do not use readiness/health alone as purchase evidence.
5. Obtain independent code review followed by separate acceptance evidence for T33/T43/T53. Complete newsletter scope/provider, approved launch catalog/media/policies/logistics/operator/threshold inputs and Pedro's complete-cost evidence. Production purchase activation remains blocked until these gates pass.

No order store, database or extra provider has been provisioned. If Shopify cannot support the required receipt/recovery behavior, adjudicate the persistence/architecture change with evidence before introducing paid infrastructure.
