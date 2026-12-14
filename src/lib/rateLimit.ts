/**
 * Pembatas percobaan login. Disimpan di memori proses: cukup untuk satu instance
 * pm2 seperti di VM ini, dan otomatis bersih saat restart.
 *
 * Aturan: 5 kegagalan dalam 10 menit dari IP yang sama memblokir login 15 menit.
 */
const WINDOW_MS = 10 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type Entry = { failures: number[]; blockedUntil: number };

const attempts = new Map<string, Entry>();

function entryFor(key: string): Entry {
  const existing = attempts.get(key);
  if (existing) return existing;
  const created: Entry = { failures: [], blockedUntil: 0 };
  attempts.set(key, created);
  return created;
}

/** Sisa detik blokir, atau 0 bila boleh mencoba. */
export function blockedFor(key: string): number {
  const entry = attempts.get(key);
  if (!entry) return 0;
  const remaining = entry.blockedUntil - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export function registerFailure(key: string): void {
  const now = Date.now();
  const entry = entryFor(key);
  entry.failures = entry.failures.filter((at) => now - at < WINDOW_MS);
  entry.failures.push(now);
  if (entry.failures.length >= MAX_FAILURES) {
    entry.blockedUntil = now + BLOCK_MS;
    entry.failures = [];
  }
}

export function clearFailures(key: string): void {
  attempts.delete(key);
}

/** IP klien di belakang Cloudflare Tunnel. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}
