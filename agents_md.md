# AGENTS.md — Instruksi Pengerjaan untuk OpenCode

Baca **`PRD.md`** dan **`UI_DESIGN.md`** sebelum menulis kode apa pun. Ikuti aturan teknis dan urutan fase di bawah ini secara ketat.

## 1. Struktur Folder Proyek
```text
src/
├── app/
│   ├── (dashboard)/
│   │   ├── layout.tsx                      # Sidebar, Workspace Switcher, Light/Dark Mode
│   │   ├── page.tsx                        # Dashboard, filter, tabel antrean, modal inspeksi
│   │   ├── compose/page.tsx                # Form editor + Live 9:16 Mobile Preview
│   │   └── workspaces/
│   │       ├── page.tsx                    # Manajemen Workspace & API Token
│   │       └── [id]/connections/page.tsx   # Pengaturan OAuth 4 platform per Workspace
│   └── api/
│       ├── auth/[platform]/                # OAuth login & callback (instagram, facebook, tiktok, youtube)
│       ├── workspaces/                     # CRUD Workspace & regenerate token
│       ├── posts/                          # Upload media lokal, list jadwal, retry post
│       └── integration/                    # Bearer-Token API untuk Kantor AI Virtual
│           ├── verify/route.ts
│           ├── publish/route.ts
│           └── jobs/[id]/route.ts
├── components/
│   ├── MediaPlayerModal.tsx
│   ├── MobilePreview916.tsx
│   └── ThemeProvider.tsx
└── lib/
    ├── prisma.ts
    ├── crypto.ts                           # AES-256-GCM encrypt/decrypt token
    ├── tokenManager.ts                     # Cek & auto-refresh OAuth token
    ├── cronWorker.ts                       # Scheduler node-cron + Promise.allSettled
    └── platforms/
        ├── instagram.ts
        ├── facebook.ts
        ├── tiktok.ts
        └── youtube.ts
```

## 2. Aturan Wajib
1. **Keamanan Token:** Semua `accessToken` dan `refreshToken` wajib dienkripsi menggunakan `src/lib/crypto.ts` (`ENCRYPTION_KEY`) sebelum masuk ke SQLite.
2. **Validasi Multi-Workspace:** Endpoint `/api/integration/*` wajib mengecek `Authorization: Bearer <apiToken>` dan memastikan data hanya tersimpan ke `workspaceId` milik token tersebut.
3. **Pemutar Media Asli:** Gunakan tag HTML5 `<video>` dengan kontrol interaktif (`Play/Pause`, `Mute/Unmute`, timeline scrubber) dan `<img>` dengan fitur zoom agar user dapat memverifikasi video dan foto baik di halaman `/compose` maupun di `MediaPlayerModal`.
4. **Resiliensi Eksekusi:** Gunakan `Promise.allSettled()` saat mempublikasikan ke beberapa platform sekaligus dan simpan detail hasilnya ke `platformLogs`.
5. **Anti-Duplikasi Cron:** Gunakan flag global `globalThis.__cronStarted` saat menjalankan `node-cron` agar tidak terjadi eksekusi ganda saat Next.js reload.

## 3. Urutan Kerja Bertahap
Kerjakan satu fase dalam satu waktu dan pastikan tidak ada error TypeScript (`npx tsc --noEmit`):
- **Tahap 1 (Database & UI):** Setup Prisma SQLite, seed 3 workspace awal (*Kantor 1 — Utama*, *Kantor 2 — Keekopi*, *Kantor 3 — Law Firm*), dan bangun seluruh halaman UI sesuai `UI_DESIGN.md` dengan dukungan penuh Light/Dark Mode.
- **Tahap 2 (Backend & API Kantor AI):** Sambungkan UI ke database, buat endpoint upload file ke `public/uploads`, dan implementasikan `/api/integration/verify`, `/api/integration/publish`, serta `/api/integration/jobs/[id]`.
- **Tahap 3 (OAuth & Worker 4 Platform):** Implementasikan OAuth callback, `tokenManager.ts`, uploader untuk Instagram, Facebook, TikTok, dan YouTube Shorts, serta `cronWorker.ts`.