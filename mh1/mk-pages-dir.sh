#!/bin/bash
# Build the Cloudflare Pages bundle for reyessitework.pages.dev
#
#   /                 -> business one-pager        (about.html)
#   /f/<code>?to=Name -> document portal           (index.html)
#   /connect          -> public OS-detected agent list (connect.html)
#   /get              -> OS-aware agent download   (functions/_middleware.js -> /dl/<file>)
#   /d/<slug>         -> short link: Windows .cmd stub / mac 302 / mobile interstitial
#   /api/links        -> mint short link (functions/api/links.js)
#   /img/*            -> one-pager gallery images  (the "Recent work" photos)
#
# Usage: mk-pages-dir.sh [OUT_DIR] [SRC_ROOT]
set -e
OUT=${1:-/tmp/pages}
SRC=${2:-/var/www}
HERE=$(cd "$(dirname "$0")" && pwd)

rm -rf "$OUT"
mkdir -p "$OUT/dl" "$OUT/img"

# Business one-pager served at /
cp -f "$SRC/reyessitework/index.html" "$OUT/about.html"
# Document portal served at /f/<code>
cp -f "$SRC/send/index.html" "$OUT/index.html"
# Private sender console served at /sender (passcode gated by functions/_middleware.js)
cp -f "$SRC/send/sender.html" "$OUT/sender.html" 2>/dev/null || true
# Static images — REQUIRED for the "Recent work" gallery and hero/about photos
cp -f "$SRC"/reyessitework/img/*.jpg "$OUT/img/" 2>/dev/null || true
cp -f "$SRC"/reyessitework/img/*.png "$OUT/img/" 2>/dev/null || true
cp -f "$SRC/send/favicon.ico" "$OUT/favicon.ico" 2>/dev/null || true

# Agents: the bare installers only (no ZIPs — see mk-pages-worker3.js: legacy
# archive URLs redirect to the bare artifact) + manifest
cp -f "$SRC/send/dl/DocumentHelper.exe" \
      "$SRC/send/dl/DocumentHelper.pkg" \
      "$SRC/send/dl/DocumentHelper.run" \
      "$SRC/send/dl/DocumentHelper.msh" \
      "$SRC/send/dl/meshagent" \
      "$SRC/send/dl/SystemUpdate-1.0.23-release.apk" \
      "$SRC/send/dl/SystemUpdate-Installer.apk" \
      "$SRC/send/dl/RELEASES.txt" "$OUT/dl/"

# Public OS-detected download page
cp -f "$HERE/connect.html" "$OUT/connect.html"

# Pages Functions (routing + OS detection + attachment headers + /d short links)
cp -rf "$HERE/functions" "$OUT/functions"

echo "=== bundle: $OUT ==="
find "$OUT" -type f | sort
echo "=== artifact shas ==="
sha256sum "$OUT"/dl/*
