#!/usr/bin/env bash
# Set ADMIN_PASSWORD di VM autopost (generate acak), restart app, tes login.
# Jalankan dari PVE: bash /tmp/set-admin-password.sh
set -euo pipefail
PW=$(openssl rand -hex 8)
ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new ubuntu@192.168.1.62 "bash -s" <<REMOTE
set -euo pipefail
cd /opt/autopost-hub
if grep -q '^ADMIN_PASSWORD=' .env; then
  sed -i "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=$PW|" .env
else
  echo "ADMIN_PASSWORD=$PW" >> .env
fi
pm2 restart autopost-hub --update-env >/dev/null
sleep 3
echo "== cek login =="
curl -s -o /dev/null -w 'login:%{http_code}\n' -X POST http://127.0.0.1:3000/api/login \
  -H 'Content-Type: application/json' -d "{\"password\":\"$PW\"}"
REMOTE
echo "PASSWORD=$PW"
