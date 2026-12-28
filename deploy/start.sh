#!/usr/bin/env bash
set -euo pipefail
systemctl enable vedim.service nginx.service
systemctl restart vedim.service
if systemctl is-active --quiet nginx.service; then
  systemctl reload nginx.service
else
  systemctl start nginx.service
fi
