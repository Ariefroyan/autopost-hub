# Uji 1 Komentar Facebook (end-to-end)

Tujuan: membuktikan rantai **connect → komentar masuk → draft → balas** tanpa menyentuh kode.

Perkiraan waktu: 15 menit. Semua langkah di browser, kecuali yang ditandai terminal.

## 1. Connect Page

1. Buka `https://autopost.royan.my.id/login`, masuk.
2. Sidebar → **Koneksi Sosmed OAuth**.
3. Klik **Hubungkan Akun Baru → Facebook**, setujui izin, pilih Page yang mau dipakai.
4. Kembali ke halaman Koneksi: kartu Page muncul dengan nama + `platformId`.
5. Klik **Test Koneksi** → harus `200` dan menampilkan nama Page. Kalau `502`, token belum menyimpan izin `pages_*`; ulangi connect.

## 2. Pastikan webhook sudah berlangganan

Di Meta App → **Webhooks**:

- Callback URL: `https://autopost.royan.my.id/api/webhooks/meta`
- Verify Token: nilai `META_VERIFY_TOKEN` di `/opt/autopost-hub/.env` (48 karakter hex)
- Object **Page** → subscribe field **`feed`**
- Object **Instagram** (bila dipakai) → subscribe **`comments`** dan **`messages`**

Klik **Verify and Save**. Meta akan memanggil `GET /api/webhooks/meta`; server menjawab `200` bila token cocok, `403` bila tidak.

## 3. Buat komentar uji

1. Buka postingan Page tersebut di Facebook **sebagai akun pribadi** (bukan Page).
2. Tulis komentar yang butuh jawaban berbasis fakta, misalnya:
   > Jam buka kantornya sampai jam berapa ya?
3. Tunggu ±10 detik (Meta mengirim event dengan sedikit jeda).

## 4. Cek inbox

1. Sidebar → **Inbox & Balasan**.
2. Item baru harus muncul dengan status `NEW`, platform `FACEBOOK`, author nama kamu.
3. Buka **Konteks posting** — isinya caption postingan. Ini satu-satunya bahan yang boleh dipakai AI.

## 5. Buat draft dan kirim

1. Pilih mode balas dulu di **Pengaturan AI** → workspace yang dipakai:
   - `TEMPLATE` → cepat, deterministik, gratis.
   - `AI` → pilih provider yang sudah ditambahkan lalu **Tes** dulu.
2. Di Inbox klik **Buat Draft**.
   - Bila AI menilai konteks tidak cukup, item pindah ke `ESCALATED` dan **tidak ada pesan terkirim** — itu perilaku yang benar.
3. Periksa teks di kotak balasan, edit bila perlu.
4. Klik **Kirim** → status jadi `SENT`, dan balasan muncul di bawah komentar pada Facebook.

## 6. Kalau gagal

| Gejala | Arti | Tindakan |
|---|---|---|
| Item tidak pernah muncul | Webhook belum berlangganan field `feed`, atau Page belum terhubung di app | Ulangi langkah 2; cek `pm2 logs autopost-hub` untuk baris `[api]` |
| `401 Signature webhook tidak valid` | `FACEBOOK_APP_SECRET` di `.env` beda dengan app | Samakan secret lalu `pm2 restart autopost-hub --update-env` |
| Kirim → `Meta Graph 400 (#200)` | Token tidak punya izin balas komentar | Connect ulang Page; bila tetap gagal, izin `pages_manage_engagements` perlu App Review |
| Kirim → `Meta Graph 400 (#190)` | Token kedaluwarsa/dicabut | Koneksi → **Hapus Akun**, lalu connect ulang |
| `Balasan otomatis TIKTOK belum didukung` | TikTok tidak punya API balasan komentar | Gunakan **Eskalasi ke Staf** |
