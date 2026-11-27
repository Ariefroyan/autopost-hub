# AutoPost Hub

Multi-workspace social media auto-uploader untuk Instagram Reels, Facebook, TikTok, dan YouTube Shorts.

## Stack

- Next.js 16 (App Router, TypeScript) + Tailwind CSS
- Prisma ORM + SQLite
- `googleapis`, `node-cron` (Tahap 3), `lucide-react`

## Setup

```bash
npm install
cp .env.example .env   # isi ENCRYPTION_KEY + ADMIN_PASSWORD
npx prisma migrate dev
npm run db:seed
npm run dev
```

`ENCRYPTION_KEY` dibuat dengan:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run db:seed` | Seed 3 workspace awal (aman dijalankan berulang) |
| `npm run db:studio` | Prisma Studio |
| `npm run check:crypto` | Self-check AES-256-GCM roundtrip |
| `npm run check:worker` | Self-check status worker + tag `#Shorts` + state OAuth |
| `npm run smoke` | Smoke test pra-deploy ke server yang sedang hidup (lihat bawah) |

## Login Admin

Set `ADMIN_PASSWORD` di `.env`. Semua halaman dan API internal langsung minta login
(`/login`, cookie sesi 7 hari, HMAC-SHA256 pakai turunan `ENCRYPTION_KEY`).

| Tanpa sesi | Hasil |
| --- | --- |
| Halaman (`/`, `/compose`, …) | redirect ke `/login` |
| `/api/workspaces`, `/api/posts`, … | `401` |
| `/api/integration/*` | tetap jalan (Bearer workspace token) |
| `/api/uploads/*`, `/api/auth/*`, `/api/login` | tetap publik |

`ADMIN_PASSWORD` kosong = mode development tanpa login (ada peringatan di log
saat `NODE_ENV=production`). Isi sebelum server menghadap internet.

## Deploy ke VM Proxmox (GitHub Actions, self-hosted runner)

Setiap push ke `main` memicu `.github/workflows/deploy.yml`. Job berjalan di
self-hosted runner berlabel `autopost` yang terpasang **di dalam VM**, jadi tidak
butuh secret SSH dari luar: `git reset --hard origin/main`, `npm ci`,
`prisma migrate deploy`, `npm run build`, lalu `pm2 restart`.

Setup sekali (dari Windows, file `scripts/proxmox-create-vm.sh` dipipe ke host PVE):

```powershell
Get-Content -Raw -LiteralPath "scripts\proxmox-create-vm.sh" | ssh root@<ip-pve> "bash -s"
```

Script menghapus VM lama (default VMID 105), membuat VM Ubuntu 24.04 (2 vCPU,
4 GB, 32 GB, static IP 192.168.1.62), meng-install Node 22 + PM2, clone repo,
migrate + build + start, dan mendaftarkan runner GitHub. Token pendaftaran runner
berlaku 1 jam — ambil ulang bila lewat: `gh api -X POST repos/<owner>/<repo>/actions/runners/registration-token --jq .token`.

Isi `.env` di VM untuk kredensial nyata:

```bash
ssh ubuntu@192.168.1.62
nano /opt/autopost-hub/.env    # ADMIN_PASSWORD + kredensial OAuth
pm2 restart autopost-hub --update-env
```

## Smoke Test Pra-Deploy

Jalankan setelah `npm run build`, terhadap server produksi lokal:

```bash
# terminal 1
$env:ADMIN_PASSWORD="uji-admin-123"; npm start -- -p 3100

# terminal 2
npm run smoke
```

`scripts/smoke-test.cjs` mengecek 50 hal: gerbang login, semua halaman, HTTP Range
media, CRUD workspace + regenerate token, publish agent (terjadwal & langsung),
isolasi antar workspace, pembatalan jadwal, guard YouTube+gambar, eksekusi worker,
dan retry. Data uji dibersihkan sendiri di akhir.

Ganti base URL/password lewat env: `SMOKE_BASE`, `SMOKE_PASSWORD`.

## Status Tahap

- **Tahap 1 (selesai):** database, seed, seluruh UI (dashboard, compose, workspaces, connections), Light/Dark Mode.
- **Tahap 2 (selesai):** semua halaman baca/tulis SQLite, upload media, retry, endpoint integrasi publik.
- **Tahap 3 (selesai):** OAuth 4 platform, token manager auto-refresh, uploader 4 platform, cron worker paralel.
- **Pengerasan (selesai):** login admin, worker hormati workspace nonaktif, pemulihan jadwal `PROCESSING` macet, batalkan jadwal `PENDING`, guard YouTube+gambar, index query, Range clamp.

## API Internal (dipakai UI)

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| `GET` | `/api/workspaces` | Daftar workspace |
| `POST` | `/api/workspaces` | Buat workspace + token otomatis |
| `PATCH` | `/api/workspaces/[id]` | `toggle` aktif/nonaktif atau `regenerate` token |
| `POST` | `/api/posts` | `multipart/form-data` → simpan media + jadwal |
| `DELETE` | `/api/posts/[id]` | Batalkan jadwal `PENDING` (hapus media juga) |
| `POST` | `/api/posts/[id]/retry` | Kembalikan jadwal `FAILED`/`PARTIAL_FAILED` ke antrean |
| `GET` | `/api/uploads/[...path]` | Serve media runtime (dengan dukungan HTTP Range) |

