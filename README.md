# Shramii - Track D

A small Android delivery app built with Expo React Native, TypeScript and Expo Router tabs. Express and SQLite provide the mock backend permitted by Track D. This is a source implementation with partial local verification, **not a verified Android submission yet**.

## Current demo payment mode

Order details include delivery progress: Agent assigned, Agent is on the way, Delivered. The assigned agent taps **I am on the way** to persist the departure milestone and start foreground location sharing. Customers receive the change live through their order subscription. The timestamp survives restarts; existing databases are migrated without clearing orders.

Local server/.env has `DEMO_PAYMENTS=true`. Restart the server and reload the app. Customer order details open a Payment page with simulated UPI/Card choices, complete/decline/cancel actions, and a separate confirmation page. No card or bank details are collected and no money moves. Success is recorded in a dedicated SQLite demo_payments table and moves the owning customer's CREATED order to PAID, enabling admin assignment and agent delivery. Repeated confirmation is idempotent. Existing Stripe intents cannot be paid through this demo endpoint; create a new order instead.

Set `DEMO_PAYMENTS=false` to restore real Stripe test checkout. The committed example defaults to false; opting into demo mode is explicit. The original Stripe integration remains available. **This simulation does not satisfy the PDF requirement for an actual Razorpay/Stripe test payment.** Device testing, a real test checkout, a demo video and submission still require completion. Historical initial-build notes below predate this demo mode and subsequent dependency installation.

## Start locally

Prerequisites: Node 22.13+ (tested CLI: 22.17.0), npm, Android Studio/SDK, a working emulator or USB-debugging Android device, and network access to npm. For checkout, use your own Stripe **test** keys. Android development builds also need a Google Maps Android SDK key restricted to `com.shramii.assignment` and your signing certificate.

Run these from `shramii/`:

```powershell
npm run setup
npm --prefix server install
npm --prefix mobile install
```

`setup` creates ignored environment files and a random JWT secret. It leaves existing files untouched. Add `STRIPE_SECRET_KEY=sk_test_...` to `server/.env`, `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...` and `GOOGLE_MAPS_API_KEY` to `mobile/.env`. Never put a Stripe secret in the mobile app.

```powershell
npm --prefix server run seed
npm --prefix server start
```

Seed creates one ADMIN and one AGENT; their random local passwords are in **server/local-credentials.json**, which is ignored by Git. Default emails are `admin@shramii.local` and `agent@shramii.local`. Run seed again to reset passwords, or set the `SEED_*` environment variables to choose your own. Create a CUSTOMER using the signup screen. Signup ignores supplied roles and always creates CUSTOMER.

In a second terminal:

```powershell
cd mobile
npx expo install --fix
npx expo-doctor
npm run android
```

`android` builds and launches the native development client; later use `npm start` to reconnect Metro. Expo Go alone is not evidence that the native payment/map build works. This app is Android-first; no web map fallback or iOS verification is included.

### Android networking

- Emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000` (already the default).
- Physical phone: use `http://YOUR_PC_LAN_IP:3000`, keep phone and PC on the same Wi-Fi, and allow port 3000 through the local firewall. The server listens on `0.0.0.0`.
- USB alternative: `adb reverse tcp:3000 tcp:3000`, then use `http://127.0.0.1:3000` on the device.
- Restart Metro after changing `EXPO_PUBLIC_*`. Rebuild after changing native config or Maps keys.
- Check `http://localhost:3000/health` on the PC and the LAN health URL on the phone.
- HTTP/WS cleartext is enabled for this local demo through expo-build-properties; a hosted deployment must use HTTPS/WSS.

## Demo workflow

