"""Generate the review guide from the actual first-party source, never .env/secrets.
Run from any directory: python shramii/scripts/build_guide.py
Requires reportlab; rendering/inspection uses PyMuPDF separately.
"""
from pathlib import Path
from xml.sax.saxutils import escape
import hashlib
import re
import textwrap
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle,
    Preformatted, HRFlowable,
)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output' / 'pdf' / 'Shramii_Codebase_Guide.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
INK = colors.HexColor('#14283B')
BLUE = colors.HexColor('#1965D6')
MUTED = colors.HexColor('#627381')
LIGHT = colors.HexColor('#EDF3FA')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle', fontName='Helvetica-Bold', fontSize=32, leading=37, textColor=INK, spaceAfter=18))
styles.add(ParagraphStyle(name='Intro', fontName='Helvetica', fontSize=12, leading=19, textColor=MUTED, spaceAfter=12))
styles.add(ParagraphStyle(name='BodyGuide', fontName='Helvetica', fontSize=9.5, leading=14, textColor=INK, spaceAfter=8))
styles.add(ParagraphStyle(name='SmallGuide', fontName='Helvetica', fontSize=8, leading=11, textColor=MUTED, spaceAfter=5))
styles.add(ParagraphStyle(name='CodeGuide', fontName='Courier', fontSize=7, leading=9.5, textColor=INK, spaceAfter=0))
styles['Heading1'].textColor = BLUE
styles['Heading1'].fontSize = 19
styles['Heading1'].leading = 24
styles['Heading1'].spaceAfter = 12
styles['Heading2'].textColor = INK
styles['Heading2'].spaceBefore = 12
story = []

def p(value, style='BodyGuide'):
    story.append(Paragraph(escape(value).replace('\n', '<br/>'), styles[style]))

def heading(value, level=1):
    story.append(Paragraph(escape(value), styles[f'Heading{level}']))

def table(headers, rows, widths):
    data = [[Paragraph(escape(str(cell)), styles['SmallGuide']) for cell in headers]]
    data += [[Paragraph(escape(str(cell)).replace('\n', '<br/>'), styles['SmallGuide']) for cell in row] for row in rows]
    grid = Table(data, colWidths=widths, repeatRows=1, hAlign='LEFT')
    grid.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), LIGHT), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LINEBELOW', (0, 0), (-1, 0), .7, BLUE),
        ('LINEBELOW', (0, 1), (-1, -1), .25, colors.HexColor('#DAE1EA')),
        ('LEFTPADDING', (0, 0), (-1, -1), 7), ('RIGHTPADDING', (0, 0), (-1, -1), 7),
        ('TOPPADDING', (0, 0), (-1, -1), 7), ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(grid)
    story.append(Spacer(1, 10))

