#!/usr/bin/env bash
# Installer sekali-jalan untuk AutoPost Hub di Proxmox.
# Dijalankan dari Windows PowerShell (file ini di-pipe ke PVE):
#
#   Get-Content -Raw -LiteralPath "scripts\proxmox-create-vm.sh" | ssh root@192.168.1.112 "bash -s"
#
# Yang dilakukan: hapus VM lama (VMID default 105), buat VM baru Ubuntu 24.04,
# install Node 22 + PM2, clone repo, migrate + build + start, daftarkan deploy
# key, dan pasang GitHub self-hosted runner (label: autopost) di dalam VM.
# Setelah selesai: push ke main otomatis ter-deploy.
set -euo pipefail

# ---- konfigurasi (boleh dioverride lewat env) ----
VMID="${VMID_OVERRIDE:-105}"
VM_NAME="${VM_NAME:-autopost-hub}"
STORAGE="${STORAGE:-local-lvm}"
BRIDGE="${BRIDGE:-vmbr0}"
CORES="${CORES:-2}"
MEMORY_MB="${MEMORY_MB:-4096}"
DISK_GB="${DISK_GB:-32}"
CIUSER="${CIUSER:-ubuntu}"
IPCONFIG="${IPCONFIG:-ip=192.168.1.62/24,gw=192.168.1.1}"
IMAGE_URL="${IMAGE_URL:-https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img}"
IMAGE_FILE="/var/lib/vz/template/iso/noble-server-cloudimg-amd64.img"
HOST_KEY="${HOST_KEY:-/root/.ssh/id_ed25519}"
REPO_URL="${REPO_URL:-https://github.com/Ariefroyan/autopost-hub.git}"
APP_DIR="${APP_DIR:-/opt/autopost-hub}"
GIST_KEY_URL="${GIST_KEY_URL:-https://gist.githubusercontent.com/Ariefroyan/90858ac3587c9ea2655d5c6d3e5b3677/raw/pve_deploy.pub}"
RUNNER_REG_TOKEN="${RUNNER_REG_TOKEN:-BPZXM57WMIUNNISJ4FSTOM3LBIBYY}"
REPO_SLUG="${REPO_SLUG:-Ariefroyan/autopost-hub}"
RUNNER_LABEL="${RUNNER_LABEL:-autopost}"

log() { printf '\n== %s\n' "$*"; }
die() { printf 'FATAL: %s\n' "$*" >&2; exit 1; }

command -v qm >/dev/null || die "qm tidak ada - jalankan di host Proxmox."
[[ $EUID -eq 0 ]] || die "jalankan sebagai root."
pvesm status --storage "$STORAGE" >/dev/null || die "storage '$STORAGE' tidak ada. Cek: pvesm status"
command -v curl >/dev/null || { apt-get update -qq; apt-get install -y -qq curl; }

# IP yang diharapkan diambil dari IPCONFIG statis (tanpa bergantung guest agent).
EXPECTED_IP=$(printf '%s' "$IPCONFIG" | sed -n 's/.*ip=\([0-9.]*\)\/.*/\1/p')
[[ -n "$EXPECTED_IP" ]] || die "IPCONFIG harus statis (ip=x.x.x.x/24,gw=...) supaya IP bisa diketahui."
log "Target: VMID $VMID ($VM_NAME) di $EXPECTED_IP"

# ---- 1. hapus VM lama bila ada (permintaan eksplisit pemilik) ----
if qm status "$VMID" >/dev/null 2>&1; then
  log "VM $VMID ada - stop lalu hapus"
  qm stop "$VMID" --timeout 60 2>/dev/null || true
  qm destroy "$VMID" --purge 1
fi

# ---- 2. buat VM ----
log "Unduh cloud image bila belum ada"
if [[ ! -f "$IMAGE_FILE" ]]; then
  mkdir -p /var/lib/vz/template/iso
  curl -fL --retry 3 -o "$IMAGE_FILE" "$IMAGE_URL"
fi

if [[ ! -f "$HOST_KEY" ]]; then
  log "Membuat SSH key host untuk bootstrap VM"
  ssh-keygen -t ed25519 -f "$HOST_KEY" -N "" -q
fi

log "qm create VMID $VMID"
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

log "Import disk + cloudinit"
qm importdisk "$VMID" "$IMAGE_FILE" "$STORAGE" >/dev/null
qm set "$VMID" \
  --scsi0 "${STORAGE}:vm-${VMID}-disk-0" \
  --ide2 "${STORAGE}:cloudinit" \
  --boot order=scsi0
qm resize "$VMID" scsi0 "${DISK_GB}G" >/dev/null
qm set "$VMID" --sshkeys "$HOST_KEY.pub"
qm cloudinit update "$VMID"
qm start "$VMID"

# ---- 3. tunggu SSH ----
# VM dibuat ulang = host key baru; known_hosts lama membuat ssh gagal diam-diam
ssh-keygen -R "$EXPECTED_IP" >/dev/null 2>&1 || true
log "Menunggu SSH di $EXPECTED_IP"
READY=0
for _ in $(seq 1 96); do
  if ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 \
      "$CIUSER@$EXPECTED_IP" true 2>/dev/null; then READY=1; break; fi
  sleep 5
