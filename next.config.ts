import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Type-check tidak dijalankan saat build: `tsc` butuh >2 GB RSS, sedangkan
  // VM produksi hanya 4 GB — build OOM lalu deploy gagal.
  // Jalankan `npm run typecheck` terpisah (lokal / CI).
  // Next versi ini tidak lagi menjalankan ESLint saat build.
  typescript: { ignoreBuildErrors: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
