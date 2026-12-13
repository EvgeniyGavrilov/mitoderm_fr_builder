#!/usr/bin/env bash
set -euo pipefail
cd /workspace
export CODEX_BIN=/workspace/agents/node_modules/.bin/codex
export GOCACHE=/data/cache/go-build
export GOMODCACHE=/data/cache/go-mod
export npm_config_cache=/data/cache/npm
export VIDEO_DATA_DIR=/data/media
export VIDEO_SERVICE_TOKEN
VIDEO_SERVICE_TOKEN="$(node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("hex"))')"
npm --prefix mitoderm_fr ci --no-audit --no-fund
npm --prefix agents ci --no-audit --no-fund
make -C mitoderm_fr_sr build
go -C mitoderm_fr_sr build -o bin/dev ./cmd/dev
go -C mitoderm_fr_sr build -o bin/workspaceproxy ./cmd/workspaceproxy
go -C mitoderm_fr_sr build -o bin/videoservice ./cmd/videoservice
if [ ! -d .git ]; then
  git init
  git config user.name 'Mitoderm Workspace'
  git config user.email 'workspace@mitoderm.local'
  git add .
  git commit -m 'Initial cloud workspace'
fi
mitoderm_fr_sr/bin/dev &
dev_pid=$!
mitoderm_fr_sr/bin/videoservice &
video_pid=$!
mitoderm_fr_sr/bin/workspaceproxy &
proxy_pid=$!
trap 'kill "$dev_pid" "$video_pid" "$proxy_pid" 2>/dev/null || true; wait || true' EXIT
wait -n "$dev_pid" "$video_pid" "$proxy_pid"
exit 1
