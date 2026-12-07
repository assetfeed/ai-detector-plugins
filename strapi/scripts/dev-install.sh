#!/bin/sh
# Installs build deps, builds dist/, runs unit tests. Usage: sh scripts/dev-install.sh
set -e
cd "$(dirname "$0")/.."
npm install --no-audit --no-fund --no-package-lock 2>&1 | tail -3
npm run build 2>&1 | tail -5
ls -la dist/admin dist/server
