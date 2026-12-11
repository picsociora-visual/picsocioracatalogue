#!/usr/bin/env bash
# Writes web-sized copies of every photo in src/assets to src/assets/optimized/.
# Originals are never modified. Requires ffmpeg on PATH.
# Usage: npm run optimize-images
set -euo pipefail

SRC_DIR="src/assets"
OUT_DIR="$SRC_DIR/optimized"
LONG_SIDE=1200

mkdir -p "$OUT_DIR"
shopt -s nullglob nocaseglob

for src in "$SRC_DIR"/*.jpg "$SRC_DIR"/*.jpeg "$SRC_DIR"/*.png; do
  name="$(basename "${src%.*}").jpg"
  ffmpeg -v error -y -i "$src" \
    -vf "scale='if(gt(iw,ih),min($LONG_SIDE,iw),-2)':'if(gt(iw,ih),-2,min($LONG_SIDE,ih))'" \
    -q:v 4 "$OUT_DIR/$name"
  echo "$OUT_DIR/$name"
done