done
[[ $READY -eq 1 ]] || die "SSH belum aktif setelah 4 menit. Cek console: qm terminal $VMID"

# ---- 4. bootstrap di dalam VM ----
RUNNER_VER=$(curl -fsSL -o /dev/null -w '%{url_effective}' https://github.com/actions/runner/releases/latest \
  | grep -oE 'v[0-9]+\.[0-9]+\.[0-9]+' | head -1 | tr -d v)
[[ -n "$RUNNER_VER" ]] || die "tidak bisa menentukan versi GitHub runner"
log "Versi GitHub runner: $RUNNER_VER"

log "Bootstrap VM (Node 22 + PM2 + repo + runner)"
ssh -o StrictHostKeyChecking=accept-new "$CIUSER@$EXPECTED_IP" \
  "APP_DIR='$APP_DIR' IP='$EXPECTED_IP' REPO_URL='$REPO_URL' \
   RUNNER_REG_TOKEN='$RUNNER_REG_TOKEN' RUNNER_VER='$RUNNER_VER' \
   REPO_SLUG='$REPO_SLUG' GIST_KEY_URL='$GIST_KEY_URL' RUNNER_LABEL='$RUNNER_LABEL' \
   bash -s" <<'REMOTE'
set -euo pipefail
sudo apt-get update -qq
sudo apt-get install -y -qq git curl ca-certificates xz-utils

# Node 22 dari tarball resmi (bebas ketergantungan repos distro)
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -dv -f2 | cut -d. -f1)" -lt 22 ]]; then
  NV=$(curl -fsSL https://nodejs.org/dist/latest-v22.x/ \
    | grep -oE 'node-v22\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz' | head -1)
  curl -fsSL "https://nodejs.org/dist/latest-v22.x/$NV" -o /tmp/node.tar.xz
  sudo tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
  rm -f /tmp/node.tar.xz
fi
echo "node: $(node -v)"
sudo npm i -g pm2 >/dev/null 2>&1

sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER:$USER" "$APP_DIR"
if [[ ! -d "$APP_DIR/.git" ]]; then
  git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"
git fetch --prune origin
git reset --hard origin/main

if [[ ! -f .env ]]; then
  cp .env.example .env
  KEY=$(openssl rand -hex 32)
  sed -i "s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=\"$KEY\"|" .env
  sed -i "s|^PUBLIC_BASE_URL=.*|PUBLIC_BASE_URL=\"http://$IP:3000\"|" .env
  echo "  .env dibuat: ENCRYPTION_KEY random, PUBLIC_BASE_URL=http://$IP:3000"
  echo "  Isi manual nanti: ADMIN_PASSWORD dan kredensial OAuth."
fi

npm ci
npx prisma migrate deploy
npm run build

if pm2 describe autopost-hub >/dev/null 2>&1; then
  pm2 restart autopost-hub --update-env
else
  pm2 start npm --name autopost-hub -- start
fi
pm2 save
sudo pm2 startup systemd -u "$USER" --hp "/home/$USER" >/dev/null 2>&1 || true

# Deploy key (untuk akses debug dari mesin pemilik, tidak dipakai CI)
mkdir -p ~/.ssh && chmod 700 ~/.ssh
touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
if ! grep -q "autopost-deploy" ~/.ssh/authorized_keys 2>/dev/null; then
  curl -fsSL "$GIST_KEY_URL" >> ~/.ssh/authorized_keys
fi

# GitHub self-hosted runner (deploy otomatis saat push)
if [[ ! -f "$HOME/actions-runner/.runner" ]]; then
  mkdir -p "$HOME/actions-runner" && cd "$HOME/actions-runner"
  curl -fsSL "https://github.com/actions/runner/releases/download/v$RUNNER_VER/actions-runner-linux-x64-$RUNNER_VER.tar.gz" -o runner.tgz
  tar xzf runner.tgz
  ./config.sh --unattended --url "https://github.com/$REPO_SLUG" \
    --token "$RUNNER_REG_TOKEN" --labels "$RUNNER_LABEL" --name "autopost-hub-vm"
  cd "$HOME/actions-runner"
  sudo ./svc.sh install "$USER"
  sudo ./svc.sh start
fi
REMOTE

# ---- 5. verifikasi dari host ----
log "Verifikasi aplikasi"
sleep 3
curl -fsS "http://$EXPECTED_IP:3000/login" >/dev/null || die "aplikasi belum membalas di http://$EXPECTED_IP:3000"

cat <<DONE

=== SELESAI ===
  VM       : $VMID ($VM_NAME) - $EXPECTED_IP
  App      : http://$EXPECTED_IP:3000/login
  Folder   : $APP_DIR
  Runner   : GitHub self-hosted, label '$RUNNER_LABEL'

  Berikutnya:
  1. ssh $CIUSER@$EXPECTED_IP  ->  nano $APP_DIR/.env
     isi ADMIN_PASSWORD + kredensial OAuth, lalu: pm2 restart autopost-hub --update-env
  2. push ke main -> deploy otomatis jalan di runner VM ini.
DONE
