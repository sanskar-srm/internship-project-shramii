# Verification and remaining prerequisites

## Follow-up: explicit demo checkout

Local DEMO_PAYMENTS=true enables simulated payments with a dedicated SQLite receipt; examples default to false. Payment and confirmation pages collect no financial details. Backend tests verify disabled mode, role/ownership denial, declined payment leaving CREATED, repeatable receipts, and the full demo PAID -> ASSIGNED -> DELIVERED chain. Both TypeScript checks pass. Real provider test checkout remains unverified and is not replaced as a submission requirement by this simulation.

## Follow-up: ws 8.x startup fix

The installed ws 8.23.1 ESM default export does not expose the legacy Server constructor. The application now imports the named WebSocketServer export. After this fix, `npm start` reached `Shramii API listening on port 3000` and `npm run typecheck` passed. Rerunning `npm test` produced 10 passing in-process tests and eight failing TCP tests in this restricted environment. Earlier results below describe the initial build environment.

Date: 2 December 2026. Environment: Windows PowerShell; Node 22.17.0; npm 10.9.2; Python 3.14.4.

## Passed

`npm --prefix server run test:inprocess`: 10 tests passed, zero failures/cancellations/skips. They run real password/JWT helpers, SQLite constraints, Express middleware/routes and the WebSocket authentication/location message handlers. The payment dependency is an injected **test adapter**. The socket handler uses an EventEmitter double; no TCP or Android claim is implied.

`npm --prefix server run seed`: succeeded with generated local passwords. `npm run setup` generated ignored server/mobile `.env` files. Secrets and credentials are excluded from the PDF and source listings.

`cd server; npm run measure`: executed the production movement filter on the reproducible synthetic trace. Raw result: `docs/measurement.json`.

## Blocked or failing

| Command/action                                                     | Exact observed limitation                                                                              | Follow-up                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `npm view express version --fetch-retries=0 --fetch-timeout=10000` | `getaddrinfo ENOTFOUND registry.npmjs.org`                                                             | Install both packages when registry access works; generate real lockfiles              |
| `npm --prefix server test`                                         | Eight transport tests failed at local fetch; reproduction: `connect EACCES 127.0.0.1:<ephemeral port>` | Rerun on a host permitting local TCP                                                   |
| Server `tsc --noEmit`                                              | Missing `@types/ws`, followed by implicit handler parameter diagnostics                                | Install declared server devDependencies and rerun; current result is not a pass        |
| Mobile `jest --runInBand`                                          | `'jest' is not recognized`                                                                             | Install declared mobile devDependencies                                                |
| Mobile `tsc --noEmit`                                              | Missing Expo/React/native packages and `expo/tsconfig.base`                                            | Install, align with `npx expo install --fix`, rerun                                    |
| Cached Expo Doctor CLI                                             | `npx expo config --json --full exited with non-zero code: 1`                                           | Install mobile dependencies and rerun Doctor                                           |
| `adb devices`                                                      | Daemon failed: `could not read ok from ADB Server`                                                     | Start working Android emulator/device outside this restriction                         |
| Stripe checkout                                                    | No test keys supplied                                                                                  | Supply sk_test/pk_test pair, exercise success/cancel/failure and repeated verification |
| `git add` / `git commit`                                           | `Unable to create .../.git/index.lock: Permission denied`                                              | Commit locally where Git metadata writes are permitted; no commits currently exist     |

Server execution used locally available copies of Express 5.3.0 and ws 7.5.14 because installation was unavailable. The source declares maintained ws 8.x; verify that dependency set after clean install. Local copied node_modules are ignored and are not part of the deliverable.

## Completion checklist

- [ ] Clean `npm install` for server and mobile; commit generated lockfiles after review.
- [ ] Both TypeScript checks, all server tests, three mobile tests and Expo Doctor pass.
- [ ] Android development build runs, role/deep-link guards verified on device.
- [ ] Two Android sessions verify customer marker, agent GPS, permission denial, offline and focus/app pause/resume.
- [ ] Stripe test success/cancel/failure verified using real test keys; no client-only paid transition.
- [ ] Candidate rewrites concepts and reviews/explains source code.
- [ ] Make several reviewable commits, create public repo only when explicitly authorized.
- [ ] Record 3-5 minute demo and obtain actual link; send submission email only when authorized.
