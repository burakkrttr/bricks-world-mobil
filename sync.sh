#!/bin/sh
# Copies the shared core (sets, brick shapes, drawing, sounds, texts) from the desktop project. These files are never edited here.
# Usage: sh sync.sh [path to the desktop project]   (default: /home/claude/castle)
SRC="${1:-/home/claude/castle}"
set -e
for f in core.js render.js sound.js i18n.js; do cp "$SRC/$f" shared/$f; done
cp "$SRC/vendor/three.min.js" vendor/three.min.js
mkdir -p img && cp "$SRC"/img/* img/ 2>/dev/null || true
echo "synced from $SRC: $(cd shared && ls | tr '\n' ' ')"
