#!/usr/bin/env bash
set -euo pipefail
for attempt in {1..30}; do
  if curl --fail --silent http://127.0.0.1:3001/api/health >/dev/null; then
    break
  fi
  sleep 2
done
systemctl is-active --quiet vedim.service
curl --fail --silent http://127.0.0.1:3001/api/health | \
  python3 -c 'import json,sys; assert json.load(sys.stdin)["status"] == "ok"'
curl --fail --silent http://127.0.0.1:3001/ >/dev/null
curl --fail --silent http://127.0.0.1:3001/deployment.json | \
  python3 -c 'import json,sys; assert json.load(sys.stdin) == json.load(open("/opt/vedim/app/dist/deployment.json"))'
systemd-run --quiet --wait --pipe --collect --uid=vedim \
  --property=WorkingDirectory=/opt/vedim/app \
  --property=EnvironmentFile=/etc/vedim/vedim.env \
  --setenv=PATH=/opt/nodejs/node24/bin:/usr/local/bin:/usr/bin:/bin \
  /opt/nodejs/node24/bin/node --import tsx scripts/smoke-dynamodb.ts
