#!/usr/bin/env bash
# NAT untuk VM autopost: router menolak meneruskan trafik MAC baru,
# jadi VM memakai PVE sebagai gateway dan PVE melakukan MASQUERADE.
set -euo pipefail
VM=ubuntu@192.168.1.62

# ---- 1. PVE: ip_forward + MASQUERADE (persisten via systemd unit) ----
sysctl -w net.ipv4.ip_forward=1 >/dev/null
echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-autopost-nat.conf

cat > /etc/systemd/system/autopost-nat.service <<'UNIT'
[Unit]
Description=NAT untuk VM autopost-hub (192.168.1.62)
After=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/sbin/iptables -t nat -A POSTROUTING -s 192.168.1.62/32 ! -d 192.168.1.0/24 -o vmbr0 -j MASQUERADE
RemainAfterExit=yes
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable autopost-nat.service >/dev/null

iptables -t nat -C POSTROUTING -s 192.168.1.62/32 ! -d 192.168.1.0/24 -o vmbr0 -j MASQUERADE 2>/dev/null \
  || iptables -t nat -A POSTROUTING -s 192.168.1.62/32 ! -d 192.168.1.0/24 -o vmbr0 -j MASQUERADE
echo "PVE: NAT aktif"

# ---- 2. VM: gateway -> PVE, lalu tes internet ----
ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new "$VM" 'bash -s' <<'REMOTE'
sudo chmod 600 /etc/netplan/99-dns.yaml 2>/dev/null || true
sudo sed -i 's/via: 192.168.1.1$/via: 192.168.1.112/; s/gateway4: 192.168.1.1$/gateway4: 192.168.1.112/' /etc/netplan/50-cloud-init.yaml
sudo netplan apply
sleep 2
echo "== tes dari VM =="
ping -c1 -W3 8.8.8.8 | tail -1 || true
curl -sI -m 8 https://github.com | head -1 || echo "curl github GAGAL"
REMOTE
echo "=== NAT-OK ==="
