#!/usr/bin/env bash
set -euo pipefail
cd /opt/vedim/app
test -s dist/index.html
test -s dist/deployment.json
chown -R vedim:vedim /opt/vedim/app
runuser -u vedim -- env PATH="/opt/nodejs/node24/bin:/usr/local/bin:/usr/bin:/bin" \
  npm ci --include=dev --no-audit --no-fund
install -m 644 deploy/vedim.service /etc/systemd/system/vedim.service
systemctl daemon-reload
