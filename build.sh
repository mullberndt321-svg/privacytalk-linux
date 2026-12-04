#!/usr/bin/env bash
# Baut dist/PrivacyTalk.AppImage (braucht Node.js 20+ und Internet für den ersten Durchlauf)
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js fehlt (https://nodejs.org)"; exit 1; }
npm install
npm run dist
echo
echo "Fertig: $(pwd)/dist/PrivacyTalk.AppImage"
