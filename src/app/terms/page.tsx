import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Syarat Layanan — AutoPost Hub (KANOTR AI)",
  description:
    "Syarat layanan AutoPost Hub / KANOTR AI: penggunaan layanan, tanggung jawab akun, konten, dan batasan.",
};

const UPDATED = "14 Desember 2026";
const CONTACT = "autopost@royan.my.id";

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-12 text-slate-800 dark:text-zinc-200">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
        AutoPost Hub · KANOTR AI
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-zinc-50">Syarat Layanan</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Terakhir diperbarui: {UPDATED}</p>

      <div className="mt-8 space-y-7 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">1. Penerimaan syarat</h2>
          <p className="mt-2">
            Dengan menghubungkan akun platform atau memakai AutoPost Hub (dikelola KANOTR AI) di{" "}
            <span className="font-medium">https://autopost.royan.my.id</span>, kamu menyetujui syarat
            ini. Jika tidak setuju, jangan gunakan layanan.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">2. Deskripsi layanan</h2>
          <p className="mt-2">
            AutoPost Hub menjadwalkan dan mempublikasikan konten ke akun Instagram, Facebook Page,
            TikTok, dan YouTube Shorts yang kamu hubungkan sendiri melalui OAuth. Layanan juga
            menyediakan kotak masuk balasan komentar/DM berbasis template atau model AI yang kamu
            konfigurasi.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">3. Akun dan tanggung jawab pengguna</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>Kamu hanya boleh menghubungkan akun yang kamu miliki atau yang kamu berwenang kelola.</li>
            <li>Kamu bertanggung jawab menjaga kerahasiaan password admin dan akses ke server.</li>
            <li>
              Semua konten yang diunggah atau dibalas melalui layanan adalah tanggung jawabmu, termasuk
              kepatuhan pada aturan komunitas masing-masing platform.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">4. Konten dan kepemilikan</h2>
          <p className="mt-2">
            Kamu tetap memegang hak atas media dan teks yang kamu unggah. Kamu memberi izin terbatas
            kepada layanan untuk menyimpan dan mengirimkannya ke platform tujuan semata-mata untuk
            menjalankan fungsi penjadwalan dan balasan.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">5. Penggunaan yang dilarang</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>Mengunggah konten yang melanggar hukum, menyesatkan, atau melanggar hak pihak lain.</li>
            <li>Memakai layanan untuk spam, manipulasi engagement, atau pelanggaran otomatis aturan platform.</li>
            <li>Mencoba mengakses akun, token, atau data workspace milik pihak lain.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">6. Layanan pihak ketiga</h2>
          <p className="mt-2">
            Layanan bergantung pada API Meta (Instagram/Facebook), TikTok, dan Google/YouTube. Perubahan
            kebijakan, kuota, atau pemutusan akses oleh platform tersebut dapat menghentikan sebagian
            fungsi tanpa pemberitahuan. Layanan tidak dapat menjamin ketersediaan API pihak ketiga.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">7. Batasan tanggung jawab</h2>
          <p className="mt-2">
            Layanan disediakan &ldquo;sebagaimana adanya&rdquo;. Sepanjang diizinkan hukum, KANOTR AI tidak
            bertanggung jawab atas kerugian tidak langsung, kehilangan keuntungan, atau kerugian akibat
            konten yang dipublikasikan melalui akun yang kamu hubungkan.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">8. Penghentian</h2>
          <p className="mt-2">
            Kamu dapat berhenti kapan saja dengan menghapus akun platform dari halaman Koneksi dan
            mencabut akses di pengaturan platform. Kami dapat menonaktifkan akses bila terjadi
            penyalahgunaan yang membahayakan layanan atau pihak lain.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">9. Perubahan syarat</h2>
          <p className="mt-2">
            Syarat dapat diperbarui sewaktu-waktu. Versi terbaru selalu tersedia di halaman ini dengan
            tanggal pembaruan di atas.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">10. Kontak</h2>
          <p className="mt-2">
            Pertanyaan tentang syarat ini: <span className="font-medium">{CONTACT}</span>
          </p>
        </section>
      </div>

      <footer className="mt-10 flex flex-wrap gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        <Link href="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Kebijakan Privasi
        </Link>
        <Link href="/data-deletion" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Penghapusan Data
        </Link>
        <Link href="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
          Masuk
        </Link>
      </footer>
    </main>
  );
}
