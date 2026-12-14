"use client";

import Link from "next/link";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-neutral-800 bg-neutral-900/60 p-6">
      <h1 className="text-lg font-semibold text-neutral-100">Halaman gagal dimuat</h1>
      <p className="mt-2 text-sm text-neutral-400">
        Ini biasanya terjadi sesaat saat aplikasi baru di-restart (mis. setelah deploy). Coba muat ulang — data di
        database tidak terpengaruh.
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-xs text-neutral-500">kode: {error.digest}</p>
      ) : null}
      <div className="mt-5 flex gap-2">
        <button
          onClick={() => reset()}
          className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white hover:bg-violet-500"
        >
          Coba lagi
        </button>
        <Link
          href="/"
          className="rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-800"
        >
          Ke dashboard
        </Link>
      </div>
    </div>
  );
}
