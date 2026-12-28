#!/usr/bin/env bash
set -euo pipefail
cd /opt/vedim/app
test -s dist/index.html
test -s dist/deployment.json
chown -R vedim:vedim /opt/vedim/app
runuser -u vedim -- env PATH="/opt/nodejs/node24/bin:/usr/local/bin:/usr/bin:/bin" \
  npm ci --include=dev --no-audit --no-fund
install -m 644 deploy/vedim.service /etc/systemd/system/vedim.service
if [ ! -e /etc/nginx/nginx.conf.before-vedim ]; then
  cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.before-vedim
fi
install -m 644 deploy/nginx-main.conf /etc/nginx/nginx.conf
install -m 644 deploy/nginx.conf /etc/nginx/conf.d/vedim.conf
nginx -t
systemctl daemon-reload
