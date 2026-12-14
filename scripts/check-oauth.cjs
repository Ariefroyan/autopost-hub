/**
 * Cek kesiapan OAuth tanpa membuka UI.
 *   npm run check:oauth
 *
 * Menampilkan per platform: terisi atau belum, redirect URI yang harus
 * didaftarkan di dashboard provider, dan kesalahan konfigurasi yang umum.
 */
const platforms = [
  {
    key: "INSTAGRAM",
    idKey: "INSTAGRAM_APP_ID",
    secretKey: "INSTAGRAM_APP_SECRET",
    extraKeys: ["INSTAGRAM_UNIFIED_CONFIG_ID"],
    scope:
      "instagram_business_basic, instagram_business_content_publish, instagram_business_manage_comments, instagram_business_manage_messages",
    dashboard: "Meta App > Instagram > API setup with Instagram login > Business login settings",
    note: "Akun IG harus Business/Creator. Unified login wajib INSTAGRAM_UNIFIED_CONFIG_ID (Facebook Login for Business > Configurations).",
  },
  {
    key: "FACEBOOK",
    idKey: "FACEBOOK_APP_ID",
    secretKey: "FACEBOOK_APP_SECRET",
    scope:
      "pages_show_list, pages_read_engagement, pages_manage_posts, publish_video, pages_messaging",
    dashboard: "Meta App > Facebook Login for Business > Settings",
    note: "Butuh Facebook Page. Page dipilih otomatis atau lewat FACEBOOK_PAGE_ID.",
  },
  {
    key: "TIKTOK",
    idKey: "TIKTOK_CLIENT_KEY",
    secretKey: "TIKTOK_CLIENT_SECRET",
    scope: "user.info.basic, video.publish, video.upload",
    dashboard: "TikTok Developer > App > Login Kit > Redirect URI",
    note: "Produk Content Posting API; video.publish biasanya perlu review.",
  },
  {
    key: "YOUTUBE",
    idKey: "GOOGLE_CLIENT_ID",
    secretKey: "GOOGLE_CLIENT_SECRET",
    scope: "youtube.upload, youtube.readonly, youtube.force-ssl",
    dashboard: "Google Cloud > APIs & Services > Credentials (OAuth client: Web application)",
    note: "Aktifkan YouTube Data API v3. youtube.upload = restricted scope.",
  },
];

const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
const problems = [];

if (!base) problems.push("PUBLIC_BASE_URL belum diset — redirect URI tidak bisa ditentukan.");
if (/localhost|127\.0\.0\.1/.test(base)) {
  problems.push(
    "PUBLIC_BASE_URL masih lokal. OAuth lokal bisa dites, tapi publish IG/FB/TikTok akan gagal karena provider tidak bisa menarik media dari localhost.",
  );
}

const looksPlaceholder = (value) =>
  !value || /^(isi|xxx|changeme|your|placeholder)/i.test(value) || value.length < 8;

const extraValues = (platform) =>
  (platform.extraKeys ?? []).map((key) => [key, (process.env[key] ?? "").trim()]);
const isReady = (platform) =>
  Boolean(
    (process.env[platform.idKey] ?? "").trim() &&
      (process.env[platform.secretKey] ?? "").trim() &&
      extraValues(platform).every(([, value]) => value),
  );

for (const platform of platforms) {
  const id = (process.env[platform.idKey] ?? "").trim();
  const secret = (process.env[platform.secretKey] ?? "").trim();
  const extras = extraValues(platform);
  const ready = isReady(platform);

  console.log(`\n${platform.key} — ${ready ? "SIAP" : "BELUM DIKONFIGURASI"}`);
  console.log(`  ${platform.idKey}: ${id ? `${id.slice(0, 4)}…${id.slice(-2)} (${id.length} karakter)` : "kosong"}`);
  console.log(`  ${platform.secretKey}: ${secret ? `terisi (${secret.length} karakter)` : "kosong"}`);
  for (const [key, value] of extras) {
    console.log(`  ${key}: ${value ? `terisi (${value.length} karakter)` : "kosong"}`);
  }
  if (base) console.log(`  Redirect URI  : ${base}/api/auth/${platform.key.toLowerCase()}`);
  console.log(`  Scope         : ${platform.scope}`);
  console.log(`  Ambil di      : ${platform.dashboard}`);
  console.log(`  Catatan       : ${platform.note}`);

  if (ready && looksPlaceholder(id)) {
    problems.push(`${platform.key}: ${platform.idKey} kelihatan placeholder, bukan ID asli.`);
  }
  if (id !== (process.env[platform.idKey] ?? "") || secret !== (process.env[platform.secretKey] ?? "")) {
    problems.push(`${platform.key}: ada spasi di awal/akhir nilai .env — hapus spasinya.`);
  }
  if (ready && /\s/.test(id + secret)) {
    problems.push(`${platform.key}: nilai mengandung spasi (jangan pakai tanda kutip di dalam nilai).`);
  }
}

console.log("\nRingkasan");
const readyCount = platforms.filter(isReady).length;
console.log(`  Siap dipakai: ${readyCount}/4`);
console.log(`  PUBLIC_BASE_URL: ${base || "<kosong>"}`);
if (problems.length > 0) {
  console.log("\nPerlu perhatian");
  for (const problem of problems) console.log(`  - ${problem}`);
}
console.log(
  "\nSetelah mengisi .env, restart server (env dibaca saat proses start, bukan saat request).",
);
