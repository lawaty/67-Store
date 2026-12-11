#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/home/moba-4fun.drolez-apps.cloud/app}"
OUT="${1:-/var/www/moba-4fun-docs}"
MKDOCS="${MKDOCS:-/opt/mkdocs-venv/bin/mkdocs}"

cd "$APP_DIR"
"$MKDOCS" build --clean --site-dir "$OUT"
