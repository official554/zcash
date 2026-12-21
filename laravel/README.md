# Zcash Fleet · Laravel

This Laravel 13 application is the migration target for Laravel Cloud. It keeps the existing simulator assets and React admin dashboard while replacing the Cloudflare backend with Laravel sessions, SQL migrations, and Laravel routes. The old Cloudflare application remains at the repository root during migration.

All credits and wallet actions are virtual account values with no cash value. Each bot's output accrues every 24 hours from its activation for up to 60 cycles, at rates from 26% to 40% of bot price per cycle. A referral link attributes new accounts to its inviter; the inviter earns a 30% virtual commission on each direct referral's paid bot activation. Sign-ups do not earn commissions, and there are no multi-level commissions. There is no real mining, payment collection, deposit, or withdrawal.

## Local setup

Requirements: PHP 8.3+, Composer, and Node.js 22+.

```shell
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate
npm ci
npm run build
php artisan serve
```

Open `/` to use the simulator. Laravel login is the single account identity for the wallet and fleet. The fleet profile is created automatically for each authenticated account; there is no separate synced-account sign-in. New members set a 4-digit PIN during registration; returning browsers can unlock with that PIN. Old browser-local profiles can be reviewed and imported once after signing in; their balances are explicitly marked unverified, and local passwords and history are not imported. The React admin interface is available at `/admin`; register the account first, then grant it admin access:

Admin and member accounts use the same Laravel sign-in system but have separate roles. Admins are redirected to `/admin` and cannot use member fleet routes or APIs; member accounts cannot access admin pages or APIs. Public registration cannot create an admin account.

```shell
php artisan fleet:make-admin admin@example.com
```

Run the Laravel tests with `php artisan test`. The migrations default to SQLite locally; configure a persistent MySQL or Postgres database for deployment.

## Laravel Cloud

Create the Cloud application from this repository and set its application/monorepo directory to `laravel`. Use a build command equivalent to:

```shell
composer install --no-dev && npm ci && npm run build
```

Configure a persistent Cloud SQL database, `APP_KEY`, `APP_URL`, `APP_ENV=production`, and `APP_DEBUG=false`. Run `php artisan migrate --force` as part of deployment. Register the first user, then run `php artisan fleet:make-admin email@example.com` through the environment's command interface.

Receipt files must use persistent object storage rather than the ephemeral local filesystem. Attach a Laravel Cloud Object Storage bucket and set `FLEET_RECEIPTS_DISK` to the configured S3-compatible disk name.

Before switching production traffic, migrate any required member records from the old D1 database and verify balances against the source. This code does not perform that import. Browser push delivery also needs deployment configuration; the Laravel admin inbox remains available without it.

## Worker telemetry

The `gridbot-*` routes, event, and migration provide the signed worker-report integration. The route accepts only signed reports, and worker snapshots are scoped to the authenticated user. Provision worker ownership from trusted records only. A real pool adapter, private signing key, and provider credentials are not included. Do not treat simulator credits as real funds or authorize a worker based on browser state.
## Browser push notifications

Browser push requires HTTPS (localhost is allowed for development) and VAPID credentials. Generate a key pair with `php artisan fleet:push-keys`, then set the printed `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` values and a contact `VAPID_SUBJECT` in the server environment. Keep the private key secret and stable across deployments.

On Windows PHP installations where the configured OpenSSL file is missing, set `$env:OPENSSL_CONF='NUL'` in PowerShell before generating the keys or starting the local server.

Run `php artisan migrate` after deploying. Configure the Laravel scheduler to run once per minute:

```cron
* * * * * cd /path/to/laravel && php artisan schedule:run >> /dev/null 2>&1
```

Administrators can enable browser alerts from the admin Notifications page. Members can opt in from Me → Settings → Browser notifications. Deposit requests notify subscribed administrators; daily interest credits notify subscribed members.
