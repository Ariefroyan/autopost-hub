# PRD: AutoPost Hub — Multi-Workspace Social Media Auto-Uploader

## 1. Ringkasan Produk
**AutoPost Hub** adalah aplikasi web *self-hosted* untuk menjadwalkan dan mempublikasikan konten video pendek (9:16) dan foto secara paralel ke **Instagram Reels**, **Facebook (Reels & Feed)**, **TikTok**, dan **YouTube Shorts**.

Aplikasi ini menggunakan arsitektur **Multi-Workspace (Multi-Kantor)** agar 1 instansi AutoPost Hub bisa dipakai oleh beberapa instansi **Kantor AI Virtual** (contoh: Kantor 1 — Utama, Kantor 2 — Keekopi, Kantor 3 — Law Firm) melalui API Token unik masing-masing kantor.

## 2. Tech Stack Wajib
- **Framework:** Next.js 15+ (App Router, TypeScript)
- **Styling:** Tailwind CSS + Lucide React Icons
- **Database:** SQLite + Prisma ORM
- **Scheduler:** `node-cron` (berjalan setiap 1 menit di dalam proses server)
- **SDK Platform:** `googleapis` (YouTube Data API v3), native `fetch` (Meta Graph API untuk IG & FB, TikTok Content Posting API v2)

## 3. Skema Database (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model Workspace {
  id          String          @id @default(cuid())
  name        String          // Contoh: "Kantor 1 — Utama"
  description String?
  apiToken    String          @unique // Contoh: "upl_live_k1_..."
  isActive    Boolean         @default(true)
  accounts    SocialAccount[]
  posts       ScheduledPost[]
  createdAt   DateTime        @default(now())
}

model SocialAccount {
  id           String    @id @default(cuid())
  workspaceId  String
  workspace    Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  platform     String    // "INSTAGRAM" | "FACEBOOK" | "TIKTOK" | "YOUTUBE"
  accountName  String?   // Contoh: "@brand_official"
  platformId   String?   // IG Business ID / Facebook Page ID / YT Channel ID
  accessToken  String    // Wajib terenkripsi AES-256-GCM
  refreshToken String?   // Wajib terenkripsi AES-256-GCM
  expiresAt    DateTime?
  updatedAt    DateTime  @updatedAt

  @@unique([workspaceId, platform])
}

model ScheduledPost {
  id            String    @id @default(cuid())
  workspaceId   String
  workspace     Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  title         String
  caption       String
  mediaType     String    @default("VIDEO") // "VIDEO" | "IMAGE"
  mediaFileName String    // Nama file di /public/uploads
  platforms     String    // Dipisah koma: "INSTAGRAM,FACEBOOK,TIKTOK,YOUTUBE"
  scheduledAt   DateTime
  status        String    @default("PENDING") // "PENDING" | "PROCESSING" | "COMPLETED" | "PARTIAL_FAILED" | "FAILED"
  platformLogs  String?   // JSON log hasil per platform
  createdBy     String    @default("MANUAL") // "MANUAL" | "AI_AGENT"
  createdAt     DateTime  @default(now())
}
```

## 4. Kontrak API Integrasi (Untuk Kantor AI Virtual)
Semua endpoint di bawah `/api/integration/*` wajib mengecek header:
`Authorization: Bearer <workspace.apiToken>`

### A. `GET /api/integration/verify`
Dipanggil saat tombol **"Connect"** ditekan di Settings Kantor AI.
- **Response `200 OK`:**
```json
{
  "connected": true,
  "workspaceId": "clx...",
  "workspaceName": "Kantor 1 — Utama",
  "connectedPlatforms": [
    { "platform": "INSTAGRAM", "accountName": "@akun_kantor1", "status": "ACTIVE" },
    { "platform": "FACEBOOK", "accountName": "Page Kantor 1", "status": "ACTIVE" },
    { "platform": "TIKTOK", "accountName": "@tiktok_kantor1", "status": "ACTIVE" },
    { "platform": "YOUTUBE", "accountName": "Channel Kantor 1", "status": "ACTIVE" }
  ]
}
```

### B. `POST /api/integration/publish`
Dipanggil oleh AI Agent divisi Marketing (Hermes/OpenClaw) untuk menjadwalkan atau mempublikasikan konten.
- **Content-Type:** `multipart/form-data`
  - `file`: File binary video/gambar (`.mp4` / `.jpg` / `.png`)
  - `title`: String (Judul video)
  - `caption`: String (Deskripsi & hashtag)
  - `platforms`: JSON Array string, misal `["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE"]`
  - `scheduledAt`: ISO 8601 DateTime string (opsional; jika kosong, jadwalkan segera `now()`)
- **Response `201 Created`:**
```json
{
  "success": true,
  "jobId": "clx_job_123",
  "workspaceName": "Kantor 1 — Utama",
  "status": "PENDING",
  "scheduledAt": "2026-11-25T19:00:00.000Z",
  "publicMediaUrl": "https://uploader.domainkamu.com/uploads/1732500000-promo.mp4"
}
```

### C. `GET /api/integration/jobs/[id]`
Dipanggil agen untuk mengecek hasil eksekusi unggahan per platform.

## 5. Logika Uploader 4 Platform
- **Instagram Reels:** `POST /{ig_user_id}/media` (`media_type: REELS`, `video_url`) $\rightarrow$ polling status `FINISHED` $\rightarrow$ `POST /{ig_user_id}/media_publish`.
- **Facebook Reels:** `POST /{page_id}/video_reels` (init session $\rightarrow$ upload URL/binary $\rightarrow$ finish & publish).
- **TikTok:** `POST https://open.tiktokapis.com/v2/post/publish/video/init/` (`source: "PULL_FROM_URL"`, `video_url`).
- **YouTube Shorts:** Upload stream langsung dari disk lokal via `googleapis` (`youtube.videos.insert`), otomatis menambahkan `#Shorts` pada title/description jika belum ada.
- **Auto-Cleanup:** File di `/public/uploads` hanya dihapus jika seluruh platform target berstatus `SUCCESS`. Jika ada yang gagal (`PARTIAL_FAILED`), pertahankan file agar tombol **Retry** dapat mengulang upload khusus platform yang gagal.