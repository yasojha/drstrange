#!/usr/bin/env bash
set -euo pipefail
if systemctl cat vedim.service >/dev/null 2>&1; then
  systemctl stop vedim.service
fi
install -d -o vedim -g vedim -m 755 /opt/vedim/app
