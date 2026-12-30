#!/usr/bin/env bash
set -euo pipefail
systemctl enable vedim.service
systemctl restart vedim.service
