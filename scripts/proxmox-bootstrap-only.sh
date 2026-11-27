#!/usr/bin/env bash
# Bootstrap-only: tahap 4 dari installer, dijalankan pada VM yang SUDAH hidup.
# Dipanggil dari host PVE: bash /tmp/autopost-bootstrap.sh
set -euo pipefail

VM_USER=ubuntu
VM_IP=192.168.1.62
APP_DIR=/opt/autopost-hub
REPO_URL=https://github.com/Ariefroyan/autopost-hub.git
GIST_KEY_URL=https://gist.githubusercontent.com/Ariefroyan/90858ac3587c9ea2655d5c6d3e5b3677/raw/pve_deploy.pub
RUNNER_REG_TOKEN=BPZXM53FBRE6SGKPIO6D4XDLBIDL4
REPO_SLUG=Ariefroyan/autopost-hub
RUNNER_LABEL=autopost

RUNNER_VER=$(curl -fsSL -o /dev/null -w '%{url_effective}' https://github.com/actions/runner/releases/latest \
  | grep -oE 'v[0-9]+\.[0-9]+\.[0-9]+' | head -1 | tr -d v)
[[ -n "$RUNNER_VER" ]] || { echo "FATAL: tidak bisa menentukan versi runner"; exit 1; }
echo "Versi GitHub runner: $RUNNER_VER"

ssh -o StrictHostKeyChecking=accept-new "$VM_USER@$VM_IP" \
  "APP_DIR='$APP_DIR' IP='$VM_IP' REPO_URL='$REPO_URL' \
   RUNNER_REG_TOKEN='$RUNNER_REG_TOKEN' RUNNER_VER='$RUNNER_VER' \
   REPO_SLUG='$REPO_SLUG' GIST_KEY_URL='$GIST_KEY_URL' RUNNER_LABEL='$RUNNER_LABEL' \
   bash -s" <<'REMOTE'
set -euo pipefail
sudo apt-get update -qq
sudo apt-get install -y -qq git curl ca-certificates xz-utils

# Node 22 dari tarball resmi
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

# Deploy key untuk akses debug dari mesin pemilik
mkdir -p ~/.ssh && chmod 700 ~/.ssh
touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
if ! grep -q "autopost-deploy" ~/.ssh/authorized_keys 2>/dev/null; then
  curl -fsSL "$GIST_KEY_URL" >> ~/.ssh/authorized_keys
fi

# GitHub self-hosted runner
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

echo "Verifikasi aplikasi..."
sleep 3
curl -fsS "http://$VM_IP:3000/login" >/dev/null || { echo "FATAL: app belum membalas"; exit 1; }

cat <<DONE

=== SELESAI ===
  App    : http://$VM_IP:3000/login
  Folder : $APP_DIR
  Runner : label '$RUNNER_LABEL' terpasang di VM
DONE
