# Appmax Shopify test attempt — 2026-12-26

Status: **failed payment attempts; Shopify order/stock reconciliation completed, Appmax Pix diagnostics still incomplete**. This is operator observation, not independent acceptance or T33 PASS.

## Scope and authorization

Pedro repeatedly authorized Bikini 01 Shopify/Appmax testing, including payment submissions and stock changes, and confirmed both payment methods are in test mode. The procedure was investigated directly after pasted AI answers failed to establish Shopify-app sandbox parity. No provider message was sent. The recorded API sandbox test inputs were used as a bounded experiment; their compatibility with these Shopify apps is not established by this result.

The operator inspected signed-in Shopify admin through Chrome's native computer controls. Both Appmax Cartão and Appmax Pix displayed `Modo de teste` and banners stating no real transactions would be processed. The separate checkout preview's session-test control was not changed. No Chrome setting was changed.

## Baseline

- Bikini 01, SKU `ALVA-BIK-001`, ordinary single variant, price R$129.90, quantity tracking enabled, **2 available**, overselling disabled.
- Shopify General settings selected **do not automatically fulfill any order line items**.
- The app list inspected showed Appmax Cartão, Stone Cartão, Shopify Messaging, and an uninstalled Stone Pix entry; no ERP/fulfillment app appeared in that list. This does not prove absence of all external automation.
- A theme-preview cart held one Bikini 01, but Shopify rejected its checkout as unavailable in preview. Navigating to the normal shop domain exposed the same one-item cart and a functioning checkout form.
- Actual checkout hostname observed: `mhphcq-xc.myshopify.com`. This checkout used Shopify's native Online Store, **not ALVA's Vercel/Railway headless handoff**.
- Synthetic buyer and example.com email; delivery used the configured store's address. No newsletter opt-in. Standard shipping displayed R$22.00 (3–5 business days), total R$151.90, single installment. No real card was entered.

## Observed attempts

1. **Card:** one submission using Appmax's documented API sandbox approved/captured test card, future expiry, synthetic test security code and documented test buyer document. Shopify first displayed processing, then `Houve um problema ao processar seu pagamento. Tente de novo ou use uma forma de pagamento diferente.` Card fields were cleared and displayed required/validity guidance. No paid/order confirmation appeared. This does not identify whether failure was tokenization, provider authentication, validation or gateway processing.
2. **Card reconciliation:** Shopify Orders displayed its empty state (`Os pedidos aparecerão aqui`); Abandoned checkouts also displayed an empty state. A refreshed Bikini 01 product page still showed **2 available**. These observations occurred before the Pix submission.
3. **Pix:** selected Appmax Pix and submitted once with the same synthetic buyer and total. After processing, Shopify redirected to `pix-on-site.appmax.com.br`, which displayed `Ops! Algo deu errado :(`. No QR, paid state or order confirmation was observed. The visible hostname does not establish which backend environment handled the attempt.

## Remaining reconciliation and next action

Chrome page capture became unreliable again during the final Shopify Orders/product readbacks: the browser chrome and tab titles were visible but page contents were absent/black. Consequently, **final Shopify order state, Appmax attempt state and stock after the Pix attempt are unverified**. Do not infer no order or unchanged stock from the failed Pix page. No cancel, refund, deletion, manual stock adjustment, gateway configuration change or further payment retry was performed. The test cart/checkout and any provider attempt records were retained for diagnosis.

Before another submission, inspect Shopify Orders/abandoned checkouts and Bikini 01 stock, then Appmax transaction/integration logs for these two attempts. Resolve the card processing failure and the Pix error using actual provider diagnostics. Provider contact remains Pedro's responsibility unless explicitly delegated. Do not disable test mode or substitute a real payment as cleanup. T32/T33 and commercial release remain blocked; this native Shopify experiment does not verify ALVA's headless integration.

## Reconciliation and headless check — later on 2026-12-26

Native Chrome page capture recovered after switching tabs. A refreshed Bikini 01 product still displayed **2 available**. Navigating to Shopify Orders displayed its empty state. Abandoned checkouts now contained one synthetic Teste ALVA checkout for **R$151.90**, unrecovered. Its expanded card timeline event displayed **Teste: Sim**, **Status: Falha**, Appmax Cartão de Crédito, and gateway error **`instrument_declined`**, with the message that the card operator declined payment. This confirms a failed test card transaction, not successful API-sandbox-card compatibility with the Shopify app. No cleanup transaction or stock adjustment was needed based on those Shopify observations. Pix's provider-side attempt state remains unverified.