1. Sign up as customer. Create a parcel order; the server fixes the demo price at INR 199.00 (19900 paise).
2. Open the order and pay using Stripe's test PaymentSheet. Use test card `4242 4242 4242 4242`, a future expiry, and any valid test CVC. Use Stripe's test data only.
3. On return, the app calls server verification. Only a matching test-mode, succeeded PaymentIntent moves CREATED to PAID. Cancellation/failure keeps the order unpaid. Use **Check payment result** if checkout succeeded but the verification request lost connectivity. Verification can safely be repeated after assignment or delivery.
4. Sign in as admin, choose an agent, and assign the paid order. Selection is explicit; no automatic first-agent assignment.
5. Sign in as that agent on another device/session. Open Assigned, select the order and tap Start location sharing. Grant foreground permission. GPS is sampled every 4 seconds; points are sent only after at least 8 metres of movement.
6. The customer sees the latest saved point immediately, followed by authorized WebSocket updates. Status and connection state are visible. Backgrounding or leaving the detail screen pauses the socket and GPS loop; foregrounding resumes while that screen is focused.
7. Mark delivered as the agent. The customer receives DELIVERED and sharing stops. Lists refresh on focus, pull-to-refresh, payment/detail actions and assignment.

For a single device, switch accounts; simultaneous live tracking requires separate app sessions. No fake successful-payment bypass exists. Without Stripe test keys, the flow correctly stops at CREATED.

## Structure

| Location                                | Purpose                                                                                       |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `mobile/app/`                           | Expo Router root/auth layouts and role-specific tabs and screens                              |
| `mobile/src/auth/`                      | SecureStore session restoration, 401 logout and role guards                                   |
| `mobile/src/api/`                       | Timeout-aware fetch wrapper and paginated order list hook                                     |
| `mobile/src/components/`                | Forms, list rows, details, map, checkout, account and UI primitives                           |
| `mobile/src/tracking/`                  | Movement filter, authenticated reconnecting socket and focus/app lifecycle                    |
| `server/src/`                           | Express routes, SQLite schema, JWT/password helpers, validation, Stripe adapter and seed      |
| `server/tests/`                         | Unit, in-process API/tracking handler and real TCP integration tests                          |
| `mobile/tests/`                         | Three rendered UI tests: form validation, role guards and list states                         |
| `docs/measurement.json`                 | Reproducible synthetic measurement and all raw GPS samples                                    |
| `scripts/build_guide.py`                | Rebuilds the PDF guide and full numbered source listing                                       |
| `output/pdf/Shramii_Codebase_Guide.pdf` | Architecture, screens, request flow, per-file/function explanations and full first-party code |

## Security and scope

JWTs are HMAC-SHA256 signed, expire after one hour and are stored only in SecureStore on the device. Passwords use random-salt scrypt (Track D does not require BCrypt). Every authenticated REST path checks a user from SQLite; order detail, assignment, delivery and payment enforce role/ownership. WebSockets authenticate in the first frame, authorize one order, reject other agents/customers, and enforce token expiry and coordinate bounds. Queries use bound parameters. The server supplies price, currency and order/payment association; it does not trust a client payment-success flag.

This is a local assignment, not a production service: there is no refresh-token rotation/revocation, payment webhook recovery, login rate limiter, push notification, offline order cache, background tracking, routing/ETA or app-store deployment. Only the latest GPS point is retained in SQLite; MongoDB/history are not required for Track D. Admin agent selection shows the first 50 seeded agents; the small demo intentionally seeds one. The API itself paginates both agents and orders. No Java server is needed for this track's explicitly permitted mock backend.

## Checks and observed results - 2 December 2026

```powershell
npm --prefix server run test:inprocess
npm --prefix server test
npm --prefix server run typecheck
npm --prefix mobile test -- --runInBand
npm --prefix mobile run typecheck
cd server
npm run measure
cd ../mobile
npx expo-doctor
npm run android
```

