"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  PlugZap,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { SocialAccountDTO, WorkspaceDTO } from "@/lib/types";
import { BTN_PRIMARY, BTN_SECONDARY, CARD, PlatformIcon, Toast, useToast } from "@/components/ui";
import { PLATFORM_KEYS, PLATFORMS, type PlatformKey } from "@/lib/platforms";
import { expiryState, formatExpiry } from "@/lib/format";
import { useEffect, useState } from "react";

type CardStatus = "CONNECTED" | "EXPIRING" | "DISCONNECTED";

const STATUS_COPY: Record<CardStatus, { label: string; className: string }> = {
  CONNECTED: {
    label: "Connected",
    className:
      "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
  },
  EXPIRING: {
    label: "Expiring Soon",
    className:
      "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  },
  DISCONNECTED: {
    label: "Disconnected",
    className:
      "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700",
  },
};

const TILE: Record<PlatformKey, string> = {
  INSTAGRAM: "bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400",
  FACEBOOK: "bg-[#1877F2]",
  TIKTOK: "bg-zinc-950 dark:bg-zinc-800 ring-1 ring-zinc-700",
  YOUTUBE: "bg-[#FF0000]",
};

const HINT: Record<PlatformKey, string> = {
  INSTAGRAM: "Reels & feed foto · 1 akun per IG Business",
  FACEBOOK: "Page Reels & feed · banyak Page per akun",
  TIKTOK: "Video & photo post",
  YOUTUBE: "Short via Data API v3 · banyak channel",
};

function statusOf(account: SocialAccountDTO): CardStatus {
  const state = expiryState(account.expiresAt);
  if (state === "EXPIRED") return "DISCONNECTED";
  if (state === "SOON") return "EXPIRING";
  return "CONNECTED";
}

function accountLabel(account: SocialAccountDTO) {
  return account.accountName ?? account.platformId ?? account.id;
}

export function ConnectionsClient({
  workspace,
  workspaces,
  accounts,
  result,
}: {
  workspace: WorkspaceDTO;
  workspaces: WorkspaceDTO[];
  accounts: SocialAccountDTO[];
  result?: { connected?: string; platform?: string; account?: string; error?: string };
}) {
  const router = useRouter();
  const { toast, showToast, dismissToast } = useToast();
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fbPages, setFbPages] = useState<{ id: string; name: string; connected: boolean }[] | null>(null);
  const [loadingPages, setLoadingPages] = useState(false);

  useEffect(() => {
    if (result?.connected) {
      const label = (result.connected.toUpperCase() as PlatformKey) in PLATFORMS
        ? PLATFORMS[result.connected.toUpperCase() as PlatformKey].label
        : result.connected;
      showToast(
        "success",
        `${label} terhubung${result.account ? ` — ${result.account}` : ""}. Token disimpan terenkripsi.`,
      );
    } else if (result?.error) {
      showToast("error", result.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cukup dijalankan saat hasil callback berubah
  }, [result?.connected, result?.error]);

  const connectedPlatforms = PLATFORM_KEYS.filter((platform) =>
    accounts.some((account) => account.platform === platform),
  ).length;

  async function testAccount(account: SocialAccountDTO) {
    setTestingId(account.id);
    try {
      const response = await fetch(
        `/api/workspaces/${workspace.id}/connections/${account.id}`,
        { method: "POST" },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Validasi token gagal");
      showToast(
        "success",
        `${accountLabel(account)} valid${payload.accountName ? ` — ${payload.accountName}` : ""}.`,
      );
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Validasi token gagal.");
    } finally {
      setTestingId(null);
    }
  }

  async function removeAccount(account: SocialAccountDTO) {
    if (!window.confirm(`Hapus akun ${accountLabel(account)} dari workspace ini?`)) return;
    setDeletingId(account.id);
    try {
      const response = await fetch(
        `/api/workspaces/${workspace.id}/connections/${account.id}`,
        { method: "DELETE" },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menghapus akun");
      showToast("success", `${accountLabel(account)} dihapus dari workspace.`);
      router.refresh();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menghapus akun.");
    } finally {
      setDeletingId(null);
    }
  }

  async function loadFacebookPages() {
    setLoadingPages(true);
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}/facebook/pages`);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal memuat daftar Page");
      setFbPages(payload.pages ?? []);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal memuat daftar Page.");
    } finally {
      setLoadingPages(false);
    }
  }

  async function addFacebookPage(pageId: string) {
    try {
      const response = await fetch(`/api/workspaces/${workspace.id}/facebook/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menambah Page");
      showToast("success", `Page ${payload.account?.accountName ?? pageId} ditambahkan.`);
      setFbPages(null);
      router.refresh();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menambah Page.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/workspaces"
            className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 transition hover:text-indigo-600 dark:text-zinc-500 dark:hover:text-indigo-300"
          >
            <ArrowLeft className="h-3 w-3" /> Workspaces & API Token
          </Link>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Koneksi Sosmed OAuth
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Satu workspace bisa menampung banyak akun per platform: beberapa channel YouTube, beberapa
            Facebook Page, Instagram, dan TikTok sekaligus.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:self-auto dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <Building2 className="h-3.5 w-3.5 text-indigo-500" />
          {workspace.name}
        </span>
      </div>

      <div className={`${CARD} p-4 sm:p-5`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/25">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">{workspace.name}</p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  {workspace.description ?? "Tanpa deskripsi"}
                </p>
              </div>
            </div>
            <div className="h-px w-full bg-slate-100 sm:h-8 sm:w-px dark:bg-zinc-800" />
            <div className="flex-1">
              <label
                htmlFor="workspace-selector"
                className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500"
              >
                Pilih kantor
              </label>
              <select
                id="workspace-selector"
                value={workspace.id}
                onChange={(event) => router.push(`/workspaces/${event.target.value}/connections`)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {workspaces.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {accounts.length}
                <span className="text-sm font-semibold text-slate-400 dark:text-zinc-500">
                  {" "}
                  akun · {connectedPlatforms}/4 platform
                </span>
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                terhubung
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ${
                workspace.isActive
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30"
                  : "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${workspace.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
              {workspace.isActive ? "Workspace aktif" : "Workspace nonaktif"}
            </span>
          </div>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="text-sm font-semibold">Belum ada akun yang terhubung</p>
            <p className="mt-0.5 text-xs leading-relaxed op-90">
              Isi kredensial aplikasi di <code className="font-mono">.env</code> lalu tekan Hubungkan Akun
              Baru. Access token dan refresh token disimpan terenkripsi AES-256-GCM.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {PLATFORM_KEYS.map((platform) => {
          const platformAccounts = accounts.filter(
            (account) => account.platform.toUpperCase() === platform,
          );
          const statuses = platformAccounts.map(statusOf);
          const worst: CardStatus | null = statuses.includes("EXPIRING")
            ? "EXPIRING"
            : statuses.includes("CONNECTED")
              ? "CONNECTED"
              : statuses.length > 0
                ? "DISCONNECTED"
                : null;

          return (
            <div key={platform} className={`${CARD} flex flex-col p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm ${TILE[platform]}`}
                  >
                    <PlatformIcon platform={platform} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {platform === "YOUTUBE" ? "YouTube Shorts" : PLATFORMS[platform].label}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">{HINT[platform]}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ${
                    worst ? STATUS_COPY[worst].className : STATUS_COPY.DISCONNECTED.className
                  }`}
                >
                  {worst === "CONNECTED" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : worst === "EXPIRING" ? (
                    <ShieldAlert className="h-3 w-3" />
                  ) : (
                    <PlugZap className="h-3 w-3" />
                  )}
                  {platformAccounts.length} akun
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {platformAccounts.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
                    Belum ada akun {PLATFORMS[platform].label}.
                  </p>
                ) : (
                  platformAccounts.map((account) => {
                    const status = statusOf(account);
                    const busy = testingId === account.id;
                    const removing = deletingId === account.id;
                    return (
                      <div
                        key={account.id}
                        className="rounded-xl border border-slate-200 p-3 dark:border-zinc-800"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-800 dark:text-zinc-100">
                              {accountLabel(account)}
                            </p>
                            <p className="truncate font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                              {account.platformId ?? "—"}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ${STATUS_COPY[status].className}`}
                          >
                            {STATUS_COPY[status].label}
                          </span>
                        </div>

                        <p className="mt-1 text-[10px] text-slate-400 dark:text-zinc-500">
                          Token berlaku: {formatExpiry(account.expiresAt)}
                        </p>

                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => testAccount(account)}
                            disabled={busy || removing}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          >
                            {busy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <ShieldCheck className="h-3 w-3" />
                            )}
                            Test Koneksi
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAccount(account)}
                            disabled={busy || removing}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                          >
                            {removing ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <a
                  href={`/api/auth/${platform.toLowerCase()}?workspaceId=${workspace.id}`}
                  className={`${BTN_PRIMARY} flex-1`}
                >
                  <Plus className="h-4 w-4" /> Hubungkan Akun Baru
                </a>
                {platform === "FACEBOOK" ? (
                  <button
                    type="button"
                    onClick={loadFacebookPages}
                    disabled={loadingPages || !accounts.some((item) => item.platform === "FACEBOOK")}
                    className={`${BTN_SECONDARY} flex-1`}
                  >
                    {loadingPages ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ExternalLink className="h-4 w-4" />
                    )}
                    Tambah Page Lain
                  </button>
                ) : null}
              </div>

              {platform === "FACEBOOK" && fbPages ? (
                <div className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-zinc-800">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                    Page yang terdeteksi
                  </p>
                  <div className="mt-2 space-y-1">
                    {fbPages.length === 0 ? (
                      <p className="text-[11px] text-slate-400">Provider tidak mengembalikan Page.</p>
                    ) : (
                      fbPages.map((page) => (
                        <button
                          key={page.id}
                          type="button"
                          disabled={page.connected}
                          onClick={() => addFacebookPage(page.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <span className="truncate">{page.name}</span>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {page.connected ? "sudah ada" : "tambahkan"}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className={`${CARD} p-5`}>
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Token selalu terenkripsi</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
              Access token dan refresh token disimpan dengan AES-256-GCM. Token hanya didekripsi saat worker
              mempublikasikan konten. Menghubungkan akun yang sama dua kali memperbarui token, bukan
              menggandakan baris.
            </p>
          </div>
        </div>
      </div>

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
