#!/usr/bin/env bash
# Perbaiki DNS di VM autopost (bypass DNS router yang menolak MAC baru).
# Dijalankan di host PVE: bash /tmp/fix-vm-dns.sh
set -euo pipefail
ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new ubuntu@192.168.1.62 'bash -s' <<'REMOTE'
set -euo pipefail
printf 'network:\n  version: 2\n  ethernets:\n    eth0:\n      nameservers:\n        addresses: [1.1.1.1, 8.8.8.8]\n' | sudo tee /etc/netplan/99-dns.yaml >/dev/null
sudo netplan apply
sleep 2
echo "== tes IP =="
ping -c1 -W3 8.8.8.8 | tail -1
echo "== tes DNS+HTTPS =="
curl -sI -m 8 https://github.com | head -1
REMOTE