| Check                          | Observed result in this environment                                                                                                                                                                                                                                                                                               |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In-process tests               | **10 passed**: hashes/JWTs, validation/ownership, SQLite, complete Express order/payment flow using a test payment adapter, WebSocket authorization/message handling and movement filter                                                                                                                                          |
| Source syntax                  | Supplemental TypeScript parser check passed for 52 TS/TSX files. It does not check types, native modules or runtime behavior.                                                                                                                                                                                                     |
| Real TCP suite (`server test`) | Eight TCP tests failed on `connect EACCES 127.0.0.1`; local connections are restricted. This is not a passing network integration result. In-process tests pass separately.                                                                                                                                                       |
| Dependencies                   | npm registry lookup failed `getaddrinfo ENOTFOUND registry.npmjs.org`. Available server dependencies were copied from existing local installations solely for verification: Express 5.3.0 and ws 7.5.14. Requested manifest is Express 5.x / ws 8.x; clean install and rerun remain required. No fabricated lockfile is supplied. |
| Server TypeScript              | Passed after installing dependencies and correcting the ws 8.x ESM import. Server startup reached port 3000.                                                                                                                                                                                                                      |
| Mobile Jest/RNTL               | Three tests implemented; execution blocked: `jest` is not installed and npm is unreachable. No mobile test pass is claimed.                                                                                                                                                                                                       |
| Mobile TypeScript              | Attempted; Expo/React/native packages and `expo/tsconfig.base` unavailable. Not a successful typecheck.                                                                                                                                                                                                                           |
| Expo Doctor                    | Cached CLI attempted; `npx expo config --json --full` exited 1 because mobile dependencies are unavailable.                                                                                                                                                                                                                       |
| Android                        | `adb devices` failed to start the daemon (`could not read ok from ADB Server`). No emulator/device launch, native payment or map result is claimed.                                                                                                                                                                               |
| Stripe                         | Test integration written; keys not supplied, so actual checkout, cancellation and server-to-Stripe verification remain untested. Test adapter assertions are not Stripe results.                                                                                                                                                  |
| Optimization                   | Actual production filter executed on a synthetic 30-point stationary trace: accepted sends 30 -> 1 (96.67%). No hardware performance or battery claim. See OPTIMIZATION.md.                                                                                                                                                       |
| Local roles                    | Setup and seed commands executed successfully; ignored environment files/database/credentials exist locally.                                                                                                                                                                                                                      |
| Git                            | Repository initialized, but `git add`/`git commit` could not create `.git/index.lock` (Permission denied). No commits, remote push, public repo or publication was created.                                                                                                                                                       |

The assignment's definition of done is not yet satisfied: clean installation, mobile tests/typechecks/Doctor, real network integration, Android GPS/maps, real Stripe test payment, demo recording and reviewable Git commits remain. Check details in `docs/VERIFICATION.md` and `docs/DEMO.md`.

## AI usage

Codex was used across the frontend and backend, including:

- Repetitive tasks and shared component scaffolding.
- Frontend polish, layout, form states and navigation.
- Complex, lengthy backend tasks: authentication, role/ownership checks, order transitions and tracking.
- Test scaffolding, debugging, documentation and the code walkthrough PDF.

The candidate must review the implementation, understand the code and rewrite the concept answers in their own words before submission. Verified checks and remaining limitations are documented below and in docs/VERIFICATION.md.

## Documentation and submission

The PDF is a codebase study guide and includes the full first-party source, not third-party dependency internals or secrets. Rebuild with Python 3 and `reportlab`: `pip install reportlab`, then `npm run docs`. Concept answers cover all eleven questions; they remain an AI draft for candidate review. `docs/DEMO.md` supplies an honest 3-5 minute recording plan.

When checks are complete, make separate local commits for API/auth, mobile flows, tests/optimization, and documentation. Review ignored files before creating any public repository. Publishing and sending the submission email require a separate explicit request; neither has been done.

Reference documentation used for SDK/API alignment:

- [Expo Router tabs](https://docs.expo.dev/router/advanced/tabs/)
- [Expo SDK 57 Maps](https://docs.expo.dev/versions/v57.0.0/sdk/map-view/)
- [Expo SDK 57 Stripe](https://docs.expo.dev/versions/v57.0.0/sdk/stripe/)
- [Stripe React Native payments](https://docs.stripe.com/payments/accept-a-payment?payment-ui=mobile&platform=react-native)
