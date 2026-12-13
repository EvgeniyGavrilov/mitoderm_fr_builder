#!/usr/bin/env bash
set -euo pipefail
# Stop the sole writer briefly so the downloaded source is a consistent snapshot.
# Restart the same container (not systemd's fresh container) to avoid reinstalling packages.
archive="$(mktemp /srv/mitoderm/runtime/snapshot.XXXXXX.tar.gz)"
paused=false
cleanup() {
  if [ "$paused" = true ]; then docker unpause mitoderm-workspace >/dev/null || true; fi
  rm -f "$archive"
}
trap cleanup EXIT
if [ "$(docker inspect -f '{{.State.Running}}' mitoderm-workspace 2>/dev/null || true)" = true ]; then
  docker pause mitoderm-workspace >/dev/null
  paused=true
fi
tar -czf "$archive" -C /srv/mitoderm/workspace \
  --exclude='node_modules' --exclude='agent-data' --exclude='.agent-context' \
  --exclude='.cloud-local' --exclude='.review-local' --exclude='.codex' --exclude='.aws' \
  --exclude='dist' --exclude='dist-review' --exclude='client' --exclude='bin' \
  --exclude='.env' --exclude='.env.*' --exclude='*.pem' --exclude='*.key' \
  --exclude='__pycache__' --exclude='.cache' .
if [ "$paused" = true ]; then docker unpause mitoderm-workspace >/dev/null; paused=false; fi
snapshot="snapshots/$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
aws s3 cp "$archive" "s3://${WORKSPACE_BUCKET}/${snapshot}" --only-show-errors
aws s3 cp "s3://${WORKSPACE_BUCKET}/${snapshot}" "s3://${WORKSPACE_BUCKET}/exports/latest.tar.gz" --only-show-errors
echo "$snapshot"
