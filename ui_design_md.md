# UI_DESIGN.md — Spesifikasi Antarmuka & Pengalaman Pengguna (UI/UX)

## 1. Gaya Visual & Tema
- **Estetika:** Modern SaaS Dashboard (gaya Linear / Vercel / Repliz) dengan tata letak bersih, border halus (`1px`), dan hierarki tipografi yang tegas.
- **Dual Theme (Wajib):** Mendukung **Light Mode** (`bg-slate-50`, kartu `bg-white`, border `border-slate-200`) dan **Dark Mode** (`bg-zinc-950`, kartu `bg-zinc-900`, border `border-zinc-800`) dengan sakelar toggle di bagian bawah sidebar dan header atas.
- **Identitas Warna Platform:**
  - **Instagram:** Pink/Rose (`#E1306C`)
  - **Facebook:** Biru (`#1877F2`)
  - **TikTok:** Hitam/Cyan-Rose accent
  - **YouTube Shorts:** Merah (`#FF0000`)

## 2. Navigasi Utama (Sidebar Kiri)
1. **Workspace Switcher (Dropdown atas):** Memilih konteks tampilan (*Semua Kantor (Hub)*, *Kantor 1 — Utama*, *Kantor 2 — Keekopi*, *Kantor 3 — Law Firm*).
2. **Menu Utama:**
   - `Dashboard & Antrean` (`/`)
   - `Compose & Jadwalkan` (`/compose`)
   - `Workspaces & API Token` (`/workspaces`)
   - `Koneksi Sosmed OAuth` (`/workspaces/[id]/connections`)
3. **Footer Sidebar:** Toggle **Light / Dark Mode**.

## 3. Detail 4 Halaman Utama

### Halaman 1: Dashboard & Antrean (`/`)
- **Baris Statistik (4 Kartu):** Total Antrean (`PENDING`), Sukses Tayang (`COMPLETED`), Gagal/Perlu Retry (`FAILED`), dan Jumlah Kantor Terhubung.
- **Filter Bar:** Filter berdasarkan **Workspace** dan **Platform** (`Semua`, `Instagram`, `Facebook`, `TikTok`, `YouTube`).
- **Tabel Jadwal & Riwayat:**
  - Kolom: Thumbnail Media (ikon Play jika video), Judul & Preview Caption, Workspace, Lencana Platform & Status masing-masing, Jadwal Tayang, dan Aksi (**Inspeksi Media**).
- **Modal Inspeksi Media & Log (`MediaPlayerModal`):**
  - Menampilkan **pemutar video HTML5 lengkap** (`Play/Pause`, `Mute/Unmute`, timeline scrubber) jika konten berupa video, atau **gambar resolusi penuh** (dengan fitur zoom) jika konten berupa foto, agar user bisa memverifikasi isi konten sebelum/sesudah tayang.
  - Menampilkan tab **Verifikasi Media & Detail** (detail sukses/error tiap platform + tombol **Retry** jika gagal) dan tab **JSON Payload API Agen**.

### Halaman 2: Compose & Jadwalkan (`/compose`)
Tata letak **3 Kolom (Sumber Media, Detail & Jadwal, Live 9:16 Mobile Preview)**:
- **Kolom 1 (Sumber Media):**
  - Area **Drag & Drop Upload Media** (mendukung `.mp4`, `.mov`, `.jpg`, `.png` dari komputer lokal dengan preview instan via `URL.createObjectURL`) serta opsi preset bawaan.
- **Kolom 2 (Detail & Jadwal Publikasi):**
  - Dropdown pilih **Workspace Target** (Kantor 1 / 2 / 3).
  - Input **Judul** (dengan penghitung karakter max 90/100 untuk YT Shorts) & textarea **Caption / Hashtag**.
  - Toggle tombol pilih platform tujuan: **Instagram**, **Facebook**, **TikTok**, **YouTube Shorts** (bisa pilih satu atau semua sekaligus).
  - Pemilih waktu: **Publish Sekarang** atau **Jadwalkan Tanggal & Jam**.
- **Kolom 3 (Live Mobile Preview 9:16):**
  - Bingkai ponsel vertikal (rasio 9:16) dengan **tab switcher tampilan platform** (`IG Reels`, `FB Reels`, `TikTok`, `YT Shorts`) yang merender overlay UI khas masing-masing platform di atas pemutar video/foto interaktif.

### Halaman 3: Workspaces & API Token (`/workspaces`)
- Grid kartu untuk setiap kantor (*Kantor 1*, *Kantor 2*, *Kantor 3*) + tombol **+ Tambah Kantor Baru**.
- Kartu atas menampilkan **Uploader Base URL** dengan tombol **Copy Base URL**.
- Setiap kartu kantor menampilkan: Nama kantor, divisi, status koneksi agen AI, input **Integration API Token** (dengan tombol *Show/Hide*, *Copy Token*, dan *Regenerate Token*), serta sakelar aktif/nonaktif (`isActive`).

### Halaman 4: Koneksi Sosmed OAuth (`/workspaces/[id]/connections`)
- Selector kantor di bagian atas untuk berpindah antar-workspace.
- **4 Kartu Koneksi Platform** (Instagram, Facebook, TikTok, YouTube Shorts):
  - Menampilkan status badge (`Connected`, `Expiring Soon`, `Disconnected`), nama akun (`@username` / Nama Page), masa berlaku token, tombol utama **Connect / Reconnect OAuth**, dan tombol **Test Koneksi**.