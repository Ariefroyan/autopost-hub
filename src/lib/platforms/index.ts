export const PLATFORM_KEYS = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE"] as const;
export type PlatformKey = (typeof PLATFORM_KEYS)[number];

type PlatformMeta = {
  label: string;
  short: string;
  badge: string;
  dot: string;
};

export const PLATFORMS: Record<PlatformKey, PlatformMeta> = {
  INSTAGRAM: {
    label: "Instagram",
    short: "IG Reels",
    badge: "bg-rose-50 text-rose-600 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
    dot: "bg-[#E1306C]",
  },
  FACEBOOK: {
    label: "Facebook",
    short: "FB Reels",
    badge: "bg-blue-50 text-blue-600 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/30",
    dot: "bg-[#1877F2]",
  },
  TIKTOK: {
    label: "TikTok",
    short: "TikTok",
    badge: "bg-zinc-100 text-zinc-800 ring-zinc-300 dark:bg-zinc-500/10 dark:text-zinc-200 dark:ring-zinc-500/30",
    dot: "bg-zinc-900 dark:bg-zinc-100",
  },
  YOUTUBE: {
    label: "YouTube",
    short: "YT Shorts",
    badge: "bg-red-50 text-red-600 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30",
    dot: "bg-[#FF0000]",
  },
};

export function parsePlatforms(value: string): PlatformKey[] {
  return value
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter((p): p is PlatformKey => (PLATFORM_KEYS as readonly string[]).includes(p));
}

export type PlatformLog = {
  platform: string;
  status: "SUCCESS" | "FAILED" | string;
  message?: string;
  externalId?: string;
  at?: string;
  /** Akun target (bisa lebih dari satu akun per platform). */
  accountId?: string | null;
  accountName?: string | null;
};

export function parseLogs(raw: string | null): PlatformLog[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlatformLog[]) : [];
  } catch {
    return [];
  }
}
