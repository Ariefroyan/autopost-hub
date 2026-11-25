export const STATUS_META: Record<
  string,
  { label: string; badge: string; dot: string }
> = {
  PENDING: {
    label: "Menunggu",
    badge: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
    dot: "bg-amber-500",
  },
  PROCESSING: {
    label: "Diproses",
    badge: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30",
    dot: "bg-sky-500 animate-pulse",
  },
  COMPLETED: {
    label: "Sukses Tayang",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
    dot: "bg-emerald-500",
  },
  PARTIAL_FAILED: {
    label: "Sebagian Gagal",
    badge: "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30",
    dot: "bg-orange-500",
  },
  FAILED: {
    label: "Gagal",
    badge: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30",
    dot: "bg-red-500",
  },
};

export const NEEDS_RETRY = new Set(["FAILED", "PARTIAL_FAILED"]);

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatRelative(iso: string): string {
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return "-";
  const diffMinutes = Math.round((target - Date.now()) / 60000);
  const abs = Math.abs(diffMinutes);
  const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
  if (abs < 60) return rtf.format(diffMinutes, "minute");
  if (abs < 60 * 24) return rtf.format(Math.round(diffMinutes / 60), "hour");
  return rtf.format(Math.round(diffMinutes / (60 * 24)), "day");
}

export function formatExpiry(iso: string | null): string {
  if (!iso) return "Tidak diketahui";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

export function expiryState(iso: string | null): "NONE" | "EXPIRED" | "SOON" | "OK" {
  if (!iso) return "NONE";
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return "EXPIRED";
  if (diff < 7 * 24 * 60 * 60 * 1000) return "SOON";
  return "OK";
}
