"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Trash2,
} from "lucide-react";
import type { WorkspaceDTO } from "@/lib/types";
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  CopyButton,
  INPUT,
  Modal,
  Toast,
  Toggle,
  useToast,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";

export function WorkspacesClient({
  initialWorkspaces,
  oauthError,
}: {
  initialWorkspaces: WorkspaceDTO[];
  oauthError?: string;
}) {
  const { toast, showToast, dismissToast } = useToast();
  const [workspaces, setWorkspaces] = useState(initialWorkspaces);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [baseUrl, setBaseUrl] = useState("http://localhost:3000");

  useEffect(() => {
    if (oauthError) {
      showToast("error", oauthError);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cukup saat halaman dimuat
  }, [oauthError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- window origin is only known on the client
    setBaseUrl(window.location.origin);
  }, []);

  async function createWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) return showToast("error", "Nama kantor minimal 2 karakter.");

    setCreating(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description: description.trim() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Gagal membuat workspace");

      setWorkspaces((current) => [...current, payload.workspace]);
      setVisible((current) => ({ ...current, [payload.workspace.id]: true }));
      setName("");
      setDescription("");
      setShowAdd(false);
      showToast("success", `Workspace "${payload.workspace.name}" berhasil dibuat.`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal membuat workspace.");
    } finally {
      setCreating(false);
    }
  }

  async function patchWorkspace(id: string, body: { action: "regenerate" | "toggle"; isActive?: boolean }) {
    setPendingId(id);
    try {
      const response = await fetch(`/api/workspaces/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Gagal memperbarui workspace");

      setWorkspaces((current) =>
        current.map((workspace) => (workspace.id === id ? payload.workspace : workspace)),
      );
      return payload.workspace as WorkspaceDTO;
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal memperbarui workspace.");
      return null;
    } finally {
      setPendingId(null);
    }
  }

  async function regenerate(workspace: WorkspaceDTO) {
    if (!window.confirm(`Regenerate token untuk "${workspace.name}"? Token lama langsung tidak berlaku.`)) {
      return;
    }
    const updated = await patchWorkspace(workspace.id, { action: "regenerate" });
    if (updated) {
      setVisible((current) => ({ ...current, [workspace.id]: true }));
      showToast("success", "Token baru dibuat. Salin dan pasang di Kantor AI.");
    }
  }

  async function toggleActive(workspace: WorkspaceDTO, next: boolean) {
    const updated = await patchWorkspace(workspace.id, { action: "toggle", isActive: next });
    if (updated) {
      showToast("success", `${workspace.name} ${next ? "diaktifkan" : "dinonaktifkan"}.`);
    }
  }

  async function deleteWorkspace(workspace: WorkspaceDTO) {
    const confirmation = window.prompt(
      `Hapus permanen "${workspace.name}"? Semua akun terhubung, jadwal, dan riwayat inbox ikut terhapus.\n\nKetik nama workspace untuk konfirmasi:`,
    );
    if (confirmation === null) return;
    if (confirmation.trim() !== workspace.name) {
      showToast("error", "Nama workspace tidak cocok, penghapusan dibatalkan.");
      return;
    }

    setPendingId(workspace.id);
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error ?? "Gagal menghapus workspace");
      }
      setWorkspaces((current) => current.filter((row) => row.id !== workspace.id));
      showToast("success", `Workspace "${workspace.name}" dihapus.`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menghapus workspace.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Workspaces & API Token
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Setiap kantor punya token unik untuk menghubungkan agen AI ke AutoPost Hub.
          </p>
        </div>
        <button type="button" onClick={() => setShowAdd(true)} className={BTN_PRIMARY}>
          <Plus className="h-4 w-4" /> Tambah Kantor Baru
        </button>
      </div>

      <div className={`${CARD} overflow-hidden`}>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
              <TerminalSquare className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">Uploader Base URL</p>
              <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">
                Dipakai agen AI untuk memanggil endpoint <span className="font-mono">/api/integration/*</span>
              </p>
              <code className="mt-2 block truncate rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs text-slate-700 dark:bg-zinc-950 dark:text-zinc-300">
                {baseUrl}
              </code>
            </div>
          </div>
          <CopyButton value={baseUrl} label="Copy Base URL" />
        </div>
        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[11px] text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
          Header autentikasi:{" "}
          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 ring-1 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700">
            Authorization: Bearer &lt;apiToken&gt;
          </code>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {workspaces.map((workspace) => {
          const isVisible = Boolean(visible[workspace.id]);
          const busy = pendingId === workspace.id;
          return (
            <div key={workspace.id} className={`${CARD} flex flex-col p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/25">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900 dark:text-zinc-100">{workspace.name}</h3>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400 dark:text-zinc-500">
                      {workspace.description ?? "Tanpa deskripsi divisi"}
                    </p>
                  </div>
                </div>
                <Toggle
                  checked={workspace.isActive}
                  onChange={(next) => toggleActive(workspace, next)}
                  disabled={busy}
                  label={`Aktifkan ${workspace.name}`}
                />
              </div>

              <div className="mt-3 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                    workspace.isActive
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30"
                      : "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${workspace.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
                  {workspace.isActive ? "Agent API aktif" : "Nonaktif"}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                  Dibuat {formatDateTime(workspace.createdAt)}
                </span>
              </div>

              <div className="mt-4">
                <label
                  htmlFor={`token-${workspace.id}`}
                  className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500"
                >
                  Integration API Token
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id={`token-${workspace.id}`}
                    readOnly
                    type={isVisible ? "text" : "password"}
                    value={workspace.apiToken}
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-[11px] text-slate-600 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setVisible((current) => ({ ...current, [workspace.id]: !current[workspace.id] }))
                    }
                    className={BTN_GHOST}
                    aria-label={isVisible ? "Sembunyikan token" : "Tampilkan token"}
                  >
                    {isVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <CopyButton
                    value={workspace.apiToken}
                    label=""
                    className="inline-flex items-center justify-center rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  />
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => regenerate(workspace)}
                    disabled={busy}
                    className={`${BTN_SECONDARY} flex-1 py-2 text-[11px]`}
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    Regenerate Token
                  </button>
                  <Link
                    href={`/workspaces/${workspace.id}/connections`}
                    className={`${BTN_SECONDARY} flex-1 py-2 text-[11px]`}
                  >
                    <Link2 className="h-3.5 w-3.5" /> Koneksi
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteWorkspace(workspace)}
                    disabled={busy}
                    aria-label={`Hapus ${workspace.name}`}
                    className={`${BTN_GHOST} shrink-0 py-2 text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/10`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-white/50 text-slate-400 transition hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-600 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-500 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/5 dark:hover:text-indigo-300"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-current">
            <Plus className="h-5 w-5" />
          </span>
          <span className="text-xs font-semibold">Tambah Kantor Baru</span>
          <span className="px-6 text-center text-[10px]">Workspace baru otomatis mendapat token unik.</span>
        </button>
      </div>

      <div className={`${CARD} flex flex-col gap-3 p-5 sm:flex-row sm:items-center`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
          <ShieldCheck className="h-4 w-4" />
        </span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Token disimpan sebagai identitas workspace</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
            Bearer token menentukan workspace tujuan. Regenerate segera jika token bocor — token lama otomatis tidak berlaku.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500 sm:self-auto dark:bg-zinc-800 dark:text-zinc-400">
          <Sparkles className="h-3 w-3" /> {workspaces.length} workspace
        </span>
      </div>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Tambah Kantor Baru"
        subtitle="Workspace memisahkan akun sosial, antrean, dan API token antar divisi."
        width="max-w-lg"
      >
        <form onSubmit={createWorkspace} className="space-y-4 p-5">
          <div>
            <label htmlFor="ws-name" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
              Nama kantor <span className="text-red-500">*</span>
            </label>
            <input
              id="ws-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Kantor 4 — Agency"
              maxLength={80}
              autoFocus
              className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="ws-desc" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
              Divisi / deskripsi
            </label>
            <input
              id="ws-desc"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contoh: Divisi Marketing & Campaign"
              maxLength={120}
              className={INPUT}
            />
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 dark:bg-zinc-950/50 dark:text-zinc-400">
            Token API dengan format <code className="font-mono">upl_live_…</code> dibuat otomatis dan bisa diregenerate nanti.
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setShowAdd(false)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={creating} className={BTN_PRIMARY}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Buat Workspace
            </button>
          </div>
        </form>
      </Modal>

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
