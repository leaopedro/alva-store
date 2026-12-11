# T00 — local toolchain qualification

Observed 2026-12-10 on macOS arm64; local runtime refreshed 2026-12-11. This is a bounded local qualification report, not phase acceptance or hosting/account proof. D10's Next.js/Vercel plus Fastify/Railway direction is preserved. PR not consulted.

The historical socket/browser restrictions below cleared in the resumed session. The installed Node 24.23.0 ran the repository's two-service production preview and Chromium 160.0.8195.19. `pnpm verify` completed lint, type checks, 11 Vitest cases, boundary assertions, production builds and one browser flow. `/health` and `/ready` returned 200 over loopback IPv4 and IPv6; runner SIGTERM exited 0 and both ports closed. Independent review identified foundation repairs before acceptance; the execution state owns their disposition and the phase gate. These local observations do not establish hosting eligibility, deployed versions, latency or cost.

## Qualified baseline for T01

| Component | Exact baseline | Qualification |
| --- | --- | --- |
| Node.js | 24.23.0 locally; `24.x` hosting line | LTS release; exact executable ran local build/checks. Vercel chooses managed minor/patch releases, so record actual deployed versions separately. |
| pnpm | 11.28.7 | Existing stable executable; successful deterministic scratch installation; Node 24 is supported. No need to change package-manager major for this foundation. |
| Next.js | 16.5.1 | Stable npm release; App Router production webpack build passed with Node 24.23.0 and TypeScript 6.0.3. |
| React / React DOM | 19.3.1 / 19.3.1 | Stable matching versions; satisfy Next's peer range; SSR build passed. |
| TypeScript | 6.0.3 | Stable supported compiler; current typescript-eslint supports `<6.1.0`, so latest TypeScript 7.0.2 was not selected. |
| Fastify | 5.12.8 | Current stable v5 release; v6 is prerelease. Injection/close with Zod boundary passed. |
| Zod | 4.6.7 | Current stable release; runtime parsing used in injection check. Shared wire package should own these schemas. |
| jose | 6.3.1 | Standard `dir` / `A256GCM` JWE encrypt/decrypt and tamper rejection passed on Node 24.23.0. This is library compatibility, not completed cart-cookie security. |
| Vitest | 5.1.2 | Engine accepts Node 24; 2/2 scratch compatibility tests passed. |
| Playwright Test | 1.66.0 | Stable package installed. Bundled browser execution not yet proved; see browser gap below. |
| ESLint | 10.16.0 | Maintained major; check passed with typescript-eslint and direct Next plugin. |
| typescript-eslint | 8.74.0 | Installed supported stable parser/plugin; peers accept ESLint 10 and TS 6.0.3. |
| Next ESLint plugin | 16.5.1 | Direct `@next/eslint-plugin-next` recommended/core-web-vitals rules passed. |
| tsx | 4.23.15 | Installed stable helper; root controls still need their own runtime checks. |
| Type definitions | `@types/node` 24.10.1, `@types/react` 19.3.3, `@types/react-dom` 19.3.0 | Installed with the baseline; Next compilation passed. Match Node 24 major. |

Use exact package pins and a frozen workspace lockfile in T01. These are installed compatible versions, not a claim that every selected package is the latest available patch. `pnpm peers check` on the final scratch set returned **No peer dependency issues found**.

`eslint-config-next@16.5.1` was investigated but not recommended for this baseline: its transitive import/react/a11y plugin peer declarations exclude ESLint 10. Downgrading to ESLint 9.39.5 removed peer conflicts, but the registry marked that version deprecated. The qualified configuration uses maintained ESLint 10 plus direct Next rules and typescript-eslint; T01 can add separately qualified accessibility/React checks as needed. Do not claim the direct Next plugin supplies all those other rule sets.

## Actual local experiments

All experiment sources and dependencies are confined to `/private/tmp/alva-t00`; no application, root manifest or lockfile was changed by this worker. Scratch artifacts are disposable and are not repository acceptance controls. Integrated checks must run through T01's documented commands at T03.

