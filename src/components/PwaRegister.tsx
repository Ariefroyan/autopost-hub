"use client";

import { useEffect } from "react";

/**
 * Daftarkan service worker supaya aplikasi bisa di-install sebagai PWA.
 * Hanya di produksi: di dev, Next.js memakai bundel dinamis yang bikin cache SW menyesatkan.
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* gagal daftar SW tidak boleh menghalangi aplikasi */
    });
  }, []);

  return null;
}
