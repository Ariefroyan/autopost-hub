import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Penghapusan Data Pengguna — AutoPost Hub (KANOTR AI)",
  description:
    "Cara mencabut akses dan menghapus data akun Facebook, Instagram, TikTok, dan YouTube yang terhubung ke AutoPost Hub / KANOTR AI.",
};

const UPDATED = "14 Desember 2026";
const CONTACT = "autopost@royan.my.id";

export default function DataDeletionPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-12 text-slate-800 dark:text-zinc-200">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
        AutoPost Hub · KANOTR AI
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-zinc-50">
        Instruksi Penghapusan Data Pengguna
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Terakhir diperbarui: {UPDATED}</p>

      <div className="mt-8 space-y-7 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Apa yang terjadi saat kamu mencabut akses
          </h2>
          <p className="mt-2">
            AutoPost Hub menyimpan dua hal tentang akunmu: (1) token OAuth terenkripsi, dan (2) nama
            serta ID akun/halaman/channel untuk ditampilkan di halaman Koneksi. Setelah akses
            dicabut di sisi platform, token tidak dapat dipakai lagi. Baris akun tetap tampil di
            halaman Koneksi sampai kamu menghapusnya lewat <em>Opsi 1</em> (tombol{" "}
            <span className="font-medium">Hapus Akun</span>), karena aplikasi tidak menerima
            pemberitahuan otomatis saat akses dicabut di platform.
          </p>
          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left dark:border-zinc-800">
                <th className="py-1.5 pr-3 font-semibold">Platform</th>
                <th className="py-1.5 pr-3 font-semibold">Data yang disimpan</th>
                <th className="py-1.5 font-semibold">Halaman pencabutan resmi</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <tr className="border-b border-slate-100 dark:border-zinc-900">
                <td className="py-1.5 pr-3">Facebook Page</td>
                <td className="py-1.5 pr-3">Page ID, nama Page, token Page</td>
                <td className="py-1.5">
                  <a className="text-indigo-600 underline dark:text-indigo-400" href="https://www.facebook.com/settings?tab=applications">
                    facebook.com/settings?tab=applications
                  </a>
                </td>
              </tr>
              <tr className="border-b border-slate-100 dark:border-zinc-900">
                <td className="py-1.5 pr-3">Instagram</td>
                <td className="py-1.5 pr-3">IG user ID, username, token</td>
                <td className="py-1.5">
                  <a className="text-indigo-600 underline dark:text-indigo-400" href="https://www.instagram.com/accounts/manage_access/">
                    instagram.com/accounts/manage_access
                  </a>
                </td>
              </tr>
              <tr className="border-b border-slate-100 dark:border-zinc-900">
                <td className="py-1.5 pr-3">TikTok</td>
                <td className="py-1.5 pr-3">open_id, username, token akses &amp; refresh</td>
                <td className="py-1.5">
                  <a className="text-indigo-600 underline dark:text-indigo-400" href="https://www.tiktok.com/setting/manage-app-permissions">
                    tiktok.com/setting/manage-app-permissions
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3">YouTube (Google)</td>
                <td className="py-1.5 pr-3">channel ID, judul channel, token OAuth</td>
                <td className="py-1.5">
                  <a className="text-indigo-600 underline dark:text-indigo-400" href="https://myaccount.google.com/permissions">
                    myaccount.google.com/permissions
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">Opsi 1 — Hapus dari aplikasi</h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>Masuk ke panel admin di https://autopost.royan.my.id/login.</li>
            <li>Buka menu <span className="font-medium">Koneksi Sosmed OAuth</span>.</li>
            <li>
              Pada akun yang ingin dilepas, klik <span className="font-medium">Hapus Akun</span>.
              Token dan data akun langsung dihapus dari server.
            </li>
          </ol>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Opsi 2 — Cabut dari Facebook / Instagram (Meta)
          </h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>
              Buka Facebook → <span className="font-medium">Settings &amp; privacy</span> →{" "}
              <span className="font-medium">Settings</span> →{" "}
              <span className="font-medium">Apps and websites</span>.
            </li>
            <li>Cari aplikasi <span className="font-medium">KANOTR AI</span>, lalu klik Remove.</li>
            <li>
              Opsional: hapus juga di Instagram →{" "}
              <a href="https://www.instagram.com/accounts/manage_access/" className="font-medium text-indigo-600 underline dark:text-indigo-400">
                instagram.com/accounts/manage_access
              </a>{" "}
              → <span className="font-medium">Apps and websites you use</span>.
            </li>
          </ol>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Opsi 3 — Cabut dari Google / YouTube
          </h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>
              Buka{" "}
              <a href="https://myaccount.google.com/permissions" className="font-medium text-indigo-600 underline dark:text-indigo-400">
                myaccount.google.com/permissions
              </a>
              .
            </li>
            <li>
              Pilih aplikasi <span className="font-medium">KANOTR AI / AutoPost Hub</span> →{" "}
              <span className="font-medium">Delete access</span>. Token refresh YouTube otomatis tidak
              berlaku.
            </li>
          </ol>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Opsi 4 — TikTok
          </h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>
              TikTok → Profile → Settings and privacy → Security and login →{" "}
              <a href="https://www.tiktok.com/setting/manage-app-permissions" className="font-medium text-indigo-600 underline dark:text-indigo-400">
                Manage app permissions
              </a>
              .
            </li>
            <li>Pilih AutoPost Hub / KANOTR AI → Remove access.</li>
          </ol>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Permintaan penghapusan menyeluruh
          </h2>
          <p className="mt-2">
            Untuk meminta seluruh data (akun terhubung, jadwal, dan log publikasi per workspace)
            dihapus dari server, kirim email ke{" "}
            <a href={`mailto:${CONTACT}?subject=Permintaan%20Penghapusan%20Data`} className="font-medium text-indigo-600 underline dark:text-indigo-400">
              {CONTACT}
            </a>{" "}
            dengan subjek <span className="font-medium">“Permintaan Penghapusan Data”</span>, berisi:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>Nama akun Facebook/Instagram/YouTube/TikTok yang terhubung.</li>
            <li>ID halaman, channel, atau workspace yang ditampilkan di aplikasi (bila ada).</li>
          </ul>
          <p className="mt-2">
            Permintaan diverifikasi dari alamat email operator yang terdaftar, lalu diproses paling
            lambat dalam 30 hari. Konfirmasi penyelesaian dikirim ke email yang sama.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Data yang dihapus vs. dipertahankan
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <span className="font-medium">Dihapus:</span> token OAuth, baris akun platform, jadwal
              dan log publikasi yang memuat ID akun tersebut.
            </li>
            <li>
              <span className="font-medium">Dipertahankan sementara:</span> catatan teknis tanpa
              identitas (mis. jumlah kegagalan agregat) dan salinan konten yang sudah terlanjur
              dipublikasikan di platform — konten itu dikelola sepenuhnya oleh platform terkait.
            </li>
          </ul>
        </section>
      </div>

      <footer className="mt-10 flex flex-wrap gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        <Link href="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Masuk ke aplikasi
        </Link>
        <Link href="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Kebijakan Privasi
        </Link>
      </footer>
    </main>
  );
}