| Command / observation | Result |
| --- | --- |
| Initial `node --version`, `pnpm --version`, runtime inventory | Default Node 22.14.0, pnpm 11.28.7; existing Node 24.18.1 also ran. The default was not adopted as production. |
| Node fetch of npm registry | Failed `ENOTFOUND`; this did not establish package-manager access failure. |
| `pnpm install --store-dir /private/tmp/alva-t00/store --fetch-retries 0 --fetch-timeout 10000 --ignore-scripts` | Passed; dependencies downloaded and linked. First compatible app/test set installed in 8.1s. Final lint set installed in 3.4s. Scratch lockfile generated. |
| `node@24.23.0` package lifecycle attempt | Its nested npm binary installation stalled; canceled with no claimed success. No shell/network permission workaround used. |
| Direct `node-bin-darwin-arm64@24.23.0` installation through pnpm with scripts disabled | Passed; `/private/tmp/alva-t00/node_modules/node-bin-darwin-arm64/bin/node --version` returned `v24.23.0`. This is a local scratch runtime, not a portable project dependency. |
| `NEXT_TELEMETRY_DISABLED=1 <Node24> node_modules/next/dist/bin/next build --webpack` | PASS: compiled in 1769ms, TypeScript passed, static `/` and `/_not-found` built. Next amended only the scratch tsconfig with its suggested fields. No external font/provider fetch used. |
| `<Node24> node_modules/vitest/vitest.mjs run qualification.test.ts` | PASS: 1 file, 2 tests, exit 0; Fastify health injection with Zod plus close; confidential JWE roundtrip and tamper rejection. No provider calls. |
| `<Node24> node_modules/eslint/bin/eslint.js app qualification.test.ts eslint.config.mjs` | PASS: exit 0 with direct Next and TypeScript rules. |
| `pnpm peers check` | PASS: no peer dependency issues found in final set. |
| `NEXT_TELEMETRY_DISABLED=1 <Node24> node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3107` | BLOCKED: sandbox `listen EPERM` at 127.0.0.1:3107, exit 1. No running production preview or inspected browser page is claimed. |
| `<Node24> /private/tmp/alva-t00/listen-check.mjs` using Fastify host `::`, port 0 | BLOCKED: sandbox `listen EPERM` on `::`, exit 1. Injection/close does not replace network/PORT/shutdown evidence. |

`<Node24>` above is the exact scratch executable path given in the preceding row. The test JWE contained only a nonsensitive qualification context; keys were ephemeral and no capabilities or secret values were printed.

## Hosting/browser boundary and remaining proof

Vercel documents Node 24.x as an available/default runtime and supports major selection rather than exact patch pinning. Use Node runtime handlers, not an edge compatibility layer. Railpack resolves Node from explicit configuration/engines; Railway's Fastify guide requires binding host `::` and the supplied platform `PORT`. These documentation observations establish a credible target, not a successful ALVA deployment. Qualify actual engine, health/readiness, bounded SIGTERM drain and both-service start through the integrated controls.

Next documents Chrome/Edge 111+, Firefox 111+ and Safari 16.4+ as framework minima. These are not ALVA's approved supported-browser policy; O11 remains unanswered. Playwright 1.66.0's installed `browsers.json` names Chromium revision 1259 (160.0.8195.19), Firefox 1586 (162.0), WebKit 2405 (27.2, with a mac14 override), and ffmpeg 1013. The machine's existing browser cache contains Chromium/headless revision 1243 and ffmpeg 1011, so it does not prove the selected bundled engines are available. Install the matching engines in an authorized project/tmp cache, or qualify the explicitly documented Chrome channel separately; do not silently equate versions. No browser launch/test or visual inspection was performed by T00.

Region selection remains **unselected**. No Vercel–Railway or provider latency was measured; there is no authorized ALVA hosting/provider test environment. Candidate plan eligibility, complete cost, production browser/traffic envelope and ingress/rollback control coverage remain T30/O04/O10/O11/T51/T52 consuming-gate proof. Missing account access does not invalidate local fixture implementation, and scratch success does not satisfy a live gate. T03 still requires actual two-service preview plus independent code review and verify-work.

## Sources refreshed

- [Node 24.23.0 LTS release](https://nodejs.org/en/blog/release/v24.23.0) and [release status](https://nodejs.org/en/about/previous-releases).
- [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions): managed major/patch behavior.
- [Railpack Node configuration](https://railpack.com/languages/node) and [Railway Fastify guide](https://railway.com/guides/fastify): engine selection and `::` binding. The guide's old Node 18 Docker example is not the selected runtime.
- [Next installation/system and browser requirements](https://nextjs.org/docs/app/getting-started/installation); [Next stable registry metadata](https://registry.npmjs.org/next/latest), [React stable metadata](https://registry.npmjs.org/react/latest), [TypeScript stable metadata](https://registry.npmjs.org/typescript/latest).
- [Fastify stable releases](https://github.com/fastify/fastify/releases), [Zod stable package](https://www.npmjs.com/package/zod), [jose maintained repository](https://github.com/panva/jose).
- [typescript-eslint supported dependencies](https://typescript-eslint.io/users/dependency-versions/): the compiler ceiling explains the deliberate TS 6 choice.
- [Vitest registry engine/peer metadata](https://registry.npmjs.org/vitest/latest), [Playwright registry metadata](https://registry.npmjs.org/@playwright/test/latest), [Playwright installation](https://playwright.dev/docs/intro), [pnpm compatibility](https://pnpm.io/installation).

Installed package manifests/lockfile under the scratch directory supply exact successful resolution evidence where registry web access was unavailable. This report is author evidence; no phase PASS or independent verification is asserted.