FILE_NOTES = {
    'mobile/src/components/DeliveryProgress.tsx': 'DeliveryProgress renders three delivery milestones plus an accessible progress bar. Before assignment it shows waiting, ASSIGNED activates Agent assigned, persisted onWayAt activates Agent is on the way, and DELIVERED completes the bar. The assigned agent explicitly posts /orders/:id/on-the-way; the server broadcasts that saved timestamp to customers. SQLite migration adds the timestamp without changing the required CREATED/PAID/ASSIGNED/DELIVERED states or deleting existing orders.',
    'mobile/app/(customer)/orders/checkout.tsx': 'CheckoutPage fetches the owned order and server payment mode. In explicitly enabled demo mode it offers simulated UPI/Card, complete, decline and cancel actions without collecting payment details. Success posts to the protected demo endpoint; failures stay visible for retry. Stripe mode uses the preserved native test checkout instead.',
    'mobile/app/(customer)/orders/confirmation.tsx': 'ConfirmationPage retrieves the actual demo receipt from the owning customer API rather than trusting a success URL parameter. It shows the recorded DEMO reference, or cancelled/not-confirmed state with retry and order navigation. No money is charged.',
    'mobile/app/_layout.tsx': 'The root layout creates the session provider, dark status bar and root Stack. A valid pk_test_ key adds StripeProvider and StripeCallback; no live publishable key is accepted. There is no App.tsx or application-owned NavigationContainer.',
    'mobile/app/index.tsx': 'The entry route runs through RoleGuard. An authenticated account goes to its role home; an unauthenticated account sees login.',
    'mobile/app/stripe-redirect.tsx': 'A deep-link landing route after Stripe authentication. The root callback consumes Stripe URLs; this route sends the user to their role home. Reopen the order and use Check payment result after an interrupted checkout.',
    'mobile/src/types/index.ts': 'Shared mobile contracts describe roles, safe user profiles, sessions, coordinates and orders. Prices are integers in the smallest currency unit. No client type grants authority to change an order state.',
    'mobile/src/auth/SessionProvider.tsx': 'SessionProvider restores the token from SecureStore, asks /auth/me for a trusted profile and keeps a session in memory. authenticate saves a token after login/signup. api attaches it and logs out on a 401. generation prevents an old request from signing out a newer session. logout clears memory and secure storage. Network restoration errors expose retry/account actions rather than trusting a cached role.',
    'mobile/src/auth/RoleGuard.tsx': 'homeFor maps each role to its route group. RoleGuard renders loading/retry while bootstrapping, redirects signed-out users to login and sends wrong-role navigation to the signed-in role home. Server authorization is still required; a UI guard alone is insufficient.',
    'mobile/src/api/client.ts': 'API_URL chooses emulator or physical-device configuration. ApiError preserves the HTTP status. request sends JSON and a Bearer token, supports caller cancellation and a 20-second timeout, returns typed data and turns transport failures into an actionable retry message. Finally removes the listener and timer.',
    'mobile/src/api/useOrders.ts': 'useOrders owns list/loading/error/page state. load aborts the previous request, fetches 50-record pages, discards late results and deduplicates appended IDs. Focus triggers refresh; blur aborts pending requests. A ref prevents overlapping next-page calls.',
    'mobile/src/components/ui.tsx': 'colors and styles define the restrained blue/white visual system. Button provides disabled state and accessibility role. Field pairs a visible label with an accessible input. Feedback renders loading, error/empty text and retry/account actions.',
    'mobile/src/components/AuthForm.tsx': 'AuthForm renders login or customer signup. submit checks email, password length and signup name before calling authenticate, then shows network/server errors. busy prevents duplicate submits. KeyboardAvoidingView and ScrollView support keyboard use on a phone.',
    'mobile/src/components/RoleTabs.tsx': 'RoleTabs wraps Expo Router Tabs in the corresponding RoleGuard. Customer tabs are Orders and Account; agent tabs are Assigned and Account. Nested Stack layouts keep order details inside their tab.',
    'mobile/src/components/Account.tsx': 'Account displays the current safe profile and role, then calls secure logout. It catches a storage failure and offers a visible error. It never displays or saves the token in plain storage.',
    'mobile/src/components/OrderList.tsx': 'OrderRow is memoized and presents ID, status, item, address and formatted price. OrderListView virtualizes rows, uses stable ID keys, refreshes, loads more pages and distinguishes loading/empty/error. OrderList connects the hook and pushes to the correct customer or agent detail route.',
    'mobile/src/components/OrderDetails.tsx': 'OrderDetails reads and validates the route ID, loads the order on focus with cancellation and owns the current server snapshot. It connects tracking, checkout and map components; the agent must explicitly start sharing. deliver asks the server to mark delivered. Refresh, permission settings and reconnect actions provide recovery paths.',
    'mobile/src/components/LiveMap.tsx': 'LiveMap waits for a real saved point before rendering react-native-maps. A marker uses the agent latitude/longitude and the caption shows the latest timestamp so a stopped point is not presented as current. React.memo avoids updates when its coordinate/time props are unchanged.',
    'mobile/src/components/PaymentButton.tsx': 'PaymentButton blocks checkout without a test publishable key. Checkout.pay fetches the server-created client secret, initializes and presents PaymentSheet, handles cancellation/failure, then asks the server to verify. verify recovers a successful payment after a lost response. The mobile UI never writes PAID itself.',
    'mobile/src/components/StripeCallback.tsx': 'StripeCallback listens for the initial URL and subsequent native URL events, forwarding them to Stripe handleURLCallback. The listener is removed on unmount. It is rendered only inside a configured StripeProvider.',
    'mobile/src/tracking/distance.ts': 'distanceMetres converts degrees to radians and uses the Haversine formula. shouldSend permits the first point and then only movement of at least eight metres. This pure function is shared with the executable optimization measurement.',
    'mobile/src/tracking/socket.ts': 'connectTracking creates a native WebSocket and authenticates in its first frame, keeping JWTs out of URL logs. It accepts only messages for the requested order, exposes connection state and retries with capped exponential backoff. Handshake timeout, token-expiry logout, send readiness checks and full timer/socket cleanup are included.',
    'mobile/src/tracking/useTracking.ts': 'useTracking binds one tracking connection to the focused detail screen and app foreground. start requests permission and samples balanced GPS at four-second intervals for an active agent sharing session. A reading flag avoids overlap; generation rejects async results from an old session. stop clears timers/socket. App and network listeners pause/resume; delivery or logout cleans up. Permission denial is an actionable UI state.',
    'mobile/app/(customer)/orders/new.tsx': 'NewOrder validates item/address, calls POST /orders and replaces the route with the saved order details. Price is shown as INR 199.00 but the server, not the input, fixes the actual amount. Request failures stay on the form for retry.',
    'mobile/app/(admin)/orders.tsx': 'AdminOrders loads the first page of agents with abort support, requires explicit selection and lists paginated orders. assign posts the selected agent ID only for PAID orders, then refreshes. Agent-load, assignment and order-list errors have retry actions. This intentionally small demo seeds one agent.',
    'server/src/types.ts': 'Backend domain types include the private UserRow password digest, public User, Order state and optional saved GPS fields. Password digests stay server-side; paymentIntent records the provider association.',
    'server/src/auth.ts': 'hashPassword generates a unique random salt and uses scrypt. checkPassword compares digests with timingSafeEqual. issueToken creates a one-hour HS256 JWT with subject, expiry and issuer. verifyToken checks signature length/value, algorithm, issuer, subject and numeric expiry before returning a user ID. This small implementation supports one algorithm and no refresh-token flow.',
    'server/src/db.ts': 'openDatabase opens SQLite, enables foreign keys/WAL and creates users/orders plus customer/agent indexes. The schema constrains roles and statuses and makes paymentIntent unique. userById excludes password; userByEmail is the login lookup. orderById is the shared parameterized order lookup. Tests use :memory:, never the demo database.',
    'server/src/validation.ts': 'HttpError carries a safe HTTP status/message. text enforces trimmed string length, email normalizes and validates addresses, positiveId rejects malformed/nonpositive/unsafe IDs, and canRead checks admin access or exact customer/agent ownership.',
    'server/src/stripe.ts': 'Payments is an injectable boundary for deterministic tests. stripePayments accepts only an sk_test_ key. request calls Stripe with a 15-second timeout; creation uses order-scoped idempotency and card-only INR intents. create supplies server amount and order metadata; retrieve reads the saved intent. No mock payment adapter is exposed in the running API.',
    'server/src/app.ts': 'createApp assembles Express JSON validation, session middleware, role/ownership checks, order/payment routes and one authenticated WebSocket server. authenticate resolves JWT subjects from SQLite; auth sends 401; current/role/accessible apply authorization. broadcastOrder delivers server snapshots only to sessions for that order. The error middleware returns safe errors. See the endpoint table and tracking walkthrough for handler-by-handler behavior.',
    'server/src/index.ts': 'The executable entry opens the configured SQLite database, validates the secret via createApp, creates the test Stripe adapter and listens on HOST/PORT. SIGINT and SIGTERM terminate sockets, close HTTP and then close SQLite. It never starts automatically merely because tests import createApp.',
    'server/src/seed.ts': 'The repeatable seed creates or resets an ADMIN and AGENT with environment-provided or random passwords. Each password is hashed before database storage. Plain local demo credentials are written only to ignored local-credentials.json for the developer. There is no public admin-signup endpoint.',
    'server/tests/core.test.ts': 'Six unit/database checks verify salted passwords, JWT rejection, ownership, IDs/emails, SQLite constraints and first-point/jitter/movement behavior. The database lives in memory and closes in finally.',
    'server/tests/routes.test.ts': 'Two in-process integration tests feed actual IncomingMessage/ServerResponse through Express and SQLite without opening TCP. They verify login/signup and the whole authorized state chain, payment mismatches and idempotent verification using an injected test provider. inject emulates a complete request stream; it is a test utility, not a production transport.',
    'server/tests/tracking.test.ts': 'Two in-process tests invoke the actual registered WebSocket handlers through an EventEmitter socket double. Client records outbound snapshots and close codes; client authenticates with a signed token. Tests reject foreign customers, unassigned agents, expired tokens, invalid GPS, customer publication and location after delivery. TCP upgrade is not exercised.',
    'server/tests/app.test.ts': 'Eight real HTTP/WebSocket integration tests start the actual server on an ephemeral local port and use fetch/ws clients. before/after manage isolated SQLite and sockets. The suite covers auth, ownership, transitions and authorized tracking, but failed here because local TCP connect is blocked. Never report it as passing based on the in-process suites.',
    'server/scripts/measure.ts': 'The script executes the production movement filter on thirty deterministic sub-metre-jitter points, counts baseline and filtered accepted sends and writes raw inputs/results. It models logical four-second samples in a two-minute window; it is not a real-time GPS/socket experiment.',
    'mobile/tests/setup.ts': 'Jest replaces routing primitives with lightweight renderable mocks so UI tests can assert redirects and form behavior without launching native navigation. Native app behavior still requires a development build.',
    'mobile/tests/screens.test.tsx': 'Three React Native Testing Library tests operate rendered components: validation before authentication, signed-out/wrong-role/correct-role guards, and loading/empty/populated/retry list behavior. Mocked session and callbacks keep tests focused. The suite was written but could not run without unavailable dependencies.',
    'scripts/setup-local.mjs': 'Creates missing environment files from safe examples and injects a random JWT secret for the server. Existing files are not overwritten. Keys still need to be supplied locally. No credentials are printed in documentation.',
    'scripts/check-syntax.cjs': 'Walks first-party TypeScript/TSX files and asks the TypeScript compiler to transpile/parse them, reporting syntax diagnostics. It explicitly does not resolve types or validate native runtime behavior. It is a supplemental check, not a replacement for tsc or Jest.',
    'scripts/build_guide.py': 'This reproducible generator reads current first-party source, adds curated per-file descriptions and symbol/endpoint locations, formats numbered complete code listings with safe line wrapping and writes this PDF. It excludes dependencies, databases, generated credentials and real environment files. It also writes a source hash manifest so a later code change is detectable.',
    'mobile/app.config.ts': 'Expo native settings define Android package, portrait/light UI and the shramii URL scheme. Plugins enable Router, SecureStore, foreground Location, Stripe, Maps and local cleartext networking. Changing native config requires rebuilding the development client; a restricted Maps key is supplied from environment.',
}

