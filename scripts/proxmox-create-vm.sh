#!/usr/bin/env bash
# Buat VM khusus AutoPost Hub di node Proxmox + bootstrap aplikasinya.
# Jalankan di HOST Proxmox sebagai root:
#
#   SSH_PUBKEY="$HOME/.ssh/id_ed25519.pub" bash proxmox-create-vm.sh
#
# Override lewat env kalau perlu:
#   STORAGE=local-lvm BRIDGE=vmbr0 DISK_GB=32 MEMORY_MB=4096 CORES=2 \
#   IPCONFIG="ip=192.168.1.60/24,gw=192.168.1.1" bash proxmox-create-vm.sh
#
# Idempoten: kalau VM dengan nama itu sudah ada, skrip berhenti tanpa mengubah apa pun.
set -euo pipefail

VM_NAME="${VM_NAME:-autopost-hub}"
STORAGE="${STORAGE:-local-lvm}"
BRIDGE="${BRIDGE:-vmbr0}"
CORES="${CORES:-2}"
MEMORY_MB="${MEMORY_MB:-4096}"
DISK_GB="${DISK_GB:-32}"
CIUSER="${CIUSER:-ubuntu}"
IPCONFIG="${IPCONFIG:-ip=dhcp}"
IMAGE_URL="${IMAGE_URL:-https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img}"
IMAGE_FILE="/var/lib/vz/template/iso/noble-server-cloudimg-amd64.img"
SSH_PUBKEY="${SSH_PUBKEY:-$HOME/.ssh/id_ed25519.pub}"
REPO_URL="${REPO_URL:-https://github.com/Ariefroyan/autopost-hub.git}"
APP_DIR="${APP_DIR:-/opt/autopost-hub}"

log() { printf '\n== %s\n' "$*"; }
die() { printf 'FATAL: %s\n' "$*" >&2; exit 1; }

command -v qm >/dev/null || die "qm tidak ada — jalankan skrip ini di host Proxmox, bukan di dalam VM."
[[ $EUID -eq 0 ]] || die "jalankan sebagai root."
[[ -f "$SSH_PUBKEY" ]] || die "public key tidak ditemukan: $SSH_PUBKEY (set SSH_PUBKEY=...)"
pvesm status --storage "$STORAGE" >/dev/null || die "storage '$STORAGE' tidak ada. Cek: pvesm status"

if qm list | awk '{print $2}' | grep -qx "$VM_NAME"; then
  VMID=$(qm list | awk -v n="$VM_NAME" '$2==n {print $1}')
  die "VM '$VM_NAME' sudah ada (VMID $VMID). Hapus dulu kalau ingin membuat ulang."
fi

VMID=$(pvesh get /cluster/nextid)
log "Membuat VM $VM_NAME (VMID $VMID): ${CORES} vCPU, ${MEMORY_MB} MB, ${DISK_GB} GB di $STORAGE"

log "Menyiapkan cloud image"
if [[ ! -f "$IMAGE_FILE" ]]; then
  curl -fL --retry 3 -o "$IMAGE_FILE" "$IMAGE_URL"
fi

qm create "$VMID" \
  --name "$VM_NAME" \
  --ostype l26 \
  --cpu host \
  --cores "$CORES" \
  --memory "$MEMORY_MB" \
  --balloon 0 \
  --net0 "virtio,bridge=$BRIDGE" \
  --scsihw virtio-scsi-single \
  --serial0 socket \
  --vga serial0 \
  --agent enabled=1 \
  --ciuser "$CIUSER" \
  --ipconfig0 "$IPCONFIG"

qm importdisk "$VMID" "$IMAGE_FILE" "$STORAGE" >/dev/null
qm set "$VMID" \
  --scsi0 "${STORAGE}:vm-${VMID}-disk-0" \
  --ide2 "${STORAGE}:cloudinit" \
  --boot order=scsi0
qm resize "$VMID" scsi0 "${DISK_GB}G" >/dev/null
qm set "$VMID" --sshkeys "$SSH_PUBKEY"
qm cloudinit update "$VMID"
qm start "$VMID"
log "VM start. Menunggu SSH..."

IP=""
for _ in $(seq 1 60); do
  IP=$(qm guest cmd "$VMID" network-get-interfaces 2>/dev/null \
    | grep -oE '"ip-address" : "[0-9.]+"' | grep -oE '[0-9.]+' | grep -v '^127\.' | head -n1 || true)
  [[ -n "$IP" ]] && break
  sleep 5
done
[[ -n "$IP" ]] || die "tidak dapat IP dari guest agent. Cek console: qm terminal $VMID"
log "VM dapat IP: $IP"

log "Menunggu SSH siap"
for _ in $(seq 1 40); do
  ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 "$CIUSER@$IP" true 2>/dev/null && break
  sleep 5
done
ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 "$CIUSER@$IP" true \
  || die "SSH gagal ke $CIUSER@$IP. Pastikan key cocok."

log "Bootstrap server (Node 22 + PM2 + repo)"
ssh -o StrictHostKeyChecking=accept-new "$CIUSER@$IP" bash -s <<REMOTE
set -euo pipefail
sudo apt-get update -qq
sudo apt-get install -y -qq git curl ca-certificates
if ! command -v node >/dev/null || [[ "\$(node -v | cut -d. -f1)" != "v22" ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - >/dev/null
  sudo apt-get install -y -qq nodejs
fi
sudo npm i -g pm2 >/dev/null
sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER:$USER" "$APP_DIR"
if [[ ! -d "$APP_DIR/.git" ]]; then
  git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"
if [[ ! -f .env ]]; then
  cp .env.example .env
  KEY="\$(openssl rand -hex 32)"
  sed -i "s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=\"\$KEY\"|" .env
  sed -i "s|^PUBLIC_BASE_URL=.*|PUBLIC_BASE_URL=\"http://${IP}:3000\"|" .env
  echo "  .env dibuat: ENCRYPTION_KEY random, PUBLIC_BASE_URL=http://${IP}:3000"
  echo "  Masih perlu diisi: ADMIN_PASSWORD dan kredensial OAuth."
fi
npm ci
npx prisma migrate deploy
npm run build
pm2 start npm --name autopost-hub -- start || pm2 restart autopost-hub --update-env
pm2 save
REMOTE

cat <<DONE

VM siap.
  VMID      : $VMID
  Nama      : $VM_NAME
  IP        : $IP
  Folder    : $APP_DIR
  Aplikasi  : http://$IP:3000/login

Langkah berikutnya:
  1. ssh $CIUSER@$IP
  2. nano $APP_DIR/.env   -> PUBLIC_BASE_URL, ADMIN_PASSWORD, kredensial OAuth
  3. pm2 restart autopost-hub --update-env
  4. (sekali) cd $APP_DIR && npm run db:seed

Lalu isi secrets GitHub Actions:
  PROXMOX_HOST=$IP  PROXMOX_USER=$CIUSER  PROXMOX_PORT=22  DEPLOY_PATH=$APP_DIR
  PROXMOX_SSH_KEY=<private key yang pasangannya sudah di VM ini>
DONE
