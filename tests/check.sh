#!/bin/sh
set -eu
cd /app
export APP_USER=admin MZ_USER=admin MZ_URL=https://localhost:8443
APP_PASS=$(openssl rand -hex 24)
export APP_PASS MZ_PASS="$APP_PASS"
node server.js >/tmp/server.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
curl -kfSs --retry 12 --retry-connrefused --retry-delay 1 "$MZ_URL/" -o /dev/null || { tail /tmp/server.log; exit 1; }
node --test public/lib/tabel/test/tabel.test.js
node tests/azi.js
node tests/birou.js