def explanation(relative):
    if relative in FILE_NOTES:
        return FILE_NOTES[relative]
    name = Path(relative).name
    if relative.startswith('mobile/app/'):
        if name == '_layout.tsx':
            return 'This file route layout defines a nested Expo Router Stack or role tab group. It supplies screen titles and/or wraps children in the relevant role guard. The source below lists the exact child route names.'
        if name == 'account.tsx':
            return 'Thin route export of the shared Account component, avoiding a duplicate logout/profile implementation across customer and agent tabs.'
        return 'Thin file-based route entry. It renders the shared form, list or detail component with the customer/agent mode shown in its source. Auth and role checks are provided by the parent layout.'
    if name == 'package.json':
        return 'Declares npm scripts and dependency versions. Mobile uses expo-router/entry; server uses ES modules and Node built-in SQLite/type stripping. Install packages on a connected host; no generated lockfile is claimed.'
    if name == 'tsconfig.json':
        return 'Strict TypeScript configuration. Mobile extends Expo defaults; server uses NodeNext, erasable TypeScript and .ts imports with no emitted output. Typechecking still requires declared dependencies.'
    if name == '.env.example':
        return 'Safe configuration template containing names, defaults and empty secret fields only. Copy/setup creates a private .env; real keys and generated passwords are never listed here.'
    if relative == 'docs/measurement.json':
        return 'Raw executed optimization result and complete deterministic input trace, including the environment and an explicit synthetic/code-level measurement disclaimer.'
    return 'First-party project configuration/support file. Its exact contents are reproduced below and its purpose follows from the declared keys and comments.'

