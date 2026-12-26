# Configuration and compatibility baseline

This is the T01/T02 configuration seed consumed by T52. It records the Railway fixture API deployment and the initial Vercel project settings. Source and configuration changes require fresh evidence at the consuming gate. Secret values and buyer capabilities do not belong in this record.

## Current environment bindings

| Environment | Web origin / API origin | Commerce and credentials | Status |
| --- | --- | --- | --- |
| Local production preview | `http://127.0.0.1:3100` / `http://127.0.0.1:4100` | `fixture`; separate read/operations tokens generated in child-process environments by `scripts/local-runtime.mjs` | Implemented; API binds `::` and `PORT=4100`; no real payment or subscription operation |
| Local development | Same loopback origins | Same isolated fixture selection and ephemeral tokens | Implemented; contracts must build before consumers and remain current during development |
| Test | Injection uses `https://alva.test`; Playwright uses the local preview above | Explicit nonproduction fixture inputs; no real credentials | Implemented; not a provisioned public environment |
| Hosted preview | [Protected Bikini 01 Shopify Preview](https://alva-store-shopify-preview-pedro-leaos-projects.vercel.app) and Railway API `https://alva-api-staging.up.railway.app` | Vercel and Railway run reviewed source `45d37ab` in `shopify-preview` mode. Railway privately holds the Shopify token and the exact `bikini-01` / `ALVA-BIK-001` allowlist. Vercel holds the scoped service credentials. | Vercel deployment `dpl_HA4h9aszaNrUfsf8y3vR4xZGG7Kw` and Railway deployment `da8f6dac-7372-4f97-b653-911a0a471e8a` are ready. Anonymous Vercel access returns 302. The authenticated read-only catalog returns exactly Bikini 01 in BRL and the product route returns 200; cart and checkout writes remain disabled. The earlier fixture Vercel deployment still exists, but its API now uses Shopify Preview mode. |
| Production | No storefront deployment or public API URL assigned | Railway has the Shopify private-token variable. Other required API runtime configuration is incomplete. | Railway API is stopped. Production fixture startup is rejected and live adapter remains unavailable. |

`ALVA_DEPLOYMENT_ENV`, `ALVA_COMMERCE_MODE`, `ALVA_PUBLIC_ORIGIN`, `ALVA_API_URL`, `ALVA_SERVICE_READ_TOKEN`, `ALVA_SERVICE_OPERATIONS_TOKEN` and `PORT` are documented by `.env.example`. `ALVA_FIXTURE_SCENARIO` selects only a known nonproduction fixture scenario; absence selects normal data. The runner supplies local values without saving secrets. `ALVA_CART_COOKIE_KEY` and `ALVA_CART_REVIEW_KEY` are separate API-only 32-byte hex keys. Optional local overrides belong only in ignored files; real credentials have not been requested or stored.

Local secrets are ephemeral and injected by the runner. Hosted fixture secrets are stored in Railway service variables for `intelligent-surprise / staging / alva-api`. Vercel holds the two service credentials in its Preview environment. Shopify provider credentials and hosted cart keys belong only to Railway. Record the environment reference and native secret version or location before qualification.

### Railway staging draft

Railway CLI readback on 2026-12-16 confirmed the `alva-api` draft is staged, with source `leaopedro/alva-store` on `main` and the repository root as the build context.

| Setting | Staged value |
| --- | --- |
| Build command | `pnpm --filter '@alva/api...' build` |
| Start command | `pnpm --filter @alva/api start` |
| Healthcheck path | `/health` |
| Fixture mode | `ALVA_DEPLOYMENT_ENV=preview` and `ALVA_COMMERCE_MODE=fixture` |
| API-only placeholder origin | `ALVA_PUBLIC_ORIGIN=https://alva-staging.invalid`. Replace it with the exact Vercel staging origin before connecting the frontend. |
| Fixture secret references | `ALVA_SERVICE_READ_TOKEN`, `ALVA_SERVICE_OPERATIONS_TOKEN`, `ALVA_CART_COOKIE_KEY`, and `ALVA_CART_REVIEW_KEY` in the staging API service. |

### First Railway staging deployment

On 2026-12-16, Pedro approved applying the `staging/alva-api` patch. The Railway CLI verified the exact fixture settings and variable names before applying it. Railway reported deployment `5ea62dc9-2e5d-463a-97d2-bab5120875e0` **SUCCESS** for GitHub commit `69761866088dda8e866fbc9f2389bcc5dffdaff8`. Railpack installed the frozen workspace and built the API and shared contracts with pnpm 11.28.7. The runtime log reported an initial connection refusal during startup, then API startup and a successful `/health` check.

The staging API initially had no generated public domain or registered Railway SSH keys. At that time the production service had no deployments; this was superseded by the 2026-12-19 production-service observation below.

### Vercel project setup

On 2026-12-16, Pedro authorized creating [alva-store](https://vercel.com/pedro-leaos-projects/alva-store) in `pedro-leaos-projects` on Hobby while he handles the Pro upgrade. The authenticated Vercel API and CLI confirmed the following settings.

| Setting | Observed value |
| --- | --- |
| Framework and root | Next.js, `apps/web`, with workspace sources outside the root included |
| Node and install | `24.x` and `pnpm install --frozen-lockfile` |
| Build | `pnpm --filter '@alva/web...' build` |
| Access | Vercel Authentication with Standard Protection and Git Fork Protection enabled |
| Preview variables | `ENABLE_EXPERIMENTAL_COREPACK=1` and `ALVA_DEPLOYMENT_ENV=preview` |

The build passed locally from `apps/web` under Node 24.23.0 with the web app, shared contracts and workspace manifests matching GitHub `main` at `69761866088dda8e866fbc9f2389bcc5dffdaff8`. The Vercel build image and Preview runtime remain unverified. Commercial hosting requires an eligible plan. [Vercel fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines#commercial-usage)

### Vercel and Railway staging connection

On 2026-12-16, Pedro authorized connecting the existing project to GitHub and Railway staging. Created the Railway-generated HTTPS hostname `https://alva-api-staging.up.railway.app` for `staging/alva-api`. Railway reported the hostname active on the existing fixture deployment. Direct HTTPS checks returned 200 for `/health` and `/ready`. The catalog returned 401 without a credential and 200 with the read credential. The cart returned 401 with the read credential and 200 with the operations credential.

Vercel readback confirmed Preview-only `ALVA_API_URL` and sensitive `ALVA_SERVICE_READ_TOKEN` and `ALVA_SERVICE_OPERATIONS_TOKEN`. Railway still has the `https://alva-staging.invalid` origin placeholder. Set the exact protected Vercel origin in both environments before testing the deployed storefront facade. The Vercel project still reports zero deployments.

After Pedro completed the GitHub App access step, the Vercel CLI connected `leaopedro/alva-store`. Vercel readback confirmed the repository and `main` branch, disabled automatic Git deployments and GitHub commit statuses, and disabled pull-request and commit comments. Standard Protection is active and Vercel reports zero deployments.

### Protected fixture preview prerequisite (2026-12-23)

Vercel returned zero deployments and confirmed Vercel Authentication with Standard Protection. Its project-domain list shows `alvapraiadorosa.com` and `alva-store.vercel.app` verified, without a Preview Git branch. Neither has a verified storefront deployment. Railway staging returned HTTP 200 for `/health` and `/ready`. The [Vercel first-deployment rule](https://vercel.com/docs/deployments/environments#first-deployment) sends even an explicit Preview request to Production on a new project. A Production-target bootstrap therefore needs a distinct approval. The proposed bootstrap uses the fixture storefront at GitHub `main` `6976186`, skips promotion and domain assignment, keeps Standard Protection active, and supplies no commerce credentials, service credentials, or Railway origin. Vercel documents [`--prod --skip-domain` for a staged deployment](https://vercel.com/docs/deployments/promoting-a-deployment). Confirm the unpromoted state, access protection and absence of serving production domains before proceeding.

After that prerequisite, use the same `6976186` web and Railway API source pair for the first protected Preview. Use the existing Preview-only service credentials and Railway fixture API URL. Confirm the Preview's stable protected origin before binding `ALVA_PUBLIC_ORIGIN` to that exact value on the Preview and `staging/alva-api-staging` only. Verify unauthenticated access remains blocked. Then verify the authenticated catalog, a fixture cart and disabled checkout. Record the deployed source pair, origin, request status and side effects. The fixture baseline precedes the v2 rollout. It cannot prove a trusted buyer-IP path until a runtime consumer and the authorized test method exist.

### Protected fixture deployments (2026-12-23)

Pedro approved the two Vercel deployments. The CLI created a Production-target bootstrap from GitHub `main` `69761866088dda8e866fbc9f2389bcc5dffdaff8` with `--prod --skip-domain`. Production project variable listing was empty; the deployment supplied only a build-time Corepack setting. Vercel reports [bootstrap deployment](https://vercel.com/pedro-leaos-projects/alva-store/2DibB8zbVbzW3rsykyfJCpXYu6vF) READY with no aliases. Its generated hostname challenged anonymous traffic with HTTP 302. Both production domains returned HTTP 404, and the Vercel dashboard indicated there is no promoted Production deployment.

[Vercel Preview](https://vercel.com/pedro-leaos-projects/alva-store/G8ELKirEM1Zm8aeH17c5iuNL4mJq) is READY on the same source. Its deployment-scoped `ALVA_PUBLIC_ORIGIN` is `https://alva-store-git-alva-fixture-pedro-leaos-projects.vercel.app`. The generated branch alias was not assigned automatically for the local CLI branch. Assigned the Preview-only alias after an empty alias lookup. Both Preview hostnames challenged anonymous catalog requests with HTTP 302. The alias loaded the demonstration home and fixture products in Chrome with Pedro's Vercel session. The source tree stayed at GitHub's verified SHA; the temporary branch was local.

Railway staging received the exact same `ALVA_PUBLIC_ORIGIN`. Its deployment `ddae983b-d774-4ff7-be47-e31aa7959d02` reports SUCCESS at `6976186`, and `/health` and `/ready` returned HTTP 200 after the update. The fixture preview uses the existing Preview-only service credential references. No production origin, secret or service was changed. Hosted cart mutation, trusted buyer-IP provenance and Shopify/checkout behavior remain separate proof.

### Shopify read-only catalog preview configuration

D19 scopes the basic read-only check to Bikini 01. Both services opt in with `ALVA_DEPLOYMENT_ENV=preview`, `ALVA_COMMERCE_MODE=shopify-preview` and the same exact protected Vercel `ALVA_PUBLIC_ORIGIN`. Vercel requires its direct Preview ingress and platform environment metadata. Railway must supply `RAILWAY_ENVIRONMENT_NAME=staging` and `RAILWAY_SERVICE_NAME=alva-api-staging`; these are platform variables, not operator-set configuration. The API also checks that each read carries its configured exact public origin. Retain the two deployment-specific service secrets. No new frontend secrets or public environment variables are required. A caller with missing platform metadata or an API with the wrong mode yields an unavailable catalog response.

On Railway staging only, set `ALVA_SHOPIFY_STORE_DOMAIN=mhphcq-xc.myshopify.com`, `ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE=bikini-01`, `ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU=ALVA-BIK-001` and `ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY=beachwear`. The existing `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` stays on Railway. The preview reads the approved sample with the Brazil market context, validates its identity and suppresses unqualified remote images. Cart, checkout and newsletter remain unavailable. Production refuses this mode.

### Railway production API remains blocked (2026-12-19)

Environment-specific CLI inspection initially found `alva-api` in `staging` and `alva-store` in `production`. The production service's Railway build/start manifest runs `@alva/api` from `leaopedro/alva-store` on `main`; it is not the Vercel web application. Because Railway requires project-wide unique service names, the services were renamed without deploying: staging is now `alva-api-staging`, and production is now `alva-api`. The existing staging hostname `alva-api-staging.up.railway.app` remained unchanged. Pedro reports placing the same Shopify private token in both environments. Railway variable-name inspection confirmed `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` is present on both API services; values were not read or printed. Staging deployment `e156f7a9-1d94-4edb-b9ba-1e0ba26034ee` remains **SUCCESS** on commit `69761866088dda8e866fbc9f2389bcc5dffdaff8`, and direct `/health` and `/ready` requests returned HTTP 200 after the rename.

The production `alva-api` deployment `b4a783b8-9726-4fad-b06e-d3855e546639` remains **CRASHED / stopped**. Redacted startup logs show `Invalid API environment configuration`; the service lacks its required ALVA runtime configuration. Production cannot safely be repaired by switching to fixture mode: [API configuration](../apps/api/src/config.ts) requires live mode in production, while [adapter selection](../apps/api/src/commerce/select-adapter.ts) explicitly rejects live commerce until qualified. Do not deploy or add fixture credentials to this environment. Keep production stopped until integrated T31 and its live prerequisites authorize and support a production API. The name changes did not trigger deployment. No Shopify request was made. This record supersedes earlier assumptions that production `alva-store` was a web service or that no production deployment had yet been attempted.

## Contract and runtime pair

- Wire: `/internal/v1`, shared `@alva/contracts`; Node 24.23.x locally, pnpm 11.28.7 and exact dependencies in the workspace lockfile. Actual managed host versions remain unobserved.
- Local supported pair: web and API from the **same tested revision**, with matching contracts and lockfile. The accepted revision is bound by the independent phase result in `docs/execution-state.md`. The hosted fixture pair now runs `6976186` on Vercel Preview and Railway staging. Authenticated read and availability evidence is recorded above. Hosted cart writes remain to be exercised.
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
