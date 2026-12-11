#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/home/moba-4fun.drolez-apps.cloud/app}"
BACKUP_DIR=/var/backups/moba-4fun
LOG_FILE=/var/log/moba-4fun-release.log
LOCK_FILE=/tmp/moba-4fun-release.lock
MIN_AVAIL_KB="${MIN_AVAIL_KB:-1200000}"
GATE_TESTS="${GATE_TESTS:-1}"
CHECK_ONLY="${CHECK_ONLY:-0}"

BUILD_SRC=""

ops_log() {
  local log=/var/log/moba-4fun-ops.log msg="${1:-}"
  if [ ! -e "$log" ]; then
    ( umask 027; : > "$log" ) 2>/dev/null || true
  fi
  chown root:root "$log" 2>/dev/null || true
  chmod 0640 "$log" 2>/dev/null || true
  printf '%s %s\n' "$(date -u +%FT%TZ)" "$msg" >> "$log" 2>/dev/null || true
  return 0
}

cleanup_build_src() {
  if [ -n "$BUILD_SRC" ] && [ -d "$BUILD_SRC" ]; then
    rm -rf "$BUILD_SRC"
  fi
}

main() {
  trap cleanup_build_src EXIT

  if [ ! -d "$APP_DIR" ]; then
    echo "APP_DIR does not exist: $APP_DIR" >&2
    exit 1
  fi

  echo "==> refusing dirty tree (excluding .opencode/context)"
  DIRTY_FILES=$(git -C "$APP_DIR" status --porcelain -- . ':(exclude).opencode/context' || true)
  if [ -n "$DIRTY_FILES" ]; then
    echo "refusing release: working tree has uncommitted changes (excluding .opencode/context):" >&2
    echo "$DIRTY_FILES" >&2
    exit 1
  fi

  echo "==> gate: tsc --noEmit"
  (cd "$APP_DIR" && npx tsc --noEmit) || {
    ops_log "🚨 release blocked: tsc --noEmit failed"
    exit 1
  }

  if [ "$GATE_TESTS" = "1" ]; then
    echo "==> gate: vitest run"
    (cd "$APP_DIR" && npx vitest run) || {
      ops_log "🚨 release blocked: vitest run failed"
      exit 1
    }
  fi

  echo "==> gate: prisma validate"
  (cd "$APP_DIR" && npx prisma validate) || {
    ops_log "🚨 release blocked: prisma validate failed"
    exit 1
  }

  echo "==> gate: prisma migrate status"
  (cd "$APP_DIR" && set -a && [ -f .env ] && source .env && set +a && npx prisma migrate status) || \
    echo "note: pending migrations will be applied by the deploy" >&2

  DEPLOY_TAG="deploy-$(date -u +%Y%m%d-%H%M%S)"
  echo "==> tagging $DEPLOY_TAG"
  git -C "$APP_DIR" tag -a "$DEPLOY_TAG" -m "$DEPLOY_TAG"

  echo "==> exporting tag to temp build dir"
  BUILD_SRC=$(mktemp -d /tmp/moba-release-XXXX)
  git -C "$APP_DIR" archive "$DEPLOY_TAG" | tar -x -C "$BUILD_SRC"
  cp -a "$APP_DIR/.env" "$BUILD_SRC/.env"
# carry untracked runtime flag/env files that are not in the tag archive
for f in .env gate-users.txt gate-enabled fake-payments fake-fulfilment coin-purchases-enabled; do
  [ -f "$APP_DIR/$f" ] && cp -a "$APP_DIR/$f" "$BUILD_SRC/$f"
done

  if [ ! -f "$BUILD_SRC/server.js" ]; then
    echo "exported build missing server.js in $BUILD_SRC" >&2
    exit 1
  fi
  if [ ! -f "$BUILD_SRC/.env" ]; then
    echo "exported build missing .env in $BUILD_SRC" >&2
    exit 1
  fi

  echo "==> RAM gate (need >= ${MIN_AVAIL_KB} kB MemAvailable)"
  MEM_AVAIL_KB=$(awk '/MemAvailable:/ {print $2}' /proc/meminfo)
  if [ -z "$MEM_AVAIL_KB" ]; then
    echo "cannot read MemAvailable from /proc/meminfo" >&2
    exit 1
  fi
  if [ "$MEM_AVAIL_KB" -lt "$MIN_AVAIL_KB" ]; then
    echo "not enough RAM: MemAvailable=${MEM_AVAIL_KB}kB < ${MIN_AVAIL_KB}kB" >&2
    exit 1
  fi

  echo "==> pre-migrate dump"
  mkdir -p "$BACKUP_DIR"
  mariadb-dump -u root --single-transaction --quick fourfun | gzip -c > "$BACKUP_DIR/predeploy-$DEPLOY_TAG.sql.gz"
  gzip -t "$BACKUP_DIR/predeploy-$DEPLOY_TAG.sql.gz"

  # Push the pre-deploy dump off-box before any migration runs.
  if [ -x /usr/local/bin/moba-4fun-offbox.sh ]; then
    /usr/local/bin/moba-4fun-offbox.sh || echo "WARN: off-box pre-deploy upload failed" >&2
  fi

  if [ "$CHECK_ONLY" = "1" ]; then
    echo "CHECK_ONLY=1: would deploy tag=$DEPLOY_TAG from BUILD_SRC=$BUILD_SRC using SRC_DIR=$BUILD_SRC APP_DIR=$APP_DIR -> bash $APP_DIR/scripts/deploy.sh"
    cleanup_build_src
    BUILD_SRC=""
    echo "==> check-only complete (tag kept: $DEPLOY_TAG)"
    exit 0
  fi

  echo "==> deploying from $BUILD_SRC"
  if SRC_DIR="$BUILD_SRC" APP_DIR="$APP_DIR" bash "$APP_DIR/scripts/deploy.sh"; then
    echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $DEPLOY_TAG success" >> "$LOG_FILE"
    ops_log "✅ deployed $DEPLOY_TAG"
    cleanup_build_src
    BUILD_SRC=""
    exit 0
  else
    ops_log "🚨 deploy FAILED for $DEPLOY_TAG"
    echo "deploy failed for $DEPLOY_TAG (tag kept). BUILD_SRC cleaned by trap." >&2
    exit 1
  fi
}

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "another release is already running (lock: $LOCK_FILE)" >&2
  exit 1
fi

main