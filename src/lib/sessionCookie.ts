/**
 * Nama cookie sesi. Di produksi memakai awalan __Host- supaya cookie tidak bisa
 * ditimpa oleh subdomain lain (syaratnya: Secure, Path=/, tanpa Domain).
 * Nama lama tetap dibaca agar sesi yang sudah terbuka tidak langsung terputus.
 */
export const LEGACY_SESSION_COOKIE = "autopost_session";
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-autopost_session" : LEGACY_SESSION_COOKIE;

export const SESSION_COOKIE_CANDIDATES = [SESSION_COOKIE, LEGACY_SESSION_COOKIE];
