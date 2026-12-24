#!/usr/bin/env bash
# TRUSTED CLEAN BUILDER VM ONLY, before recipe inputs are uploaded.
# Install locked dependencies; never run on a guest that handled a recipe.
set -euo pipefail
ROOT=/vercel/sandbox
WORKER=$ROOT/workers/plugin-renderer
BROWSER=$ROOT/workers/plugin-sandbox-controller/browser-runtime
test ! -e "$ROOT/job.json" && test ! -e "$ROOT/result.json"
test "$(git -C "$ROOT/framework" rev-parse HEAD)" = db8c6e4e2cf3c20060fe6a488819b78bc8861a10
(cd "$WORKER" && npm ci --no-fund --no-audit && npm test)
(cd "$BROWSER" && npm ci --no-fund --no-audit)
mkdir -p "$ROOT/chromium-runtime"
node -e 'process.stdout.write(require("node:zlib").brotliDecompressSync(require("node:fs").readFileSync(process.argv[1])))' "$BROWSER/node_modules/@sparticuz/chromium/bin/al2023.tar.br" | tar xf - -C "$ROOT/chromium-runtime"
cd "$WORKER"
node --input-type=module -e 'import {loadFrameworkAssets} from "./lib/assets.mjs"; console.log("Verified framework assets:",(await loadFrameworkAssets("/vercel/sandbox/framework/public")).size)'
# Actual smoke checks (browser sandbox, font render, negative egress) must run
# in a *separate* fresh deny-all VM using the resulting trusted snapshot.
echo "Trusted runtime prepared; no recipe processed. Snapshot only this clean builder."