def source_files():
    result = []
    for path in ROOT.rglob('*'):
        if not path.is_file():
            continue
        parts = path.relative_to(ROOT).parts
        if any(part in {'node_modules', '.git', '.expo', 'output', '__pycache__'} for part in parts):
            continue
        if path.name == 'local-credentials.json' or (path.name.startswith('.env') and path.name != '.env.example'):
            continue
        if path.suffix in {'.ts', '.tsx', '.mjs', '.cjs', '.py'} or path.name in {'package.json', 'tsconfig.json', '.env.example'} or path.relative_to(ROOT).as_posix() == 'docs/measurement.json':
            result.append(path)
    return sorted(result, key=lambda value: value.relative_to(ROOT).as_posix())

def code_listing(contents):
    # Short independent flowables split predictably at page boundaries. Every
    # physical source line keeps its original line number; '+' marks wrapping.
    for number, line in enumerate(contents.splitlines(), 1):
        wrapped = textwrap.wrap(line.expandtabs(4), width=99, replace_whitespace=False,
                                drop_whitespace=False, break_long_words=True, break_on_hyphens=False) or ['']
        rows = [f'{number:4d}  {wrapped[0]}'] + [f'   +  {value}' for value in wrapped[1:]]
        story.append(Preformatted('\n'.join(rows), styles['CodeGuide']))

