import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AutoPost Hub — Multi-Workspace Social Uploader",
    short_name: "AutoPost Hub",
    description:
      "Jadwalkan dan publikasikan video pendek serta foto ke Instagram, Facebook, TikTok, dan YouTube Shorts secara paralel.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#09090B",
    theme_color: "#4F39F6",
    lang: "id",
    dir: "ltr",
    categories: ["productivity", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Compose & Jadwalkan", short_name: "Compose", url: "/compose" },
      { name: "Koneksi Sosmed", short_name: "Koneksi", url: "/workspaces" },
    ],
  };
}
