# 05 — Deployment

`Docs / 02 Architecture / Deployment`

How the web app is built, migrated, scheduled, and switched between live and sandbox.

## Runtime

- Next.js builds with `output: "standalone"` and runs as a Node 20 process on `127.0.0.1:3000` under a systemd unit, as the site user.
- Build: `npm ci && npm run build`. Run: `npm run start` (the standalone server).
- Secrets are environment variables on the systemd unit, never in the repository.
- `docker-compose.yml` is the development database only: MariaDB 11.4 on `127.0.0.1:3307` with an empty root password. A deployed instance uses a dedicated database and user.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma MySQL connection string. |
| `G2BULK_API_KEY` | Distributor and catalogue API key; env parsing requires it. |
| `G2BULK_BASE_URL` | Distributor base URL; default `https://api.g2bulk.com`. |
| `G2BULK_WEBHOOK_SECRET` | Verifies `POST /api/webhooks/g2bulk`. |
| `PAYMENT_PROVIDER` | `fake`, `instapay`, `crypto`, or `paymob`; default `fake`. |
| `PAYMOB_API_KEY` | Optional Paymob credential. |
| `PAYMOB_SECRET_KEY` | Optional; required in effect for a Paymob charge. |
| `PAYMOB_PUBLIC_KEY` | Optional Paymob credential. |
| `PAYMOB_INTEGRATION_ID_CARD` | Optional; at least one integration ID is required for a Paymob charge. |
| `PAYMOB_INTEGRATION_ID_WALLET` | Optional; at least one integration ID is required for a Paymob charge. |
| `PAYMOB_HMAC_SECRET` | Optional; verifies Paymob callbacks. |
| `PAYMOB_BASE_URL` | Paymob base URL; default `https://accept.paymob.com`. |
| `APP_URL` | Optional absolute public base URL (production `https://moba-4fun.lol`; staging uses `https://moba-4fun.drolez-apps.cloud`), used for payment return/callback URLs; required for a Paymob charge. |
| `OPERATIONS_MODE` | `live` or `sandbox`; default `sandbox`. Initial mode until an admin saves a choice. |
| `AUTH_SECRET` | Signs customer session cookies; empty disables sessions. |
| `ADMIN_PASSWORD` | Back-office login password. |
| `JOBS_SECRET` | Shared secret for every `/api/jobs/*` endpoint. |
| `ALLOW_FAKE_FULFILMENT` | Allows immediate fulfilment after a fake payment in checkout. |
| `ALLOW_FAKE_PAYMENTS` | Allows fake payment rails in live mode; default `false`. |
| `WORKERS_AUTOSTART` | `false` disables the in-process worker loop started from `src/instrumentation.ts`; default `true`. |
| `WORKERS_TICK_INTERVAL_MS` | How often the in-process tick checks for due workers, in milliseconds; default `60000`. |

## Database

- Apply migrations on every deploy: `npm run db:deploy` (`prisma migrate deploy`).
- `npm run db:migrate` is development only. Do not run `db:push` against a deployed database.
- Back up before migrating (`mariadb-dump`).
- The level and wallet-funding tables arrive in migration `20261107010000_levels_and_wallet_funding`.
- The P2P history lives in the tracking table.

## Live and sandbox

The dashboard header switch stores `Setting.operations:mode`; `OPERATIONS_MODE` is only the fallback until a choice is saved. The choice is read per request, so no restart is needed.

- **Sandbox / fake**: `PAYMENT_PROVIDER=fake` uses the fake rails (`/checkout/fake/*` and `/api/payments/fake/*`) with no network calls, a fake distributor (delivers immediately), a fake catalogue, and treasury availability checks bypassed. Run `/api/jobs/sync` (or the «مزامنة الكتالوج الآن» action on the Products page) once after switching to sandbox to populate the fake catalogue. The fake catalogue mirrors the live MLBB shape: four numeric diamond products (`86`, `172`, `257`, `706`) and four packs (`Weekly Elite Pack`, `Weekly`, `Monthly Elite Pack`, `Twilight`), so the storefront shows the Diamonds dropdown and the Packs section.
- **Paymob test account / live**: set `OPERATIONS_MODE=live` and `PAYMENT_PROVIDER=paymob` with test keys; optionally set `ALLOW_FAKE_FULFILMENT=true` to stub delivery. A Paymob charge requires `PAYMOB_SECRET_KEY`, at least one integration ID, and `APP_URL`; otherwise the provider is reported as unavailable. By default live uses the configured payment rails; when `ALLOW_FAKE_PAYMENTS=true`, live uses the fake payment rails while retaining the live distributor and catalogue. Switching to live does not re-sync by itself: run the catalogue sync from the Products page (or `POST /api/jobs/sync` with the jobs secret) once after switching to live to replace the sandbox catalogue with the G2Bulk catalogue.

