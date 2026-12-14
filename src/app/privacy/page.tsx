import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — AutoPost Hub (KANOTR AI)",
  description:
    "Kebijakan privasi AutoPost Hub / KANOTR AI: data apa yang diproses, tujuannya, penyimpanan, dan hak pengguna.",
};

const UPDATED = "14 Desember 2026";
const CONTACT = "autopost@royan.my.id";

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-12 text-slate-800 dark:text-zinc-200">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
        AutoPost Hub · KANOTR AI
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-zinc-50">Kebijakan Privasi</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Terakhir diperbarui: {UPDATED}</p>

      <div className="mt-8 space-y-7 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">1. Tentang layanan ini</h2>
          <p className="mt-2">
            AutoPost Hub (dikelola oleh KANOTR AI) adalah alat internal untuk menjadwalkan dan
            mempublikasikan video pendek serta foto ke akun Instagram, Facebook Page, TikTok, dan
            YouTube Shorts milik pengguna sendiri. Aplikasi berjalan pada server yang dikelola
            sendiri di <span className="font-medium">https://autopost.royan.my.id</span>.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">2. Data yang diproses</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <span className="font-medium">Token OAuth</span> (access token dan refresh token) dari
              Instagram, Facebook, TikTok, dan Google/YouTube. Token disimpan terenkripsi
              (AES-256-GCM) dan hanya dipakai untuk memanggil API platform atas nama akun yang
              menghubungkannya.
            </li>
            <li>
              <span className="font-medium">Identitas akun platform</span> yang diperlukan untuk
              menampilkan daftar akun terhubung: ID halaman/channel, nama tampilan akun.
            </li>
            <li>
              <span className="font-medium">Konten yang dijadwalkan</span>: judul, caption, berkas
              media (video/gambar), waktu publikasi, dan status publikasi.
            </li>
            <li>
              <span className="font-medium">Data teknis minimal</span>: cookie sesi login admin
              (ditandatangani HMAC, berlaku 7 hari). Kami tidak memasang cookie iklan atau pelacak
              pihak ketiga.
            </li>
          </ul>
          <p className="mt-2">
            Kami tidak meminta, mengumpulkan, atau menyimpan password akun Facebook, Instagram,
            TikTok, maupun Google. Otorisasi dilakukan lewat halaman resmi masing-masing platform.
          </p>
          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left dark:border-zinc-800">
                <th className="py-1.5 pr-3 font-semibold">Platform</th>
                <th className="py-1.5 font-semibold">Izin yang diminta saat menghubungkan akun</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <tr className="border-b border-slate-100 dark:border-zinc-900">
                <td className="py-1.5 pr-3">Facebook Page</td>
                <td className="py-1.5">
                  <code>pages_show_list</code>, <code>pages_read_engagement</code>,{" "}
                  <code>pages_manage_posts</code>, <code>publish_video</code>, <code>pages_messaging</code>
                </td>
              </tr>
              <tr className="border-b border-slate-100 dark:border-zinc-900">
                <td className="py-1.5 pr-3">Instagram</td>
                <td className="py-1.5">
                  <code>instagram_business_basic</code>,{" "}
                  <code>instagram_business_content_publish</code>,{" "}
                  <code>instagram_business_manage_comments</code>,{" "}
                  <code>instagram_business_manage_messages</code>
                </td>
              </tr>
              <tr className="border-b border-slate-100 dark:border-zinc-900">
                <td className="py-1.5 pr-3">TikTok</td>
                <td className="py-1.5">
                  <code>user.info.basic</code>, <code>video.publish</code>,{" "}
                  <code>video.upload</code>
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3">YouTube</td>
                <td className="py-1.5">
                  <code>youtube.upload</code>, <code>youtube.readonly</code>,{" "}
                  <code>youtube.force-ssl</code>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">3. Tujuan pemrosesan</h2>
          <p className="mt-2">
            Data diproses semata-mata untuk: (a) mengunggah konten yang kamu jadwalkan ke akun yang
            kamu hubungkan, (b) menampilkan status dan log publikasi, dan (c) menjaga sesi login
            admin. Tidak ada profiling, penjualan data, atau penggunaan untuk iklan.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">4. Pembagian data</h2>
          <p className="mt-2">
            Data hanya dikirim ke platform tujuan yang kamu hubungkan (Meta Platforms untuk Instagram
            dan Facebook, TikTok, Google untuk YouTube) melalui API resmi mereka, sebatas yang
            diperlukan untuk publikasi. Selain itu, tidak ada pihak ketiga yang menerima data.
            Berkas media disajikan lewat URL publik sementara agar platform dapat mengunduhnya saat
            publikasi; URL tersebut dihapus otomatis setelah semua target sukses.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">5. Penyimpanan &amp; retensi</h2>
          <p className="mt-2">
            Data disimpan pada basis data SQLite di server milik operator. Token disimpan sampai kamu
            mencabut akses atau menghapus akun dari aplikasi. Log publikasi dan jadwal disimpan
            selama diperlukan untuk riwayat unggahan, dan dapat dihapus dengan menghapus jadwal atau
            akun terkait.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">6. Hak pengguna</h2>
          <p className="mt-2">
            Kamu dapat melihat akun terhubung di halaman Koneksi, menguji token, dan menghapus akun
            kapan saja (tombol <span className="font-medium">Hapus Akun</span>), yang menghapus token
            terenkripsi dari basis data. Untuk permintaan salinan atau penghapusan menyeluruh, lihat{" "}
            <Link href="/data-deletion" className="font-medium text-indigo-600 underline dark:text-indigo-400">
              Instruksi Penghapusan Data
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">7. Keamanan</h2>
          <p className="mt-2">
            Koneksi memakai HTTPS, token disimpan terenkripsi, panel admin dilindungi password, dan
            akses server dibatasi pada operator. Meski demikian, tidak ada sistem yang 100% bebas
            risiko; laporkan insiden ke alamat kontak di bawah.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">8. Perubahan kebijakan</h2>
          <p className="mt-2">
            Perubahan material akan ditandai dengan pembaruan tanggal di atas. Versi terbaru selalu
            tersedia di halaman ini.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">9. Kontak</h2>
          <p className="mt-2">
            Pertanyaan privasi:{" "}
            <a href={`mailto:${CONTACT}`} className="font-medium text-indigo-600 underline dark:text-indigo-400">
              {CONTACT}
            </a>
          </p>
        </section>
      </div>

      <footer className="mt-10 flex flex-wrap gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        <Link href="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Masuk ke aplikasi
        </Link>
        <Link href="/data-deletion" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Penghapusan Data
        </Link>
      </footer>
    </main>
  );
}
