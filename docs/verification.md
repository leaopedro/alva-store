# Project verification

Read `AGENTS.md`, `docs/implementation-plan.md` and this guide before selecting checks. The plan is the phase acceptance map; the functional specification owns customer behavior; `docs/architecture.md` owns technical boundaries. Fixture checks prove fixture behavior only. T03/T13/T23/T33/T43/T53 each require independent code review followed by the current `verify-work` skill; do not treat test output or author attestation as a PASS.

The maintained [configuration and compatibility baseline](configuration.md) records local bindings, secret locations, supported pairs and promotion/restoration boundaries. Hosted entries remain explicitly unprovisioned.

## Runtime

Use Node 24.23.x and pnpm 11.28.7 from the repository root. `corepack` may select the pinned pnpm. Copy `.env.example` to an untracked local file only when needed; set distinct random read and operations service tokens, local fixture mode, deployment environment `local`, web origin `http://127.0.0.1:3100`, and API URL `http://127.0.0.1:4100`. Do not place actual values in logs, chat, screenshots, or commits. Local runtime creates ephemeral child-only tokens automatically.

`pnpm dev` builds contracts before starting consumers, watches their compilation and restarts the API when compiled contracts change. It starts Next and Fastify in fixture mode; `pnpm preview` starts the production builds. Both bind local sockets and therefore require an execution environment that permits loopback. Stop with Ctrl-C/SIGTERM; the runner signals its service/compiler children with a bounded drain. Fixture mode does not implement payments, subscriptions, cart, or newsletter effects. `ALVA_DEPLOYMENT_ENV=production` with fixture mode fails closed. Live mode is unavailable until qualified and explicitly implemented at T31.

## Checks

Run `pnpm install --frozen-lockfile`, then `pnpm verify` from root. This invokes ESLint, workspace type checks, Vitest tests, boundary assertions, production builds, and Playwright on the two-service production preview. Tests use Fastify injection and do not write provider data. Playwright starts local servers and uses the matching browser engine; it is blocked when sockets or that browser revision are unavailable. Browser errors or unrun tests are not passes.

The foundation browser control refreshes preparation screenshots at `.local-evidence/foundation/390.png` and `1440.png`. This ignored location survives Playwright's clearing of `test-results`; bind it to the run's source identity and inspect it before using visual evidence. It contains no buyer data or provider capabilities.

T01/T02 coverage links: `apps/api/test/fixtures.test.ts` checks illustrative data/search/normalization/error fixtures; `apps/api/test/modes.test.ts` checks mode isolation, disabled effects, auth scopes and rate-limit responses; `apps/web/test/request-body.test.ts` checks malformed and oversized mutation bodies at the Vercel facade boundary; `apps/web/e2e/foundation.spec.ts` checks the preparation page over the actual runtime, health/readiness, blocked checkout/newsletter, private responses and absence of browser requests to external origins. This is foundation coverage, not storefront acceptance. `scripts/check-boundaries.mjs` checks source ingress/import invariants. Run focused controls with `pnpm exec vitest run apps/api/test/fixtures.test.ts apps/api/test/modes.test.ts apps/web/test/request-body.test.ts`, and inspect web screenshots at relevant widths when visual tasks begin. T03 additionally exercises both services in the documented local production preview, fixture isolation and readiness/health. Observe runner SIGTERM exit and closed ports for graceful shutdown.

No check here authorizes external provider access, charges, refunds, deployment or publication. Record exact commands, runtime and outcomes in the execution handoff. Do not claim a browser check from `inject`, a build, or a screenshot of a static reference.

`apps/api/test/compatibility.test.ts` covers additive response fields at every nested object, invalid required/state fields and strict mutation allowlists. For the local development lifecycle, start without `packages/contracts/dist`, observe both apps becoming ready, make and restore a temporary contract change and observe the running API update, then signal the runner and confirm both ports close. Preserve source bytes when probing; never use a real credential or provider operation.
