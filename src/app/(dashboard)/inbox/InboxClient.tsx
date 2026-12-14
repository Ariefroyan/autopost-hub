"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Loader2,
  Send,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { InboxItemDTO, WorkspaceDTO } from "@/lib/types";
import { BTN_GHOST, BTN_PRIMARY, BTN_SECONDARY, CARD, INPUT, Toast, useToast } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

const STATUS_STYLE: Record<string, string> = {
  NEW: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
  DRAFTED: "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30",
  SENT: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
  ESCALATED: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
  IGNORED: "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700",
};

const FILTERS = ["ALL", "NEW", "DRAFTED", "ESCALATED", "FAILED", "SENT"] as const;

export function InboxClient({
  initialItems,
  workspaces,
}: {
  initialItems: InboxItemDTO[];
  workspaces: WorkspaceDTO[];
}) {
  const { toast, showToast, dismissToast } = useToast();
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("ALL");
  const [workspaceFilter, setWorkspaceFilter] = useState("ALL");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);

  // Item baru dari webhook tidak mendorong UI; tarik ulang tiap 15 detik.
  // Draft yang sedang diketik aman karena disimpan di state terpisah.
  useEffect(() => {
    let alive = true;

    async function sync() {
      if (document.hidden || busyRef.current) return;
      try {
        const response = await fetch("/api/inbox", { cache: "no-store" });
        if (!response.ok) return;
        const payload = (await response.json()) as { items?: InboxItemDTO[] };
        if (alive && Array.isArray(payload.items)) setItems(payload.items);
      } catch {
        /* polling gagal sesaat tidak boleh mengganggu halaman */
      }
    }

    const timer = setInterval(sync, 15_000);
    document.addEventListener("visibilitychange", sync);

    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const visible = useMemo(
    () =>
      items.filter((item) => {
        if (filter !== "ALL" && item.status !== filter) return false;
        if (workspaceFilter !== "ALL" && item.workspaceId !== workspaceFilter) return false;
        return true;
      }),
    [items, filter, workspaceFilter],
  );

  function replaceItem(next: InboxItemDTO) {
    setItems((current) => current.map((item) => (item.id === next.id ? next : item)));
    setDrafts((current) => ({ ...current, [next.id]: next.draftReply ?? "" }));
  }

  async function act(item: InboxItemDTO, action: "draft" | "send" | "escalate" | "ignore") {
    setBusyId(item.id);
    busyRef.current = item.id;
    try {
      const response = await fetch(`/api/inbox/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "send" ? { text: drafts[item.id] ?? item.draftReply ?? "" } : {}),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Aksi gagal");

      if (payload.item) replaceItem(payload.item as InboxItemDTO);

      if (action === "draft") {
        showToast(
          payload.escalated ? "info" : "success",
          payload.escalated
            ? "AI menilai perlu staf. Item dipindah ke ESCALATED."
            : "Draft balasan siap. Periksa lalu kirim.",
        );
      } else if (action === "send") {
        showToast("success", "Balasan terkirim ke platform.");
      } else if (action === "escalate") {
        showToast("info", `Diteruskan ke ${payload.item?.assignedTo ?? "staf"}.`);
      } else {
        showToast("info", "Item diabaikan.");
      }
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Aksi gagal.");
    } finally {
      setBusyId(null);
      busyRef.current = null;
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Inbox & Balasan
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Komentar dan DM masuk dari webhook Meta. Balasan dibuat dari template atau AI yang
            dibatasi konteks posting; AI yang ragu otomatis dieskalasi ke staf. Daftar
            diperbarui otomatis tiap 15 detik.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter status"
            value={filter}
            onChange={(event) => setFilter(event.target.value as (typeof FILTERS)[number])}
            className={INPUT}
          >
            {FILTERS.map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "Semua status" : value}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter workspace"
            value={workspaceFilter}
            onChange={(event) => setWorkspaceFilter(event.target.value)}
            className={INPUT}
          >
            <option value="ALL">Semua kantor</option>
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className={`${CARD} flex flex-col items-center gap-2 p-10 text-center text-slate-400 dark:text-zinc-500`}>
          <Inbox className="h-8 w-8" />
          <p className="text-sm font-medium">Belum ada item masuk.</p>
          <p className="max-w-md text-xs">
            Daftarkan webhook Meta ke <code>https://autopost.royan.my.id/api/webhooks/meta</code>{" "}
            dengan verify token <code>META_VERIFY_TOKEN</code>, lalu komentar/DM baru akan muncul di
            sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => {
            const busy = busyId === item.id;
            const draftValue = drafts[item.id] ?? item.draftReply ?? "";
            return (
              <article key={item.id} className={`${CARD} p-4`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white dark:bg-zinc-100 dark:text-zinc-900">
                    {item.platform}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {item.kind}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${STATUS_STYLE[item.status] ?? STATUS_STYLE.NEW}`}
                  >
                    {item.status}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    {item.authorName ?? item.authorRef ?? "pengguna"} · {item.workspace.name}
                  </span>
                  <span className="ml-auto text-[10px] text-slate-400 dark:text-zinc-500">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800 dark:text-zinc-200">
                  {item.text}
                </p>

                {item.contextText ? (
                  <details className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
                    <summary className="cursor-pointer font-medium">Konteks posting (bahan AI)</summary>
                    <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 dark:bg-zinc-950">
                      {item.contextText}
                    </p>
                  </details>
                ) : null}

                {item.error ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-50 p-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {item.error}
                  </p>
                ) : null}

                {item.assignedTo ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                    <UserCheck className="h-3.5 w-3.5" /> Ditugaskan ke {item.assignedTo}
                  </p>
                ) : null}

                <div className="mt-3">
                  <label
                    htmlFor={`draft-${item.id}`}
                    className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500"
                  >
                    Balasan
                  </label>
                  <textarea
                    id={`draft-${item.id}`}
                    value={draftValue}
                    onChange={(event) =>
                      setDrafts((current) => ({ ...current, [item.id]: event.target.value }))
                    }
                    rows={3}
                    placeholder="Klik “Buat Draft” untuk template/AI, atau tulis manual."
                    className={`${INPUT} w-full resize-y font-normal`}
                  />
                  {item.modelUsed ? (
                    <p className="mt-1 text-[10px] text-slate-400 dark:text-zinc-500">
                      Sumber draft: {item.modelUsed}
                    </p>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => act(item, "draft")}
                    disabled={busy || item.status === "SENT"}
                    className={`${BTN_SECONDARY} py-1.5 text-[11px]`}
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Buat Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => act(item, "send")}
                    disabled={busy || item.status === "SENT" || !draftValue.trim()}
                    className={`${BTN_PRIMARY} py-1.5 text-[11px]`}
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Kirim
                  </button>
                  <button
                    type="button"
                    onClick={() => act(item, "escalate")}
                    disabled={busy}
                    className={`${BTN_SECONDARY} py-1.5 text-[11px]`}
                  >
                    <UserCheck className="h-3.5 w-3.5" /> Eskalasi ke Staf
                  </button>
                  <button
                    type="button"
                    onClick={() => act(item, "ignore")}
                    disabled={busy}
                    className={`${BTN_GHOST} py-1.5 text-[11px]`}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Abaikan
                  </button>
                </div>

                {item.status === "SENT" && item.sentReply ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Terkirim: {item.sentReply}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
