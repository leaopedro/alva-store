# Configuration and compatibility baseline

This is the T01/T02 configuration seed consumed by T52, not a deployed release manifest. Delivery is local; no host projects, commerce store, checkout domain or ERP connection is provisioned or qualified here. Source/configuration changes require fresh evidence at the consuming gate. Secret values and buyer capabilities do not belong in this record.

## Current environment bindings

| Environment | Web origin / API origin | Commerce and credentials | Status |
| --- | --- | --- | --- |
| Local production preview | `http://127.0.0.1:3100` / `http://127.0.0.1:4100` | `fixture`; separate read/operations tokens generated in child-process environments by `scripts/local-runtime.mjs` | Implemented; API binds `::` and `PORT=4100`; no real payment or subscription operation |
| Local development | Same loopback origins | Same isolated fixture selection and ephemeral tokens | Implemented; contracts must build before consumers and remain current during development |
| Test | Injection uses `https://alva.test`; Playwright uses the local preview above | Explicit nonproduction fixture inputs; no real credentials | Implemented; not a provisioned public environment |
| Hosted preview | Unprovisioned; no API URL or ALVA origin assigned | No credentials installed; production-store access prohibited | Blocked on separately authorized host/account setup |
| Production | Unprovisioned; no domain or API URL assigned | No service/provider credentials or cookie/review keys installed | Blocked on O04/O10/O11 and live phase evidence; fixture startup is rejected and live adapter remains unavailable |

`ALVA_DEPLOYMENT_ENV`, `ALVA_COMMERCE_MODE`, `ALVA_PUBLIC_ORIGIN`, `ALVA_API_URL`, `ALVA_SERVICE_READ_TOKEN`, `ALVA_SERVICE_OPERATIONS_TOKEN` and `PORT` are documented by `.env.example`. `ALVA_FIXTURE_SCENARIO` selects only a known nonproduction fixture scenario; absence selects normal data. The runner supplies local values without saving secrets. `ALVA_CART_COOKIE_KEY` and `ALVA_CART_REVIEW_KEY` are separate API-only 32-byte hex keys. Optional local overrides belong only in ignored files; real credentials have not been requested or stored.

Current secret references are **ephemeral process memory only**, with no persistent version and no recovery after runner shutdown. On a later authorized deployment, service read/operations references belong separately to Vercel server environment settings and Railway service environment settings. The local launcher passes fixture cookie and review keys only to the API child. Provider credentials and hosted cart keys belong only to Railway. No hosted values have been provisioned. Each provisioned environment must record its actual project/service reference and native secret version/location before qualification. Proposed storage locations do not assert account access or configured secrets.

## Contract and runtime pair

- Wire: `/internal/v1`, shared `@alva/contracts`; Node 24.23.x locally, pnpm 11.28.7 and exact dependencies in the workspace lockfile. Actual managed host versions remain unobserved.
- Local supported pair: web and API from the **same tested revision**, with the matching contracts and lockfile. The accepted revision is bound by the independent phase result in `docs/execution-state.md`; no hosted deployment IDs exist.
- Responses accept and strip additive unknown fields while validating every known required field and enum. Mutation request schemas reject unknown fields. An incompatible semantic change or new required input needs a new wire version and an explicit migration.
- No earlier web/API combination is designated as rollback eligible. In particular, the historical strict-response baseline must not be assumed compatible with a later additive response. Local proof does not qualify independently deployed hosts.
- Local fixture format `alva-fixture-cart-v1` uses JWE `dir` / `A256GCM` (jose 6.3.1) with a 24-hour expiry and environment/public-origin audience. Snapshot review signatures use a distinct HMAC-SHA256 key and up to five minutes of validity. Fixture carts are process-memory records, so restarting the runner invalidates the prior session. There are no hosted key versions or qualified provider formats. T31/T52 must bind those before they become release dependencies.

## Promotion rejection and restoration procedure

1. Record exact web/API source revisions, wire version and dependency/runtime versions for the proposed pair. Keep the last accepted pair and the restored pair explicit; missing identity or an untested combination blocks promotion.
2. Run the documented lint, type, contract, boundary, build and two-service browser controls against that pair. Include old supported client's response decoding when an additive API change is proposed. Do not promote on compilation alone or declare an unsupported predecessor eligible.
3. Deploy a compatible API before its web consumer only after host deployment is separately authorized. Keep supported older contracts and credential/key versions until every eligible rollback and existing purchase no longer depends on them. Reject incompatible version/secret bindings before changing the web deployment.
4. Local restoration uses the accepted source/lockfile pair, a frozen install, builds and a new isolated runner with newly generated ephemeral tokens. It restores software, never historical orders or inventory. No durable business data exists locally.
5. Hosted restoration, native ingress rules, secret rotation, old-deployment coverage and hosted existing-purchase recovery are unproved and remain T30/T31/T52 requirements. A code rollback or environment flag does not establish the independent incident stop. No production-capable rollback is approved by this seed.

T52 must replace unprovisioned entries with the actual redacted release package, native configuration/mapping references, operator and substitute, qualified pairs and observed restoration procedure. O11's proposed broad unsafe-method pause remains unanswered; no spend, account change, public release or transaction is authorized by this document.