## API Integrasi (Kantor AI Virtual)

Autentikasi: `Authorization: Bearer <workspace.apiToken>`.

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| `GET` | `/api/integration/verify` | Validasi token + daftar platform terhubung |
| `POST` | `/api/integration/publish` | Publish media (multipart: `file`, `title`, `caption`, `platforms`, `scheduledAt`) |
| `GET` | `/api/integration/jobs/[id]` | Status satu job |

```bash
curl -X POST http://localhost:3000/api/integration/publish \
  -H "Authorization: Bearer upl_live_k1_..." \
  -F "file=@reels.mp4;type=video/mp4" \
  -F "title=Promo Kopi Susu" \
  -F "caption=Diskon 20% hari ini #kopi" \
  -F 'platforms=["INSTAGRAM","TIKTOK"]'
```

**Isolasi workspace:** `POST /publish` mengabaikan `workspaceId` di body — data selalu masuk ke workspace pemilik token. `GET /jobs/[id]` memakai `findFirst({ id, workspaceId })` sehingga job milik workspace lain balas `404`, bukan `403` (tidak membocorkan keberadaan job).

**Media:** file disimpan di `public/uploads/`, maksimal 100 MB, hanya `.mp4`, `.mov`, `.jpg`, `.jpeg`, `.png`. URL publik yang dikembalikan memakai `/api/uploads/<file>` karena Next production tidak melayani file yang ditambahkan setelah build.

`GET /jobs/[id]` mengembalikan `publicMediaUrl: null` kalau file sudah dihapus setelah sukses, jadi AI agent tidak menembak URL mati.

IG/FB/TikTok menarik media sendiri lewat URL, jadi `PUBLIC_BASE_URL` harus URL yang bisa diakses internet. Kalau masih `localhost`/kosong, publish ke ketiga platform itu ditolak dengan pesan jelas alih-alih mengunggah URL yang tidak bisa dijangkau provider. YouTube tidak terpengaruh (upload langsung dari disk).

## OAuth Platform (Tahap 3)

Redirect URI yang harus didaftarkan di dashboard tiap provider:

```
http://localhost:3000/api/auth/instagram
http://localhost:3000/api/auth/facebook
http://localhost:3000/api/auth/tiktok
http://localhost:3000/api/auth/youtube
```

Kredensial diisi di `.env` (`INSTAGRAM_APP_ID/SECRET`, `FACEBOOK_APP_ID/SECRET`,
`TIKTOK_CLIENT_KEY/SECRET`, `GOOGLE_CLIENT_ID/SECRET`). Jika belum diisi, tombol
Connect akan kembali ke halaman Connections dengan pesan `?error=...` — aplikasi tetap jalan.

- **State CSRF**: payload `workspaceId + platform + nonce + exp` ditandatangani HMAC-SHA256
  dan disimpan juga di cookie `httpOnly`; callback wajib cocok dengan cookie.
- **Penyimpanan token**: `accessToken`/`refreshToken` selalu masuk SQLite dalam bentuk
  AES-256-GCM (`iv.tag.ciphertext`), tidak pernah plaintext.
- **Auto-refresh**: `src/lib/tokenManager.ts` memperbarui token 5 menit sebelum kedaluwarsa
  (IG `ig_refresh_token`, FB ambil ulang page token, TikTok `refresh_token`, Google OAuth2).

## Worker & Uploader

- `src/instrumentation.ts` menyalakan `src/lib/cronWorker.ts` (guard `globalThis`, hanya nodejs runtime).
- Jadwal `* * * * *`: ambil `PENDING` dengan `scheduledAt <= now`, klaim dengan
  `updateMany(status: "PENDING")` agar tidak dobel proses, lalu eksekusi paralel
  (`Promise.allSettled`, maksimal 20 post per tick).
- Status akhir: `COMPLETED` (semua sukses), `PARTIAL_FAILED` (sebagian), `FAILED` (semua gagal).
- Workspace `isActive: false` dilewati — jadwalnya tetap `PENDING` sampai workspace diaktifkan lagi.
- Saat boot, jadwal `PROCESSING` yang lebih tua dari 15 menit dipulihkan jadi `FAILED` (sisa crash/restart) agar tidak macet selamanya.
- File di `public/uploads/` dihapus bila semua platform target sukses; kalau ada yang gagal, file dipertahankan untuk Retry. Nama file unik per post, jadi tidak ada file bersama.
- Jadwal `PENDING` bisa dibatalkan dari modal detail (atau `DELETE /api/posts/[id]`); media ikut dihapus.
- YouTube otomatis menambahkan `#Shorts` ke judul dan deskripsi (tidak dobel kalau sudah ada). YouTube Shorts hanya menerima video — kombinasi gambar + YouTube ditolak di UI dan di API.
- `PUBLIC_BASE_URL` wajib diset di produksi: IG/FB/TikTok menarik media lewat URL publik.

## Akun Seed

| Kantor | API Token |
| --- | --- |
| Kantor 1 — Utama | `upl_live_k1_908ef665bbb2197924b6556a` |
| Kantor 2 — Keekopi | `upl_live_k2_b1a099cae671f8ef82c83eff` |
| Kantor 3 — Law Firm | `upl_live_k3_4f685f45d59ee9eb2832f0ad` |
