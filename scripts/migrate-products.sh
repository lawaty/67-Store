#!/usr/bin/env bash
# Apply database migrations and populate the product catalogue once.
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"

if [[ -n "${APP_DIR:-}" ]]; then
  :
elif [[ -f /home/moba-4fun.drolez-apps.cloud/app/.env ]]; then
  APP_DIR=/home/moba-4fun.drolez-apps.cloud/app
else
  APP_DIR="$(cd -- "$script_dir/.." >/dev/null 2>&1 && pwd)"
fi

ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"
DRY_RUN="${DRY_RUN:-0}"
SKIP_MIGRATE="${SKIP_MIGRATE:-0}"
WAIT_SECONDS="${WAIT_SECONDS:-60}"
CURL_MAX_TIME_SECONDS="${CURL_MAX_TIME_SECONDS:-3600}"
LOG_TAG="${LOG_TAG:-moba-4fun-migrate-products}"

log() {
  if command -v logger >/dev/null 2>&1; then
    logger -t "$LOG_TAG" -- "$*"
  else
    printf '%s: %s\n' "$LOG_TAG" "$*" >&2
  fi
}

if [[ ! -r "$ENV_FILE" ]]; then
  log "env file not found or unreadable: $ENV_FILE"
  exit 1
fi

set -a
# shellcheck source=/dev/null
. "$ENV_FILE"
set +a

if [[ -z "${JOBS_SECRET:-}" ]]; then
  log "JOBS_SECRET is empty"
  exit 1
fi

BASE_URL="${APP_BASE_URL:-http://127.0.0.1:${PORT:-3000}}"

if [[ "$DRY_RUN" == "1" ]]; then
  if [[ "$SKIP_MIGRATE" != "1" ]]; then
    printf 'would run: npm run db:deploy (in %s)\n' "$APP_DIR"
  fi
  printf 'would POST %s/api/jobs/sync\n' "$BASE_URL"
  exit 0
fi

cd "$APP_DIR"

if [[ "$SKIP_MIGRATE" != "1" ]]; then
  log "applying database migrations"
  npm run db:deploy
fi

log "waiting for $BASE_URL/api/storefront"
elapsed=0
ready=0
while (( elapsed < WAIT_SECONDS )); do
  if curl --fail --silent --show-error --max-time 5 \
      "$BASE_URL/api/storefront" >/dev/null; then
    ready=1
    break
  fi
  sleep 1
  elapsed=$((elapsed + 1))
done

if (( ready != 1 )); then
  log "app not ready after ${WAIT_SECONDS}s at $BASE_URL/api/storefront"
  exit 1
fi

log "triggering catalogue sync"
sync_response="$(curl --fail --silent --show-error --max-time "$CURL_MAX_TIME_SECONDS" \
  -X POST -H "x-jobs-secret: $JOBS_SECRET" "$BASE_URL/api/jobs/sync")"
printf '%s\n' "$sync_response"

if ! count_output="$(node --input-type=commonjs -e '
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
prisma.product.count({ where: { active: true } })
  .then((count) => prisma.$disconnect().then(() => process.stdout.write(String(count))))
  .catch((error) => { console.error(error.message); process.exit(1); });
' 2>&1)"; then
  log "product count query failed: $(printf '%s' "$count_output" | tail -n 1)"
  exit 1
fi

active_products="$(printf '%s' "$count_output" | tail -n 1)"
if ! [[ "$active_products" =~ ^[1-9][0-9]*$ ]]; then
  log "no active products after sync: $active_products"
  exit 1
fi

log "active products: $active_products"