## Scheduled jobs

All endpoints are `POST` and require `x-jobs-secret: $JOBS_SECRET`. An empty secret returns 503; a wrong secret returns 401.

| Endpoint | Work | Suggested cadence |
| --- | --- | --- |
| `/api/jobs/poll` | Sync `FULFILLING` orders with the distributor. | Every minute |
| `/api/jobs/sync` | Sync the catalogue from G2Bulk. | Hourly or daily |
| `/api/jobs/p2p` | Wake the P2P rate reader. It calls Binance only when the P2P sync interval has expired. | Every minute |
| `/api/jobs/expire-payments` | Mark `PENDING` payments older than 60 minutes as `EXPIRED`. | Every 5 minutes |

The server starts an in-process worker loop from `src/instrumentation.ts` when the Node.js runtime boots; no cron is required. The loop calls the same tick as `POST /api/jobs/tick` every `WORKERS_TICK_INTERVAL_MS` (default 60000). Set `WORKERS_AUTOSTART=false` to disable it. The tick also prunes tracking windows older than each series' retention once an hour. `scripts/scheduler.sh` remains as a manual tick caller. The app owns the worker registry, due times, sequential execution, lease, and run history; a failed worker is scheduled again at its next interval. Existing per-job endpoints remain manual/admin entry points. See [04 — Scripts](../03-specs/04-scripts.md) for behavior.

```bash
install -m 0755 scripts/migrate-products.sh /usr/local/bin/moba-4fun-migrate-products
```

The P2P refresh cadence is the **P2P sync interval** in the dashboard settings: default 300 seconds (5 minutes), minimum 300 seconds, maximum 10,800 seconds (3 hours). The app decides when P2P sync runs via the tick; Binance is called only when the sync interval expires. Lower the interval within bounds if you want more frequent samples.


## Second site: 4FuN City

The 4FuN storefront runs as a second PM2 process on the same host, isolated from the original deployment.

| Concern | 4FuN site |
| --- | --- |
| Public URL | `https://moba-4fun.drolez-apps.cloud` |
| App directory | `/home/moba-4fun.drolez-apps.cloud/app` |
| PM2 process | `moba-4fun` |
| Port | `3102` (loopback only) |
| Database | dedicated `fourfun` database and user |
| Mode | sandbox: fake payments and fake fulfilment, no real provider charges |
| Brand | all `NEXT_PUBLIC_BRAND_*` values pinned to 4FuN in that site's `.env` |

Deploy with the same staged build script as the original site, overriding the defaults:

```bash
APP_DIR=/home/moba-4fun.drolez-apps.cloud/app \
PM2_APP=moba-4fun \
HEALTH_URL=http://127.0.0.1:3102 \
LOCK_FILE=/tmp/moba-4fun-deploy.lock \
bash scripts/deploy.sh
```

The OpenLiteSpeed vhost proxies `/` to `127.0.0.1:3102` and terminates TLS. Health checks use `/` and `/api/storefront`. The legacy `67-store` PM2 process has been retired and its vhost removed; the 4FuN deploy manages only the `moba-4fun` app.

## Deploy checklist

1. `npm ci`
2. `npm run db:deploy` (applies migrations, including the Paymob enum and order-consent columns)
3. Run `prisma migrate deploy` before switching `PAYMENT_PROVIDER`.
4. `npm run build`
5. Restart the app systemd unit.
6. `GET /api/storefront` returns 200 (public, database-backed).
7. After the app is running, run `/usr/local/bin/moba-4fun-migrate-products` (or `SKIP_MIGRATE=1` if migrations already ran) and verify `GET /api/storefront` returns products.
8. For a live deployment, set `OPERATIONS_MODE=live` (or use the dashboard switch) and run the catalogue sync from the Products page; verify `GET /api/storefront` returns the G2Bulk catalogue (MLBB: 101 numeric diamonds plus the four named packs), not the sandbox products.
9. Invoke each scheduled job once with the secret and check its JSON result.
