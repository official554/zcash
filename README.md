# Zcash fleet simulator

The hosted app serves the fleet at / and the owner dashboard at /admin. It uses virtual credits throughout, with no real mining, deposits, withdrawals or payments. Use only demo receipts.

## Administration

Open /admin using the ChatGPT identity that owns the site. Initial enrollment checks the configured owner email and permanently associates the role with that verified site user ID. Every protected read and write enforces the role on the server. No password or owner email is built into the browser bundle.

The member sign-in option creates a synced fleet, with an initial 50 virtual credits and a shared record visible to the owner. Device profiles and guest accounts stay in their browser. Never import local balances or password verifiers. Sign-ins, virtual transactions, wallet requests and demo franchise applications are available under Members.

Review pending requests under Wallet. A withdrawal immediately reserves the requested credits. Approval consumes the hold and rejection restores it. A deposit becomes spendable on approval. Active paid bot costs count as invested funds. Complimentary activations cost zero. Available balances exclude held and invested credits. Server calculations use integer hundredths and the Manila calendar. A unique revision and operation ID in each atomic database batch protect against double submission and conflicting changes.

Notifications contains an inbox. Choose Enable push on each supported browser to opt in. Registration, claim, wallet and application events send an empty signed Web Push signal. The service worker retrieves the latest event type using the current owner session. Receipt files are private and the owner can open them through an authenticated request only.

## Running and testing

Use Node 24 and install dependencies with npm ci. The project uses a Vinext Worker with DB (D1) and BUCKET (R2) bindings. The schema lives in db/schema.ts, with committed migrations in drizzle. Use npm run db:generate for schema changes. Keep FLEET_OWNER_EMAIL and FLEET_PUSH_JWK in the production secret store. The latter is the private P-256 VAPID key in JWK format and should stay stable across releases. Do not commit credentials.

Run node --test tests/* and node_modules/.bin/tsc --noEmit before building. The administrative suite uses SQLite in memory, mock storage and mock push delivery. No production records are created during testing. Use the hosted sign-in flow for the protected app. The device-only simulation can also be used in preview.

## Simulation

The browser reconstructs each bot's irregular 24-hour schedule from its activation timestamp, including after a reload. Existing activations without timestamps fall back to their start date at Manila midnight. Progress runs until approximately 98% of each 24-hour interval, then the bot rests. Each demo target is one quarter of the virtual activation cost. This telemetry never touches the simulator's separate 60-cycle wallet ledger. There is no real mining, payment collection or withdrawal in the simulator. Use test profiles. Only signed-in, synced fleets are shared between devices.

## Development

Use Node 22 or newer. Inside source, run npm install then npm run build to regenerate the GLBs and JS bundle. Run node --test tests/* from the project root. The source folder uses Three.js, OrbitControls, GLTFLoader and the Pusher protocol client for Reverb. A simplified canvas renderer projects the scene when WebGL2 is unavailable.

## Laravel Cloud migration target

The standalone Laravel application is in `laravel/`. It serves the existing simulator assets and React administration dashboard, uses Laravel session authentication, and has Laravel migrations/API routes for synced members, virtual credits, wallet requests, and worker telemetry. The original Cloudflare Worker app at the repository root remains unchanged; it is still the currently documented hosted version.

The migration is not yet a production cutover. Existing D1 member records are not automatically imported, browser push delivery and synced-account password recovery are not yet configured, and the Laravel Cloud environment, database, storage bucket, and administrator account must be set up before launch. See `laravel/README.md` for local and Cloud setup.

## Worker telemetry

The Laravel telemetry integration accepts signed pool reports and exposes session-authorized worker snapshots. It does not contain a pool adapter, signing key, server credentials, or real user data.

Connect a trusted server-side pool adapter only after verifying records with the pool. Install the corresponding RSA public key at `storage/app/private/pool-public.pem`. Send ordered signed POST requests to `/api/operations/report` with `application/json`, `X-Pool-Signature` containing base64 of the SHA-256 RSA signature over the exact raw JSON body. Send the next revision only after acknowledgement. Use a dedicated key for this deployment. Never expose a private key in browser code.

Each report carries unit, worker, revision (starts at 1), timestamp (current Unix seconds), network, activity, uptime (seconds), status, event, reference, zatoshis, sol_s, and accepted_shares. A reward reference must be a stable globally unique pool identifier. Only verified incremental reward events carry positive integer zatoshis. Do not submit cumulative totals or fake heartbeat data. Keep the adapter's own durable pool cursor and reference history, and archive signed reports for checks against the provider. This module has no cash wallet or withdrawal endpoint.

## Worker telemetry

Include sol_s (nonnegative numeric solutions per second) and accepted_shares (nonnegative integer total for that worker as reported by the pool) in each signed report. Both are mandatory, including for zero readings. The chart uses recent reports in revision order. The browser fetches an authorized snapshot on opening and on private Reverb events, with a 30-second refresh and a 90-second freshness limit. No simulated value fills missing readings. The demo graph instead shows 60 seconds of locally generated samples and one simulated accepted share per task since the Manila day began.
