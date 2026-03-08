#!/usr/bin/env bash
set -euo pipefail

SRC_DIR="${1:-$PWD/frontend}"
DST_DIR="${2:-$HOME/realchoi.com/aflix}"

if [[ ! -d "$SRC_DIR" ]]; then
  echo "[deploy] source directory not found: $SRC_DIR" >&2
  exit 1
fi

mkdir -p "$DST_DIR"
rsync -av --delete \
  --exclude '.git' \
  --exclude '.github' \
  "$SRC_DIR/" "$DST_DIR/"

echo "[deploy] synced frontend: $SRC_DIR -> $DST_DIR"
