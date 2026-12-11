#!/usr/bin/env bash
# Rebuild the docs site into the served directory whenever docs/ changes.
# Poll-based: needs no extra tooling (inotify-tools is not installed here).
# Usage: scripts/watch-docs.sh
#   DOCS_OUT                 override the served directory (default /var/www/moba-4fun-docs)
#   DOCS_WATCH_INTERVAL      seconds between polls (default 1)
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${DOCS_OUT:-/var/www/moba-4fun-docs}"
INTERVAL="${DOCS_WATCH_INTERVAL:-1}"
cd "$APP_DIR"

fingerprint() {
  find docs mkdocs.yml -type f -printf '%T@ %s %p\n' 2>/dev/null | sort | md5sum
}

echo "[watch-docs] $(date '+%H:%M:%S') watching $(pwd)/docs -> $OUT (interval ${INTERVAL}s)"
prev=""
while true; do
  cur="$(fingerprint)"
  if [ "$cur" != "$prev" ]; then
    sleep 1
    prev="$(fingerprint)"
    if bash scripts/build-docs.sh "$OUT"; then
      echo "[watch-docs] $(date '+%H:%M:%S') rebuilt"
    else
      echo "[watch-docs] $(date '+%H:%M:%S') build FAILED (kept previous site)"
    fi
  fi
  sleep "$INTERVAL"
done
