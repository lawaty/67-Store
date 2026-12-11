#!/usr/bin/env bash
# Run the MkDocs dev server with livereload for local editing.
# Changes under docs/ rebuild and the browser refreshes automatically.
# Usage: scripts/serve-docs.sh
#   DOCS_DEV_ADDR  bind address (default 127.0.0.1:8000; use 0.0.0.0:8000 to expose)
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MKDOCS="${MKDOCS:-/opt/mkdocs-venv/bin/mkdocs}"
ADDR="${DOCS_DEV_ADDR:-127.0.0.1:8000}"
cd "$APP_DIR"

echo "[serve-docs] mkdocs serve on http://$ADDR (Ctrl+C to stop)"
exec "$MKDOCS" serve --dev-addr "$ADDR"
