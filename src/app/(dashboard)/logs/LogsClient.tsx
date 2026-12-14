"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, RefreshCw, Trash2, XCircle } from "lucide-react";
import { BTN_GHOST, BTN_SECONDARY, CARD, Toast, useToast } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

export type LogRow = {
  id: string;
  level: string;
  category: string;
  message: string;
  meta: string | null;
  createdAt: string;
};

const LEVELS = ["ALL", "info", "warn", "error"] as const;
const CATEGORIES = ["ALL", "oauth", "webhook", "reply", "worker", "account"] as const;

const LEVEL_STYLE: Record<string, string> = {
  info: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
  warn: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  error: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
};

export function LogsClient({ initialLogs }: { initialLogs: LogRow[] }) {
  const { toast, showToast, dismissToast } = useToast();
  const [logs, setLogs] = useState(initialLogs);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("ALL");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("ALL");
  const [loading, setLoading] = useState(false);

  const visible = useMemo(
    () =>
      logs.filter((row) => {
        if (level !== "ALL" && row.level !== level) return false;
        if (category !== "ALL" && row.category !== category) return false;
        return true;
      }),
    [logs, level, category],
  );

  async function refresh() {
    setLoading(true);
    try {
      const response = await fetch("/api/logs?limit=300", { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as { logs?: LogRow[] };
      if (!response.ok) throw new Error("Gagal memuat log");
      setLogs(payload.logs ?? []);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal memuat log");
    } finally {
      setLoading(false);
    }
  }

  // Log baru (mis. percobaan connect) harus kelihatan tanpa reload.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 10_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function clearAll() {
    if (!window.confirm("Hapus semua log? Tindakan ini tidak bisa dibatalkan.")) return;
    try {
      const response = await fetch("/api/logs", { method: "DELETE" });
      if (!response.ok) throw new Error("Gagal menghapus log");
      setLogs([]);
      showToast("success", "Semua log dihapus.");
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menghapus log");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Log Aktivitas
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Jejak OAuth, webhook, worker, dan balasan. Diperbarui otomatis tiap 10 detik; log
            lebih tua dari 14 hari dipangkas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter level"
            value={level}
            onChange={(event) => setLevel(event.target.value as (typeof LEVELS)[number])}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {LEVELS.map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "Semua level" : value}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter kategori"
            value={category}
            onChange={(event) => setCategory(event.target.value as (typeof CATEGORIES)[number])}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "Semua kategori" : value}
              </option>
            ))}
          </select>
          <button type="button" onClick={refresh} className={BTN_SECONDARY} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Muat ulang
          </button>
          <button type="button" onClick={clearAll} className={BTN_GHOST}>
            <Trash2 className="h-4 w-4" /> Hapus log
          </button>
        </div>
      </div>

      <section className={`${CARD} divide-y divide-slate-100 dark:divide-zinc-800`}>
        {visible.length === 0 ? (
          <p className="p-4 text-sm text-slate-500 dark:text-zinc-400">Belum ada log.</p>
        ) : (
          visible.map((row) => (
            <article key={row.id} className="flex flex-wrap items-start gap-2 p-3">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ${LEVEL_STYLE[row.level] ?? LEVEL_STYLE.info}`}
              >
                {row.level === "error" ? (
                  <XCircle className="h-3 w-3" />
                ) : row.level === "warn" ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <Info className="h-3 w-3" />
                )}
                {row.level}
              </span>
              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white dark:bg-zinc-100 dark:text-zinc-900">
                {row.category}
              </span>
              <span className="min-w-0 flex-1 text-sm text-slate-800 dark:text-zinc-200">
                {row.message}
                {row.meta ? (
                  <details className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    <summary className="cursor-pointer">detail</summary>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-50 p-2 dark:bg-zinc-950">
                      {row.meta}
                    </pre>
                  </details>
                ) : null}
              </span>
              <span className="ml-auto text-[10px] text-slate-400 dark:text-zinc-500">
                {formatDateTime(row.createdAt)}
              </span>
            </article>
          ))
        )}
      </section>

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