def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor('#DAE1EA'))
    canvas.line(18 * mm, 16 * mm, 192 * mm, 16 * mm)
    canvas.setFont('Helvetica', 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(18 * mm, 11 * mm, 'SHRAMII / TRACK D / SOURCE REVIEW GUIDE')
    canvas.drawRightString(192 * mm, 11 * mm, str(doc.page))
    canvas.restoreState()

story.append(Spacer(1, 32 * mm))
p('SHRAMII / TRACK D', 'Intro')
p('The app,\nthe flow,\nand every source file.', 'CoverTitle')
p('Expo Router tabs + TypeScript\nExpress + SQLite mock API\nAndroid-first 48-hour assignment', 'Intro')
story.append(Spacer(1, 12 * mm))
p('Codebase walkthrough and complete numbered source reference', 'BodyGuide')
p('Prepared 2 December 2026. This guide describes the implementation and observed local checks. Android startup, native Maps/GPS, real Stripe test checkout and mobile Jest/typechecks remain unverified because of missing prerequisites.', 'BodyGuide')
p('Candidate action: study the code, run the remaining checks, and rewrite the concept answers in your own words. Do not present AI-authored code or simulated measurement as independently verified work.', 'SmallGuide')
story.append(PageBreak())
heading('1 / Read this first')
p('CURRENT PAYMENT MODE: The local server explicitly enables DEMO_PAYMENTS=true. A separate checkout and confirmation page simulate payment without a provider account or money transfer. The protected endpoint records a distinct demo receipt and allows the remaining order flow. This is not a verified Razorpay/Stripe test payment and that mandatory PDF criterion remains unmet. Set DEMO_PAYMENTS=false to use the preserved Stripe test integration. Some initial-build verification notes below are historical.')
p('This is a deliberately small Track D delivery app: a customer creates and pays for a parcel, an admin chooses an agent, the agent shares foreground GPS and marks the order delivered. Customer and agent use separate guarded tab groups. The mock backend is explicitly permitted by Track D; no Spring Boot service is necessary for this track.')
p('The guide contains implementation explanations followed by every first-party TypeScript, TSX, JavaScript, Python and essential configuration file in full, with source line numbers. Third-party packages, generated platform projects, environment secrets, databases and local test passwords are excluded. The source listing is a snapshot: rerun the generator after changing code.')
table(['Part', 'What to study'], [
    ('2 / Screens', 'Find each screen, its file route and shared implementation.'),
    ('3 / Flow and API', 'Understand role checks, state transitions, payment verification and live tracking.'),
    ('4 / Setup and verification', 'Run locally and distinguish passing checks from pending device checks.'),
    ('5 / Concepts', 'Eleven study answers, which the candidate must review and rewrite.'),
    ('6 / Source index', 'All included files, line counts, SHA-256 fingerprints and descriptions.'),
    ('7 / Full source', 'Per-file explanation, symbol line locations and complete numbered code.'),
], [42 * mm, 130 * mm])
heading('2 / Screens and their locations')
table(['Screen / layout', 'Route file', 'Behavior'], [
    ('Root', 'mobile/app/_layout.tsx', 'SessionProvider, optional test StripeProvider and root Stack.'),
    ('Login / signup', 'mobile/app/(auth)/login.tsx; signup.tsx', 'AuthForm validates fields, then creates/restores a secure session.'),
    ('Customer tabs', 'mobile/app/(customer)/_layout.tsx', 'Orders and Account; wrong roles are redirected.'),
    ('Customer list', 'mobile/app/(customer)/orders/index.tsx', 'Create action, paginated FlatList, refresh and error/empty/loading states.'),
    ('Create order', 'mobile/app/(customer)/orders/new.tsx', 'Item and address inputs; server fixes price at INR 199.00.'),
    ('Customer detail', 'mobile/app/(customer)/orders/[id].tsx', 'Order status, test checkout/result, live agent marker and reconnect.'),
    ('Agent tabs', 'mobile/app/(agent)/_layout.tsx', 'Assigned and Account; no customer route access.'),
    ('Agent list/detail', 'mobile/app/(agent)/assigned/index.tsx; [id].tsx', 'Own assignments, permission-aware foreground sharing and delivery action.'),
    ('Account', 'mobile/app/(customer)/account.tsx; (agent)/account.tsx', 'Safe profile and secure sign out through shared Account.'),
    ('Admin assignment', 'mobile/app/(admin)/orders.tsx', 'Choose an agent, assign paid orders, refresh and sign out.'),
    ('Stripe return', 'mobile/app/stripe-redirect.tsx', 'Native callback consumed at root, then role-home navigation.'),
], [30 * mm, 69 * mm, 73 * mm])
heading('3 / Order, session and tracking flow')
for title, body in [
    ('Session', 'Login/signup returns a token plus safe user. SecureStore persists only the token; /auth/me loads the authoritative role on restart. A 401 clears the session. Layout guards keep auth, customer, agent and admin screens separate.'),
    ('Order', 'POST /orders validates customer role, item and address, stores amount=19900 paise and status=CREATED. Listing is filtered by customerId/agentId for those roles; admin can list all. Detail paths validate positive IDs and exact ownership.'),
    ('Payment', 'The backend creates/reuses a Stripe test PaymentIntent from the saved order amount. PaymentSheet receives its client secret. On return, the server retrieves the intent and checks succeeded, test mode, amount, currency and order metadata before conditionally writing PAID. Repeating verification never resets a later status.'),
    ('Assignment', 'Only ADMIN can choose an AGENT for a PAID order. The server rejects a customer ID as an agent and rejects out-of-order transitions. Assignment writes agentId and ASSIGNED, then broadcasts the saved order.'),
    ('Tracking', 'A WebSocket at /tracking requires an auth frame within five seconds: {type: auth, token, orderId}. The token subject is read from SQLite and canRead authorizes that specific order. Customers can subscribe to their order but cannot publish. Only its assigned AGENT can send {type: location, latitude, longitude} while ASSIGNED. The server validates coordinate bounds, throttles writes and broadcasts the latest saved order.'),
    ('Lifecycle', 'The focused order detail screen owns the socket. Agent sharing samples GPS every four seconds only after permission and explicit start. The eight-metre filter compares against the last successful send. Generation checks drop stale promise results. Blur, background, logout, network loss and delivery close the socket/timer; foreground resumes cleanly. Socket retry is bounded.'),
    ('Delivery', 'Only the assigned AGENT can change ASSIGNED to DELIVERED. The customer receives the new state over the authorized subscription. DELIVERED stops mobile sharing and the server rejects further coordinates. No endpoint allows the mobile app to choose arbitrary statuses.'),
]:
    heading(title, 2)
    p(body)
table(['Method / path', 'Access', 'Result'], [
    ('GET /health', 'Public', 'API reachability only.'),
    ('POST /auth/signup', 'Public', 'Validate fields; create CUSTOMER regardless of client role.'),
    ('POST /auth/login', 'Public', 'Check password; return signed JWT and safe user.'),
    ('GET /auth/me', 'JWT', 'Authoritative current profile.'),
    ('GET /orders?page=1', 'JWT', '50-row page filtered by role/ownership.'),
    ('POST /orders', 'CUSTOMER', 'Create a fixed-price order.'),
    ('GET /orders/:id', 'Owner / assigned agent / admin', 'Authorized order including latest saved point.'),
    ('GET /agents?page=1', 'ADMIN', '50-row page of safe agent profiles.'),
    ('POST /orders/:id/payment', 'Owning CUSTOMER', 'Create/reuse test PaymentIntent and return client secret.'),
    ('POST /orders/:id/verify-payment', 'Owning CUSTOMER', 'Retrieve provider state; conditionally mark PAID.'),
    ('POST /orders/:id/assign', 'ADMIN', 'Choose valid agent for PAID order.'),
    ('POST /orders/:id/deliver', 'Assigned AGENT', 'ASSIGNED to DELIVERED only.'),
    ('WS /tracking', 'JWT in first frame', 'Order-authorized subscription and agent location publication.'),
], [72 * mm, 42 * mm, 58 * mm])
heading('4 / Run and verify')
p('From shramii/: npm run setup; npm --prefix server install; npm --prefix mobile install; npm --prefix server run seed. Supply local Stripe test keys and the Android Maps key in the generated environment files. Run npm --prefix server start. In mobile/: npx expo install --fix; npx expo-doctor; npm run android. See README.md for exact commands and prerequisites.')
p('Emulator API URL: http://10.0.2.2:3000. Physical Android: use the computer LAN IP on the same Wi-Fi, or adb reverse tcp:3000 tcp:3000 and 127.0.0.1. Restart Metro for public env changes and rebuild for native/plugin changes. Local cleartext is enabled solely for the mock development API.')
p('Seed creates admin@shramii.local and agent@shramii.local by default. Passwords are generated locally in ignored server/local-credentials.json. Customer accounts are created through signup. Passwords and JWT secrets are deliberately absent from this PDF.')
table(['Check', 'Observed'], [
    ('In-process verification', '10 tests passed. Real Express/SQLite and message handlers, injected test payments and socket double; no TCP/device claim.'),
    ('Optimization', 'Production filter executed: 30 synthetic stationary samples -> 1 accepted send vs 30 baseline; reduction=(30-1)/30*100=96.67%. Raw samples in docs/measurement.json.'),
    ('Registry/dependencies', 'ENOTFOUND registry.npmjs.org. Local server package copies enabled in-process checks; fresh install/lockfiles remain required.'),
    ('Network tests', 'Real TCP tests failed with EACCES connecting to 127.0.0.1. They are not passing.'),
    ('Mobile tests/typechecks/Doctor', 'Initial mobile checks were blocked by missing dependencies. The server TypeScript check now passes after dependency installation and the ws 8.x import fix; startup reached port 3000. Mobile checks still require separate verification.'),
    ('Android / real payment', 'ADB daemon could not start. No device build, map/GPS or real Stripe test payment was verified. Test keys not supplied.'),
    ('Git / demo / publication', 'Git metadata write denied at index.lock. No commits or public repository, recording or email submission was created.'),
], [46 * mm, 126 * mm])
p('Before submission: complete the remaining checks, verify two simultaneous Android sessions and Stripe success/cancel/failure, record a real 3-5 minute demo, review/rewrite concept answers and make several meaningful commits. The application is not yet definition-of-done complete. docs/VERIFICATION.md and docs/DEMO.md record exact blockers and recording steps.')
heading('5 / Eleven concept questions')
concepts = (ROOT / 'CONCEPTS.md').read_text(encoding='utf-8')
for block in concepts.split('\n\n'):
    if block.startswith('## '):
        heading(block.split('\n')[0][3:], 2)
        rest = '\n'.join(block.splitlines()[1:])
        if rest:
            p(rest)
    elif block and not block.startswith('# '):
        p(block)
files = source_files()
story.append(PageBreak())
heading('6 / Complete source index')
p(f'{len(files)} first-party code/configuration files are included below. The short fingerprint is the first 12 hex characters of the source SHA-256. Source line numbers refer to the file snapshot used for this PDF, not to PDF page numbers. A full manifest is written next to this PDF.')
manifest = []
rows = []
for path in files:
    relative = path.relative_to(ROOT).as_posix()
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    contents = raw.decode('utf-8-sig')
    manifest.append(f'{digest}  {relative}')
    rows.append((relative, str(len(contents.splitlines())), digest[:12]))
table(['Path relative to shramii/', 'Lines', 'SHA-256 prefix'], rows, [120 * mm, 17 * mm, 35 * mm])
story.append(PageBreak())
heading('7 / Every source file, explained')
p('Each file begins with its role and relevant function/symbol locations, then reproduces every source line. A leading + marks a wrapped continuation of the preceding source line. Strings, type definitions, imports, JSX and comments are kept; no application logic is omitted. A route wrapper is intentionally short because the shared component contains its implementation.')
for index, path in enumerate(files, 1):
    relative = path.relative_to(ROOT).as_posix()
    contents = path.read_text(encoding='utf-8-sig')
    story.append(PageBreak())
    heading(f'{index:02d} / {relative}')
    p(explanation(relative))
    symbols = []
    for line_no, line in enumerate(contents.splitlines(), 1):
        match = re.search(r'\bfunction\s+([A-Za-z_$][\w$]*)', line)
        if match:
            symbols.append(f'{match.group(1)} (line {line_no})')
        exported = re.match(r'export\s+(?:const|class|interface|type)\s+(\w+)', line)
        if exported:
            symbols.append(f'{exported.group(1)} (line {line_no})')
        endpoint = re.search(r'app\.(get|post)\("([^"]+)"', line)
        if endpoint:
            symbols.append(f'{endpoint.group(1).upper()} {endpoint.group(2)} (line {line_no})')
    if symbols:
        p('Locate: ' + '; '.join(symbols), 'SmallGuide')
    p('Complete source listing', 'SmallGuide')
    story.append(HRFlowable(width='100%', thickness=.5, color=colors.HexColor('#DAE1EA'), spaceAfter=8))
    code_listing(contents)
doc = SimpleDocTemplate(str(OUT), pagesize=A4, leftMargin=18*mm, rightMargin=18*mm,
                        topMargin=19*mm, bottomMargin=22*mm,
                        title='Shramii Track D - App and Complete Codebase Guide', author='Codex / AI-assisted draft',
                        subject='Source walkthrough, complete listings, verification and limitations')
doc.build(story, onFirstPage=footer, onLaterPages=footer)
OUT.with_suffix('.sources.sha256').write_text('\n'.join(manifest) + '\n', encoding='utf-8')
print(f'Generated {OUT} with {len(files)} complete source files')
