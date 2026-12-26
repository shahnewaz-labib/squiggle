#!/usr/bin/env bash
# Deploy squiggle to kingpin: copy the repo, rebuild the container, then install the edge
# nginx route. The route only goes live if `nginx -t` passes; otherwise it rolls back.
set -euo pipefail

VPS="root@kingpin"
REMOTE_DIR="/root/squiggle"
EDGE_CONF="/root/edge/conf.d/squiggle.conf"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "[sync] Copying the repo to ${VPS}:${REMOTE_DIR} ..."
rsync -az --delete --exclude '.git' --exclude 'node_modules' --exclude '.env*' --exclude '*.log' \
  "${ROOT}/" "${VPS}:${REMOTE_DIR}/"

echo "[deploy] Rebuilding and starting ..."
ssh "$VPS" "cd ${REMOTE_DIR}/deploy && docker compose -f docker-compose.prod.yml up --build -d && docker image prune -f"

echo "[edge] Installing the nginx route ..."
ssh "$VPS" "set -e
  conf='${EDGE_CONF}'; new='${REMOTE_DIR}/deploy/nginx/squiggle.conf'; prev=\"\$(mktemp)\"
  if [ -f \"\$conf\" ]; then cp \"\$conf\" \"\$prev\"; else rm -f \"\$prev\"; fi
  cp \"\$new\" \"\$conf\"
  if docker exec edge nginx -t; then
    docker exec edge nginx -s reload
  else
    if [ -f \"\$prev\" ]; then cp \"\$prev\" \"\$conf\"; else rm -f \"\$conf\"; fi
    echo '[edge] nginx -t failed; previous route restored, edge not reloaded' >&2
    exit 1
  fi
  rm -f \"\$prev\""
echo "[deploy] Done: https://squiggle.arcsoft.space"
