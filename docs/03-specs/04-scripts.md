# 04 — Scripts

`Docs / 03 Specs / Scripts`

Status: ready

Operations scripts from the checkout. Both read `APP_DIR` (defaults now point at `/home/moba-4fun.drolez-apps.cloud/app`; the 4FuN site uses that path) and its `.env`; `APP_BASE_URL` overrides the local base URL — do not use `BASE_URL`. Only `migrate-products.sh` is installed; `scheduler.sh` runs from the checkout as a manual tick caller.

## `scripts/migrate-products.sh`

Applies pending Prisma migrations and triggers one catalogue sync. Run it after a deploy, after a restore, or when the storefront has no products.

Behavior:

- Sources the app `.env`.
- Runs `npm run db:deploy` from `APP_DIR`.
- Waits for `GET /api/storefront`.
- Calls `POST /api/jobs/sync` with `JOBS_SECRET`.
- Fails unless at least one active product exists.

Controls: `SKIP_MIGRATE=1` skips the migration step; `DRY_RUN=1` prints steps without executing.

## `scripts/scheduler.sh`

Manual tick caller. The server normally runs the tick in-process from `src/instrumentation.ts`; use this script to trigger a tick by hand. It reads `APP_DIR`/`.env`, requires `JOBS_SECRET`, uses `APP_BASE_URL` as a fallback, and posts once to `POST /api/jobs/tick` with `x-jobs-secret`. With `DRY_RUN=1` it prints the single tick target without calling it. The app owns the worker registry, due times, sequential execution, lease, and run history; a failed worker is scheduled again at its next interval. Existing per-job endpoints remain manual/admin entry points.

Controls: `CURL_MAX_TIME_SECONDS` (default 3600). `LOG_TAG` overrides the syslog tag.

## Install

```bash
install -m 0755 scripts/migrate-products.sh /usr/local/bin/moba-4fun-migrate-products
```

Run `/usr/local/bin/moba-4fun-migrate-products` once after the app is running.
