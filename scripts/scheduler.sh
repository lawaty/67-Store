#!/usr/bin/env bash
# Manual tick caller for 4FuN (moba-4fun). POSTs once to /api/jobs/tick; the app owns
# scheduling. The server normally runs the tick in-process (src/instrumentation.ts).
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
LOG_TAG="${LOG_TAG:-moba-4fun-scheduler}"
CURL_MAX_TIME_SECONDS="${CURL_MAX_TIME_SECONDS:-3600}"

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
  printf 'run tick %s/api/jobs/tick\n' "$BASE_URL"
  exit 0
fi

if curl --fail --silent --show-error --max-time "$CURL_MAX_TIME_SECONDS" \
    -X POST -H "x-jobs-secret: $JOBS_SECRET" "$BASE_URL/api/jobs/tick" >/dev/null; then
  log "ok"
else
  status=$?
  log "failed (curl exit $status)"
  exit "$status"
fi
