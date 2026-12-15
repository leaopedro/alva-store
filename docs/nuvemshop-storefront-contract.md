# Nuvemshop Storefront API contract baseline — superseded

**Status (2026-12-15): historical candidate research only.** Pedro selected Shopify (D16). This note and the pure wire module are not the active T31 baseline and establish no Shopify account capability or parity. The code remains unwired. Do not extend this contract unless the owner reopens provider selection.

Status before provider selection: public-documentation baseline only, refreshed 2026-12-14. Owner supplied the admin reference `https://alva75.lojavirtualnuvem.com.br/admin/dashboard`; it was never account-verified and did not establish a branded checkout domain, plan eligibility, Storefront enablement, an enabled provider adapter or catalog/cart parity.

## Selected stable API version

Use the documented stable `2026-11` Storefront API for catalog, search, categories, carts and hosted checkout. Customer accounts and payment options remain under `unstable`; they are outside this adapter baseline. The Storefront API supports tokenless public access or a server-held Storefront token; any token stays server-side. [Getting started](https://nuvemshop.dev/en-US/storefront-api/getting-started), [authentication](https://nuvemshop.dev/en-US/storefront-api/authentication)

## Catalog and search

- Product browse is `GET /2026-11/stores/{store_id}/products`; product lookup is `GET /2026-11/stores/{store_id}/products/{id_or_handle}`. Requests select fields explicitly. List responses have `data` and pagination (`page`, `per_page`, `total`, `total_pages`). Products include localized name, HTML description, handle, variants, images, categories, attributes and tags when requested. [Products](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/products)
- A lookup by ID or handle may return an unlisted product. Request `published` and `visibility` and reject products unless `published` is true and visibility is `visible` before serving a public detail page.
- Variant IDs and product IDs are integers from the provider; preserve them as opaque string identifiers in ALVA contracts. Variant prices and stock-related values may be null. Product price fields are decimal strings without a currency code, so confirm the Store's currency before mapping any price into ALVA's BRL contract. Promotional price takes precedence over regular price when present, and stock is unlimited when stock management is disabled or stock is null.
- Images use absolute HTTPS `src` values. Apply the existing configured-host allowlist before presentation. Descriptions are HTML at source; the adapter must convert them to safe plain text or use an approved sanitizer before mapping into ALVA's text-only product contract. Never render provider HTML directly.
- Search/filter is `GET /2026-11/stores/{store_id}/search/products`, with `q`, `category_id`, facet filters, price bounds, sort, page and page size. Search returns only published products and reports `total` in pagination. Provider text matching covers names, tags and SKUs; the docs do not promise description matching or accent-folding. Queries over 100 characters are rejected. [Product search](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/product-search)
- Provider sorts include merchant-defined `user` order, numeric price ascending and descending. `destaques`→`user` is only a candidate; merchant ordering must be checked against ALVA's approved catalog before wiring this builder into the live adapter. Mapping ALVA's category taxonomy to provider category IDs is account/catalog-specific. Do not invent category IDs or silently broaden a category query when the mapping is missing.
- Compatibility gaps to resolve with real representative catalog data: `Biquini`/`Biquíni`, description search, editorial `destaques` parity, category membership, total/pagination behavior, SKU availability and safe HTML-to-text normalization. Any local server-side search supplementation requires the actual catalog-size/volume input and a reviewed bounded design.

## Cart and hosted checkout

- Cart operations are rooted at `/2026-11/stores/{store_id}/carts`; create, get, add/set line quantity, update quantity, remove, coupon and checkout have distinct fixed routes. Cart operations return `{ cart: ... }`; checkout returns `{ checkout_url: ... }`. Ignore unknown response fields so additive provider changes do not break parsing. [Carts](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/carts)
- The cart ID and line-item IDs are opaque. The cart ID is a bearer capability: never log it or place it in a shared URL. ALVA must keep it behind its authenticated, host-only, encrypted cookie boundary.
- Cart amounts are decimal strings with two fractional digits and a currency code in the cart. Render provider-canonical cart amounts rather than recomputing promotions. The ALVA money mapper must reject unsupported currencies and parse decimal amounts without floating-point arithmetic. Checkout totals can still change, including for payment-method discounts or buyer-dependent coupons.
- **Known contract mismatch:** ALVA's current `CartViewSchema` has no coupon/discount fields and requires each line total to equal unit price × quantity and the subtotal to equal the sum of line totals. Nuvemshop cart-level and line-level promotions can violate those invariants; `type: other` discount amounts can also be negative. The pure contract layer exposes a fail-closed adjustment check. Do not drop or fold discounts into unit prices; keep discounted/coupon carts unrepresentable until the ALVA contract is explicitly reconciled. A shipping amount returned after hosted checkout also is not part of the current ALVA bag view; don't label subtotal as the final payable total.
- An add-line request sets the absolute quantity for the product/variant, creating the line when absent. Provider writes accept quantities 1–99,999, while ALVA's current request contract is narrower; keep ALVA validation bounds and never widen them from the provider limit. Repeating the same write is safe; create-cart POST is not idempotent and a duplicate can create an additional empty cart. Serialize writes per cart and preserve the intended absolute quantity when retrying.
- For `429 cart_conflict`, wait the documented `Retry-After` and repeat the same absolute write. For timeout or 5xx, the write may have succeeded; reads do not settle ambiguity. Preserve explicit recovery and do not announce success until the canonical result is known. A `409 cart_locked` can mean payment is in progress; a replacement cart does not cancel that payment, so do not silently recreate or imply the pending purchase is canceled.
- Line items may be provider-created gifts or kits. Follow `instructions.can_remove` and `instructions.can_update_quantity`. Treat unknown availability values as unavailable, retain server-canonical line and cart amounts, and refresh the cart after hosted checkout returns.
- **Known permission mismatch:** `CartViewSchema` has one `editable` flag. It cannot preserve a provider line that permits only removal or only quantity changes. Preserve both instructions at the wire boundary and resolve this representation before exposing such a line through the live adapter.
- Checkout redirects to the returned HTTPS URL without constructing or modifying it. Validate the exact host against an account-qualified allowlist before redirect. The Storefront docs recommend a checkout subdomain of the storefront domain and configuring it as the store's main domain so storefront cookies reach hosted checkout. The owner supplied a store admin URL on the platform subdomain; this is not proof of a branded checkout domain, which remains an owner input.
- The provider documents forwarding attribution cookies when starting checkout. ALVA has not approved marketing tracking; do not forward tracking or analytics cookies unless that scope is separately approved. Review any required functional attribution cookie and purpose before adding it.
- Ignore unknown response fields, discount types and availability states safely. Handle unknown provider error codes by HTTP status and documented retry semantics rather than assuming a closed list of codes.

## Work permitted before O04 is resolved

Use synthetic wire examples to define schemas, field selection, decimal-money parsing, opaque ID handling, pagination cursors and fail-closed category/currency/host behavior. Keep provider transport disabled and do not add credentials, endpoint configuration, live requests or a default category mapping. Synthetic results must be labeled contract tests/fixtures, never provider parity.

The pure contract layer is in [`apps/api/src/commerce/nuvemshop-wire.ts`](../apps/api/src/commerce/nuvemshop-wire.ts). It defines selected-field product/search/cart/checkout wire schemas, strict BRL minor-unit conversion, safe availability fallback, opaque-ID conversion and a search-parameter builder that requests `matched_variant_id`, requires real category IDs and rejects queries beyond the provider's documented length. It includes a fail-closed guard for unsupported cart discounts, ALVA line/unit limits and inconsistent quantity/subtotal arithmetic, plus a visibility predicate for direct product lookup. A future cart mapper still needs `CartViewSchema` validation. The current ALVA view does not represent shipping or final payable total.

`mapNuvemshopVariants` projects the parsed variants of a published, visible product into ALVA's shared variant schema. It pairs attribute names and values by position, retains the provider SKU and opaque variant ID, and derives availability from the documented stock fields. A single optionless variant gets the storefront label “Único”. Duplicate IDs or selections, inconsistent product IDs, missing SKUs and missing, zero, or unsupported prices fail the projection. Managed stock with a missing quantity also fails closed. For the synthetic product below and a caller-supplied `BRL` currency, the documented price `129.90` corresponds to 12,990 minor units. The mapper uses the promotional price when present and never substitutes a currency.

`mapNuvemshopSearchPage` reads the response to the fixed 30-result search request. It preserves match order, opaque product and matched-variant IDs, and the reported total. It returns the next provider page only when the pagination metadata supports one. It rejects a response for a different page or page size, inconsistent totals or item counts, and duplicate product IDs within the page. An empty result can report zero or one page, with no continuation in either case. The mapper does not produce an ALVA cursor or hydrate products. Account qualification still needs to establish provider behavior for empty results, catalog changes between pages, deduplication across pages and totals after any product filtering or hydration failures.

Category mapping, variant-specific imagery, HTML-to-text conversion, SKU uniqueness, search parity and provider cart behavior remain open. Use representative O07 products to establish option alignment, SKU norms, Store currency and price/stock behavior before adapter wiring. No tests or live calls ran for these contract increments.

### Synthetic wire examples

These hand-authored examples illustrate documented shapes only. They do not come from an ALVA store or provider response.

Product with size variants and a decimal-string price:

```json
{
  "id": 123456,
  "name": "Synthetic linen top",
  "handle": "synthetic-linen-top",
  "description": "<p>Illustrative description only.</p>",
  "attributes": ["Size"],
  "tags": "synthetic,linen",
  "published": true,
  "visibility": "visible",
  "variants": [
    {
      "id": 987001,
      "product_id": 123456,
      "position": 1,
      "values": ["P"],
      "sku": "SYN-TOP-P",
      "price": "129.90",
      "promotional_price": null,
      "stock": 4,
      "stock_management": true,
      "image_id": null
    }
  ],
  "images": [
    {
      "id": 456001,
      "src": "https://images.example.invalid/synthetic-top.webp",
      "alt": "Synthetic linen top",
      "height": 1200,
      "width": 900
    }
  ],
  "categories": []
}
```

Final page of a synthetic 31-match search. The mapper preserves the reported total of 31 and returns no next page.

```json
{
  "data": [{ "id": 123456, "name": "Synthetic linen top", "handle": "synthetic-linen-top", "matched_variant_id": 987001 }],
  "pagination": { "page": 2, "per_page": 30, "total": 31, "total_pages": 2 },
  "sort_by": "price-ascending",
  "facets": []
}
```

Canonical cart response with string amounts and an opaque cart ID:

```json
{
  "cart": {
    "id": "cart_SYNTHETIC_OPAQUE_EXAMPLE",
    "currency": "BRL",
    "total_quantity": 1,
    "line_items": [{
      "id": "line_SYNTHETIC_OPAQUE_EXAMPLE",
      "product_id": 123456,
      "variant_id": 987001,
      "name": "Synthetic linen top",
      "variant_options": [{ "value": "P" }],
      "sku": "SYN-TOP-P",
      "image": null,
      "quantity": 1,
      "is_gift": false,
      "instructions": { "can_remove": true, "can_update_quantity": true },
      "cost": {
        "unit_price": "129.90",
        "compare_at_unit_price": null,
        "subtotal": "129.90",
        "discount": "0.00",
        "total": "129.90"
      },
      "discounts": [],
      "availability": { "status": "available", "available_quantity": 4 }
    }],
    "coupons": [],
    "discounts": [],
    "cost": { "subtotal": "129.90", "discount": "0.00", "shipping": null, "total": "129.90" }
  }
}
```

The `BRL` value, image host, IDs, product details and amounts above are placeholders. Currency, category/variant mapping and allowed image hosts must be verified against the eventual store before any live adapter maps them into ALVA contracts.

## Source references

- [Storefront API getting started](https://nuvemshop.dev/en-US/storefront-api/getting-started)
- [Products, stable 2026-11](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/products)
- [Product search, stable 2026-11](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/product-search)
- [Categories, stable 2026-11](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/categories)
- [Carts and hosted checkout, stable 2026-11](https://nuvemshop.dev/en-US/storefront-api/resources/2026-11/carts)
- [Storefront API authentication](https://nuvemshop.dev/en-US/storefront-api/authentication)