Authorized protected Vercel Preview and Railway staging were configured for `shopify-test`, identical exact public origin `https://alva-store-shopify-preview-pedro-leaos-projects.vercel.app`, checkout host `mhphcq-xc.myshopify.com`. Both deployments used main `42c7f3d53966c20707c24a63de709a0b49300a0f`. Vercel deployment `dpl_BFqPiNbycRM5yZH6a5N2Qc82hCsZ` became READY; Railway staging deployment `382c4318-f673-461d-b30e-9ee2d4e6b9b7` was selected, with health HTTP 200. Production commerce settings were not enabled.

The signed-in browser loaded Bikini 01 in the actual ALVA headless storefront at **R$129.90**, opened detail and created one Shopify-backed cart. Quantity **1 → 2 → 1** returned canonical totals **R$129.90 → R$259.80 → R$129.90**. Both subtotal and total were labeled estimated; checkout was disabled by the current implementation's estimate/review conflation. A bounded repair is being verified.

Removing the sole line produced `Não foi possível confirmar a alteração`; consulting the cart did not resolve its receipt, and the last confirmed one-item view remained visible with writes and checkout disabled. Redacted Railway HTTP logs corroborate creation and quantity writes HTTP 200, removal PUT **503** (404 ms), subsequent cart GET **200**. These statuses do not establish whether removal committed. Preserve this session and pending intent; do not create a replacement cart or submit payment to work around uncertainty. No headless checkout handoff/payment has passed. T31 recovery and T32/T33 remain open.

## Continuation — 2026-12-27

PR16 merged at `d26bb21abb7b98effca25e314d861838bf792138`. Its estimate/review fix and safe diagnostics were deployed to Railway staging (`ec414a17-a099-4f3f-8fe7-db3658893a11`, SUCCESS) and protected Vercel Preview (`dpl_3CKPzdBH8yQvS8iWVNwSftue4Mdb`, READY; stable protected alias assigned).

Reopening the preserved headless session showed one item and an explicit `Tentar alteração novamente` control after canonical readback. One retry of the existing absolute removal intent failed again. Privacy-safe Railway diagnostics identify **cart_remove, Shopify HTTP200, graphql_error, unknown code**. This narrows the failure to GraphQL rejection, not a provider schema snapshot or demonstrated committed removal. The unknown classification does not identify the precise validation error.

The official [Shopify removal reference](https://shopify.dev/docs/api/storefront/latest/mutations/cartLinesRemove) says to send either `lineIds` or `viewKeys`. A bounded follow-up removes the inactive argument entirely and uses only the current trusted CartLine ID. Hosted correction remains to be observed. Fixed-allowlist GraphQL validation categories were added for diagnosis without logging raw provider content.

The Appmax app's `Abrir app` exposed installment customization only. Visiting the official Appmax admin redirected to a signed-out login form. No credentials were entered and no message was sent. Automatic approval review rejected opening Chrome's password-manager control as an unintended credential source; this action was not bypassed. Provider transaction logs require owner-established Appmax sign-in or supplied redacted diagnostics. No further payment was submitted.

## Successful headless cart and checkout handoff — 2026-12-27

PR17 merged as `7f367bfd254eb7237aceb90b915f660caf367a10`. Railway staging deployment `26bb67d6-bbbd-4db7-8958-a115c556c420` reached SUCCESS. With that API and the unchanged web code in PR16's protected Preview, one explicit retry of the **same preserved removal intent** succeeded: the browser displayed **Sua sacola (0)** and **Sua sacola está vazia**, clearing the pending state. The existing cart was retained; no replacement cart was created. Re-adding Bikini 01 used POST `/cart/lines`, returned one unit/R$129.90, and displayed estimated totals with **Finalizar compra enabled**. Redacted Railway HTTP evidence corroborates removal PUT200, readback200, re-add POST200, and checkout POST200.

The ALVA handoff reached the configured `mhphcq-xc.myshopify.com` host but its first navigation met the existing storefront password gate. The operator used Shopify's existing visitor password from the signed-in first-party Preferences screen, transferring it via native clipboard without recording its value. No password/protection setting was changed and no password-saving action was requested. The store opened. Returning to ALVA's preserved bag and handing off again reached **Alva Checkout** with **one Bikini 01**, **R$129.90 BRL**, contact/delivery/shipping/payment sections, card and **Pix oferecido por Appmax**, and **Pagar agora**. The operator did not fill/submit another payment. This is actual headless cart/hosted-form evidence, not paid-order/stock-lifecycle acceptance.

Vercel PR17 Preview `dpl_BaK24XczdB2RvmG8GsTabmN6C17F` is READY; the stable protected alias was assigned to it after these observations, matching Railway's source revision. Earlier actual cart observations used identical web code from PR16 and API17. The visitor-password gate remains enabled. No release or successful card/Pix claim follows from the form rendering. Appmax admin authentication/provider diagnostics and the broader ambiguous-response recovery gaps remain open.
